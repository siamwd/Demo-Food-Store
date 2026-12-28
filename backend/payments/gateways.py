"""Payment gateway adapters.

* bKash  -> bKash Tokenized Checkout (grant token -> create -> user approves -> execute)
* Nagad, Rocket, Visa/Mastercard -> SSLCommerz hosted checkout (one integration covers all three)
* PAYMENT_MOCK=True -> a built-in sandbox page so the whole flow works before you have merchant accounts.

Every adapter returns a redirect URL from `start()` and confirms money server-side in `confirm()`;
the browser redirect alone is never trusted.
"""
from decimal import Decimal

import requests
from django.conf import settings
from django.core.cache import cache

TIMEOUT = 20


class GatewayError(Exception):
    pass


def callback_url(path):
    return settings.BACKEND_URL.rstrip("/") + path


# ------------------------------------------------------------------ mock
class MockGateway:
    name = "mock"

    def start(self, payment):
        payment.gateway_ref = f"MOCK-{payment.pk}"
        payment.save(update_fields=["gateway_ref"])
        return f"{settings.FRONTEND_URL}/payment/mock?payment={payment.pk}&method={payment.method}"


# ------------------------------------------------------------------ bKash
class BkashGateway:
    name = "bkash"

    def __init__(self):
        self.cfg = settings.BKASH
        if not self.cfg["APP_KEY"]:
            raise GatewayError("bKash is not configured. Set BKASH_* in .env or PAYMENT_MOCK=True.")

    def _token(self):
        tok = cache.get("bkash_id_token")
        if tok:
            return tok
        r = requests.post(
            f"{self.cfg['BASE_URL']}/tokenized/checkout/token/grant",
            json={"app_key": self.cfg["APP_KEY"], "app_secret": self.cfg["APP_SECRET"]},
            headers={"username": self.cfg["USERNAME"], "password": self.cfg["PASSWORD"],
                     "Content-Type": "application/json", "Accept": "application/json"},
            timeout=TIMEOUT,
        )
        data = r.json()
        tok = data.get("id_token")
        if not tok:
            raise GatewayError(data.get("statusMessage") or data.get("msg") or "bKash token grant failed")
        cache.set("bkash_id_token", tok, int(data.get("expires_in", 3600)) - 120)
        return tok

    def _headers(self):
        return {"Authorization": self._token(), "X-APP-Key": self.cfg["APP_KEY"],
                "Content-Type": "application/json", "Accept": "application/json"}

    def start(self, payment):
        r = requests.post(
            f"{self.cfg['BASE_URL']}/tokenized/checkout/create",
            json={
                "mode": "0011",
                "payerReference": payment.order.contact_phone or payment.order.code,
                "callbackURL": callback_url("/api/payments/bkash/callback/"),
                "amount": f"{payment.amount:.2f}",
                "currency": "BDT",
                "intent": "sale",
                "merchantInvoiceNumber": payment.order.code,
            },
            headers=self._headers(), timeout=TIMEOUT,
        )
        data = r.json()
        if not data.get("bkashURL"):
            raise GatewayError(data.get("statusMessage") or "Could not start bKash payment")
        payment.gateway_ref = data["paymentID"]
        payment.raw = {"create": data}
        payment.save(update_fields=["gateway_ref", "raw"])
        return data["bkashURL"]

    def confirm(self, payment_id):
        """Execute after the customer approves. Returns (ok, trx_id, amount, raw)."""
        r = requests.post(f"{self.cfg['BASE_URL']}/tokenized/checkout/execute",
                          json={"paymentID": payment_id}, headers=self._headers(), timeout=TIMEOUT)
        data = r.json()
        ok = data.get("statusCode") == "0000" and data.get("transactionStatus") == "Completed"
        return ok, data.get("trxID"), Decimal(str(data.get("amount") or 0)), data


# ------------------------------------------------------------------ SSLCommerz (Nagad, Rocket, cards)
SSL_METHOD_HINT = {"nagad": "nagad", "rocket": "dbblmobilebanking", "card": "visacard,mastercard,amexcard"}


class SSLCommerzGateway:
    name = "sslcommerz"

    def __init__(self):
        self.cfg = settings.SSLCOMMERZ
        if not self.cfg["STORE_ID"]:
            raise GatewayError("SSLCommerz is not configured. Set SSLCZ_* in .env or PAYMENT_MOCK=True.")
        self.base = "https://sandbox.sslcommerz.com" if self.cfg["SANDBOX"] else "https://securepay.sslcommerz.com"

    def start(self, payment):
        o = payment.order
        tran_id = f"{o.code}-{payment.pk}"
        payload = {
            "store_id": self.cfg["STORE_ID"], "store_passwd": self.cfg["STORE_PASSWORD"],
            "total_amount": f"{payment.amount:.2f}", "currency": "BDT", "tran_id": tran_id,
            "success_url": callback_url("/api/payments/sslcommerz/return/"),
            "fail_url": callback_url("/api/payments/sslcommerz/return/"),
            "cancel_url": callback_url("/api/payments/sslcommerz/return/"),
            "ipn_url": callback_url("/api/payments/sslcommerz/ipn/"),
            "multi_card_name": SSL_METHOD_HINT.get(payment.method, ""),
            "cus_name": o.contact_name, "cus_email": o.customer.email, "cus_phone": o.contact_phone,
            "cus_add1": o.address_line, "cus_city": "Dhaka", "cus_country": "Bangladesh",
            "shipping_method": "NO", "product_name": f"Food order {o.code}",
            "product_category": "Food", "product_profile": "general", "num_of_item": o.items.count(),
        }
        data = requests.post(f"{self.base}/gwprocess/v4/api.php", data=payload, timeout=TIMEOUT).json()
        if data.get("status") != "SUCCESS" or not data.get("GatewayPageURL"):
            raise GatewayError(data.get("failedreason") or "Could not start online payment")
        payment.gateway_ref = tran_id
        payment.raw = {"session": {k: data.get(k) for k in ("sessionkey", "status")}}
        payment.save(update_fields=["gateway_ref", "raw"])
        return data["GatewayPageURL"]

    def confirm(self, val_id):
        """Server-side validation of a val_id. Returns (ok, tran_id, amount, raw)."""
        data = requests.get(f"{self.base}/validator/api/validationserverAPI.php", params={
            "val_id": val_id, "store_id": self.cfg["STORE_ID"], "store_passwd": self.cfg["STORE_PASSWORD"], "format": "json",
        }, timeout=TIMEOUT).json()
        ok = data.get("status") in ("VALID", "VALIDATED")
        return ok, data.get("tran_id"), Decimal(str(data.get("amount") or 0)), data


def gateway_for(method):
    if settings.PAYMENT_MOCK:
        return MockGateway()
    if method == "bkash":
        return BkashGateway()
    if method in SSL_METHOD_HINT:
        return SSLCommerzGateway()
    raise GatewayError("Unsupported payment method")
