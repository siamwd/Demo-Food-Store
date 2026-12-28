from decimal import Decimal

import pytest
from django.conf import settings
from django.core.management import call_command
from rest_framework.test import APIClient

from branches.models import Branch
from catalog.models import Category
from cms.models import Banner
from catalog.models import FoodItem
from cms.models import SiteSetting
from delivery.models import RiderEarning
from orders.models import Order

CUSTOMER_POINT = {"lat": "23.7937", "lng": "90.4140"}  # ~0.7 km from the Gulshan branch


@pytest.fixture(autouse=True)
def data(db, monkeypatch):
    monkeypatch.setattr(Branch, "is_open_now", lambda self, now=None: self.is_active and not self.is_paused)
    call_command("seed", orders=0, verbosity=0)


def login(email, password):
    c = APIClient()
    r = c.post("/api/auth/login/", {"email": email, "password": password}, format="json")
    assert r.status_code == 200, r.data
    c.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
    return c


def food_id(c, name):
    r = c.get("/api/foods/", {"search": name})
    return next(f["id"] for f in r.data["results"] if f["name"] == name)


def order_payload(c, method="cod", coupon=None, items=None):
    return {
        "items": items or [{"food_item": food_id(c, "Mutton Kacchi Biryani"), "qty": 2, "option": "Large"}],
        **CUSTOMER_POINT, "payment_method": method, "contact_phone": "01711000000",
        "address_line": "House 12, Road 45, Gulshan 2", "coupon": coupon or "",
    }


def test_register_and_me():
    c = APIClient()
    r = c.post("/api/auth/register/", {"first_name": "Nadia", "email": "nadia@x.com", "phone": "01811111111",
                                       "password": "StrongPass#1"}, format="json")
    assert r.status_code == 201 and r.data["user"]["role"] == "customer"
    c.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
    assert c.get("/api/auth/me/").data["email"] == "nadia@x.com"


def test_google_login_needs_config():
    r = APIClient().post("/api/auth/google/", {"credential": "x"}, format="json")
    assert r.status_code == 503


def test_public_menu_and_branch_availability():
    c = APIClient()
    assert len(c.get("/api/categories/").data) == 10
    assert c.get("/api/foods/", {"page_size": 32}).data["count"] == 32
    gulshan = Branch.objects.get(slug="gulshan")
    foods = c.get("/api/foods/", {"branch": gulshan.id, "search": "Tehari"}).data["results"]
    assert foods[0]["is_available"] is False
    assert c.get("/api/site/").data["settings"]["multi_branch"] is True
    assert Category.objects.exclude(image="").count() == 10
    assert all((settings.MEDIA_ROOT / category.image.name).exists() for category in Category.objects.exclude(image=""))
    site = c.get("/api/site/").data
    assert len(site["banners"]) == 3
    assert all(b["image"] for b in site["banners"])
    assert all((settings.MEDIA_ROOT / Banner.objects.get(id=b["id"]).image.name).exists() for b in site["banners"])

    with_images = FoodItem.objects.exclude(image="")
    assert with_images.count() == FoodItem.objects.count()
    assert all((settings.MEDIA_ROOT / f.image.name).exists() for f in with_images)
    with_branch_images = Branch.objects.exclude(image="")
    assert with_branch_images.count() == Branch.objects.count()
    assert all((settings.MEDIA_ROOT / b.image.name).exists() for b in with_branch_images)


def test_quote_maths_with_coupon():
    c = login("customer@bhoj.test", "Customer@123")
    r = c.post("/api/orders/quote/", order_payload(c, coupon="DEMO40"), format="json")
    assert r.status_code == 200, r.data
    # (420 + 120 large) * 2 = 1080; 40% capped at 150; < 2 km => ৳29; platform ৳5
    assert Decimal(r.data["subtotal"]) == 1080
    assert Decimal(r.data["discount"]) == 150
    assert Decimal(r.data["delivery_fee"]) == 29
    assert Decimal(r.data["total"]) == 1080 + 29 + 5 - 150
    assert r.data["branch"]["name"] == "Gulshan branch"


def test_unavailable_item_rejected():
    c = login("customer@bhoj.test", "Customer@123")
    p = order_payload(c, items=[{"food_item": food_id(c, "Beef Tehari"), "qty": 2}])
    p["branch"] = Branch.objects.get(slug="gulshan").id
    r = c.post("/api/orders/quote/", p, format="json")
    assert r.status_code == 400 and "not available" in str(r.data)


def test_full_cod_lifecycle():
    cust = login("customer@bhoj.test", "Customer@123")
    r = cust.post("/api/orders/", order_payload(cust), format="json")
    assert r.status_code == 201, r.data
    code, otp = r.data["code"], r.data["delivery_otp"]
    assert r.data["status"] == "placed"

    # customer cannot accept their own order
    assert cust.post(f"/api/admin/orders/{code}/status/", {"status": "accepted"}, format="json").status_code == 403

    mgr = login("gulshan@bhoj.test", "Manager@123")
    assert [o["code"] for o in mgr.get("/api/branch/orders/", {"live": 1}).data] == [code]
    assert mgr.get(f"/api/branch/orders/{code}/").data["delivery_otp"] is None  # OTP hidden from staff
    for st in ("accepted", "preparing", "ready"):
        assert mgr.post(f"/api/branch/orders/{code}/status/", {"status": st}, format="json").status_code == 200

    o = Order.objects.get(code=code)
    assert o.rider is not None  # auto-assigned on accept
    rider = login(o.rider.email, "Rider@123")
    assert rider.post(f"/api/rider/orders/{code}/status/", {"status": "picked_up"}, format="json").status_code == 200
    bad = rider.post(f"/api/rider/orders/{code}/status/", {"status": "delivered", "otp": "0000" if otp != "0000" else "1111"}, format="json")
    assert bad.status_code == 400
    ok = rider.post(f"/api/rider/orders/{code}/status/", {"status": "delivered", "otp": otp}, format="json")
    assert ok.status_code == 200 and ok.data["payment_status"] == "paid"
    assert RiderEarning.objects.filter(order__code=code).exists()

    rv = cust.post("/api/reviews/", {"order_code": code, "rating": 5, "comment": "Great"}, format="json")
    assert rv.status_code == 201
    assert cust.post("/api/reviews/", {"order_code": code, "rating": 4}, format="json").status_code == 400


def test_online_payment_mock_flow_and_coupon_usage():
    cust = login("customer@bhoj.test", "Customer@123")
    r = cust.post("/api/orders/", order_payload(cust, method="bkash", coupon="DEMO40"), format="json")
    code = r.data["code"]
    assert r.data["status"] == "pending_payment"
    init = cust.post(f"/api/payments/{code}/init/")
    assert init.status_code == 200 and "/payment/mock" in init.data["redirect_url"]
    pid = init.data["redirect_url"].split("payment=")[1].split("&")[0]
    done = cust.post(f"/api/payments/mock/{pid}/complete/", {"outcome": "success"}, format="json")
    assert "status=success" in done.data["redirect_url"]
    o = Order.objects.get(code=code)
    assert o.status == "placed" and o.payment_status == "paid" and o.coupon.used_count == 1
    # first-order coupon cannot be reused
    again = cust.post("/api/orders/quote/", order_payload(cust, coupon="DEMO40"), format="json")
    assert again.status_code == 400


def test_cancel_and_cod_limit():
    cust = login("customer@bhoj.test", "Customer@123")
    code = cust.post("/api/orders/", order_payload(cust), format="json").data["code"]
    assert cust.post(f"/api/orders/{code}/cancel/").data["status"] == "cancelled"
    s = SiteSetting.get()
    s.cod_limit = 100
    s.save()
    assert cust.post("/api/orders/", order_payload(cust), format="json").status_code == 400


def test_admin_and_branch_reports():
    call_command("seed", verbosity=0)  # no-op for existing rows
    admin = login("admin@bhoj.test", "Admin@12345")
    r = admin.get("/api/admin/overview/", {"days": 14})
    assert r.status_code == 200 and "kpis" in r.data
    assert admin.get("/api/admin/foods/").status_code == 200
    assert admin.patch("/api/admin/settings/", {"multi_branch": False}, format="json").data["multi_branch"] is False
    mgr = login("gulshan@bhoj.test", "Manager@123")
    assert mgr.get("/api/branch/report/").status_code == 200
    assert mgr.get("/api/admin/overview/").status_code == 403
