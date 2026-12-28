"""Order pricing, creation and the status state machine. All money maths lives here."""
from decimal import Decimal

from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from branches.models import Branch, haversine_km, nearest_branch
from catalog.models import BranchMenu, FoodItem
from cms.models import SiteSetting
from promotions.models import Coupon, DeliveryRule

from .models import Order, OrderEvent, OrderItem

# who may move an order from -> to
TRANSITIONS = {
    "pending_payment": {"placed": ["system", "admin"], "cancelled": ["customer", "admin", "system"]},
    "placed": {"accepted": ["branch", "admin"], "rejected": ["branch", "admin"], "cancelled": ["customer", "admin"]},
    "accepted": {"preparing": ["branch", "admin"], "cancelled": ["admin"]},
    "preparing": {"ready": ["branch", "admin"], "cancelled": ["admin"]},
    "ready": {"picked_up": ["rider", "admin"]},
    "picked_up": {"delivered": ["rider", "admin"]},
}
TIMESTAMP = {"accepted": "accepted_at", "ready": "ready_at", "picked_up": "picked_up_at", "delivered": "delivered_at"}


def _money(x):
    return Decimal(x).quantize(Decimal("1"))


def quote(user, *, items, lat, lng, branch_id=None, coupon_code=None):
    """items: [{"food_item": id, "qty": n, "option": "Large"}]. Returns a dict the checkout page shows."""
    if not items:
        raise ValidationError({"items": "Your cart is empty."})
    settings = SiteSetting.get()

    if branch_id:
        branch = Branch.objects.filter(pk=branch_id, is_active=True).first()
        if not branch:
            raise ValidationError({"branch": "This branch is not available."})
        if not branch.is_open_now():
            raise ValidationError({"branch": f"{branch.name} is closed right now."})
        km = branch.distance_km(lat, lng)
        if km > float(branch.delivery_radius_km):
            raise ValidationError({"branch": f"{branch.name} does not deliver to this address. Pick another branch."})
    else:
        branch, km = nearest_branch(lat, lng)
        if not branch:
            raise ValidationError({"address": "Sorry, no open branch delivers to this address right now."})

    menu = {m.food_item_id: m for m in BranchMenu.objects.filter(branch=branch).select_related("food_item")}
    lines, subtotal = [], Decimal("0")
    for it in items:
        qty = int(it.get("qty", 1))
        if qty < 1 or qty > 50:
            raise ValidationError({"items": "Quantity must be between 1 and 50."})
        entry = menu.get(int(it["food_item"]))
        food = entry.food_item if entry else FoodItem.objects.filter(pk=it["food_item"]).first()
        if not entry or not entry.is_available or not food.is_active:
            name = food.name if food else "An item"
            raise ValidationError({"items": f"{name} is not available at {branch.name} right now.",
                                   "unavailable": [int(it["food_item"])]})
        unit = Decimal(entry.price())
        option = (it.get("option") or "").strip()
        if option:
            match = next((o for o in food.options if o.get("name") == option), None)
            if match is None:
                raise ValidationError({"items": f"Unknown option '{option}' for {food.name}."})
            unit += Decimal(str(match.get("price", 0)))
        lines.append({"food": food, "name": food.name, "unit_price": unit, "qty": qty, "option": option,
                      "note": (it.get("note") or "")[:200]})
        subtotal += unit * qty

    if subtotal < settings.min_order:
        raise ValidationError({"items": f"Minimum order is ৳{settings.min_order:.0f}."})

    delivery_fee = DeliveryRule.fee_for(km) + settings.surge_fee
    if settings.free_delivery_over and subtotal >= settings.free_delivery_over:
        delivery_fee = Decimal("0")
    discount, coupon, coupon_msg = Decimal("0"), None, ""
    if coupon_code:
        coupon = Coupon.objects.filter(code__iexact=coupon_code.strip()).first()
        if not coupon:
            raise ValidationError({"coupon": "This coupon code does not exist."})
        ok, coupon_msg = coupon.validate_for(user, subtotal)
        if not ok:
            raise ValidationError({"coupon": coupon_msg})
        item_off, delivery_off = coupon.discount_for(subtotal, delivery_fee)
        discount = item_off + delivery_off

    platform_fee = settings.platform_fee
    total = subtotal + delivery_fee + platform_fee - discount
    eta = branch.eta_minutes(km)
    return {
        "branch": branch, "distance_km": round(km, 2), "lines": lines,
        "subtotal": _money(subtotal), "delivery_fee": _money(delivery_fee), "platform_fee": _money(platform_fee),
        "discount": _money(discount), "total": _money(max(total, Decimal("0"))),
        "coupon": coupon, "coupon_message": coupon_msg, "eta_min": eta[0], "eta_max": eta[1],
    }


def quote_json(q):
    return {
        "branch": {"id": q["branch"].id, "name": q["branch"].name},
        "distance_km": q["distance_km"],
        "items": [{"food_item": l["food"].id, "name": l["name"], "unit_price": l["unit_price"], "qty": l["qty"],
                   "option": l["option"], "line_total": l["unit_price"] * l["qty"]} for l in q["lines"]],
        "subtotal": q["subtotal"], "delivery_fee": q["delivery_fee"], "platform_fee": q["platform_fee"],
        "discount": q["discount"], "total": q["total"],
        "coupon": q["coupon"].code if q["coupon"] else None, "coupon_message": q["coupon_message"],
        "eta": f"{q['eta_min']}–{q['eta_max']} min",
    }


@transaction.atomic
def create_order(user, data):
    q = quote(user, items=data["items"], lat=data["lat"], lng=data["lng"],
              branch_id=data.get("branch"), coupon_code=data.get("coupon"))
    method = data["payment_method"]
    settings = SiteSetting.get()
    if method not in (settings.enabled_payment_methods or ["cod"]):
        raise ValidationError({"payment_method": "This payment method is not available."})
    if method == "cod" and q["total"] > settings.cod_limit:
        raise ValidationError({"payment_method": f"Cash on delivery is limited to orders under ৳{settings.cod_limit:.0f}."})

    order = Order.objects.create(
        customer=user, branch=q["branch"], payment_method=method,
        status=Order.Status.PLACED if method == "cod" else Order.Status.PENDING_PAYMENT,
        contact_name=data.get("contact_name") or user.full_name, contact_phone=data["contact_phone"],
        address_line=data["address_line"], apartment=data.get("apartment", ""), rider_note=data.get("rider_note", ""),
        lat=data["lat"], lng=data["lng"], distance_km=q["distance_km"],
        subtotal=q["subtotal"], delivery_fee=q["delivery_fee"], platform_fee=q["platform_fee"],
        discount=q["discount"], total=q["total"], coupon=q["coupon"], eta_min=q["eta_min"], eta_max=q["eta_max"],
    )
    OrderItem.objects.bulk_create([
        OrderItem(order=order, food_item=l["food"], name=l["name"], unit_price=l["unit_price"],
                  qty=l["qty"], option=l["option"], note=l["note"]) for l in q["lines"]
    ])
    OrderEvent.objects.create(order=order, status=order.status, actor=user)
    if order.status == Order.Status.PLACED:
        _on_placed(order)
    return order


def _on_placed(order):
    if order.coupon_id:
        Coupon.objects.filter(pk=order.coupon_id).update(used_count=F("used_count") + 1)


def actor_role(user, order):
    if user is None:
        return "system"
    if user.is_superuser or user.role == "admin":
        return "admin"
    if user.role == "branch_manager" and order.branch.manager_id == user.id:
        return "branch"
    if user.role == "rider" and order.rider_id == user.id:
        return "rider"
    if order.customer_id == user.id:
        return "customer"
    return None


@transaction.atomic
def transition(order, to, user=None, note="", otp=None):
    order = Order.objects.select_for_update().get(pk=order.pk)
    role = actor_role(user, order)
    allowed = TRANSITIONS.get(order.status, {}).get(to)
    if allowed is None:
        raise ValidationError({"status": f"Cannot move an order from '{order.get_status_display()}' to '{to}'."})
    if role not in allowed:
        raise PermissionDenied("You are not allowed to make this change.")
    if to == "delivered" and role == "rider" and str(otp or "") != order.delivery_otp:
        raise ValidationError({"otp": "Wrong delivery code. Ask the customer for the 4-digit code."})
    if to == "picked_up" and not order.rider_id:
        raise ValidationError({"rider": "Assign a rider first."})

    prev = order.status
    order.status = to
    if to in TIMESTAMP:
        setattr(order, TIMESTAMP[to], timezone.now())
    if to == "rejected":
        order.reject_reason = note[:255]
    if to in ("cancelled", "rejected") and order.payment_status == Order.PaymentStatus.PAID:
        order.payment_status = Order.PaymentStatus.REFUND_PENDING
    if to == "delivered" and order.payment_method == "cod":
        order.payment_status = Order.PaymentStatus.PAID
    order.save()
    OrderEvent.objects.create(order=order, status=to, actor=user, note=note[:255])

    if prev == "pending_payment" and to == "placed":
        _on_placed(order)
    if to == "accepted":
        auto_assign_rider(order)
    if to == "delivered":
        _on_delivered(order)
    return order


def auto_assign_rider(order):
    """Nearest online rider with no active delivery. Admin can always reassign."""
    from delivery.models import RiderProfile

    if order.rider_id:
        return order.rider
    busy = Order.objects.filter(status__in=["accepted", "preparing", "ready", "picked_up"], rider__isnull=False).values("rider")
    best = None
    for p in RiderProfile.objects.filter(is_online=True, user__is_active=True).exclude(user__in=busy).select_related("user"):
        if p.lat is None:
            continue
        d = haversine_km(p.lat, p.lng, order.branch.lat, order.branch.lng)
        if best is None or d < best[1]:
            best = (p.user, d)
    if best and best[1] <= 8:
        order.rider = best[0]
        order.save(update_fields=["rider"])
        OrderEvent.objects.create(order=order, status="rider_assigned", note=best[0].full_name)
        return best[0]
    return None


def _on_delivered(order):
    from delivery.models import RiderEarning

    s = SiteSetting.get()
    FoodItem.objects.filter(pk__in=order.items.values("food_item")).update(sold_count=F("sold_count") + 1)
    if order.rider_id:
        RiderEarning.objects.get_or_create(order=order, defaults={
            "rider_id": order.rider_id,
            "amount": _money(s.rider_base_pay + s.rider_per_km * order.distance_km),
            "cash_collected": order.total if order.payment_method == "cod" else 0,
        })
