from django.conf import settings
from django.db import transaction
from django.shortcuts import get_object_or_404, redirect
from rest_framework import permissions, serializers, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from core.permissions import IsAdmin
from orders.models import Order
from orders.services import transition

from .gateways import BkashGateway, GatewayError, SSLCommerzGateway, gateway_for
from .models import Payment


def _result_url(order, status):
    return f"{settings.FRONTEND_URL}/payment/result?order={order.code}&status={status}"


@transaction.atomic
def mark_paid(payment, txn_id, amount, raw):
    """Idempotent: safe to call from both browser return and IPN."""
    payment = Payment.objects.select_for_update().get(pk=payment.pk)
    if payment.status == Payment.Status.SUCCESS:
        return payment
    if amount < payment.amount:
        payment.status = Payment.Status.FAILED
        payment.raw = {**payment.raw, "confirm": raw, "error": "amount mismatch"}
        payment.save()
        return payment
    payment.status = Payment.Status.SUCCESS
    payment.transaction_id = txn_id
    payment.raw = {**payment.raw, "confirm": raw}
    payment.save()
    order = payment.order
    order.payment_status = Order.PaymentStatus.PAID
    order.save(update_fields=["payment_status"])
    if order.status == Order.Status.PENDING_PAYMENT:
        transition(order, "placed", None, note=f"Paid via {payment.method}")
    return payment


def mark_failed(payment, status, raw):
    if payment.status == Payment.Status.INITIATED:
        payment.status = status
        payment.raw = {**payment.raw, "result": raw}
        payment.save()
        payment.order.payment_status = Order.PaymentStatus.FAILED
        payment.order.save(update_fields=["payment_status"])


@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
def init_payment(request, code):
    order = get_object_or_404(Order, code=code, customer=request.user)
    if order.payment_method == "cod":
        return Response({"detail": "This order is cash on delivery."}, status=400)
    if order.payment_status == Order.PaymentStatus.PAID:
        return Response({"detail": "Already paid.", "redirect_url": _result_url(order, "success")})
    if order.status != Order.Status.PENDING_PAYMENT:
        return Response({"detail": "This order can no longer be paid."}, status=400)
    try:
        gw = gateway_for(order.payment_method)
        p = Payment.objects.create(order=order, method=order.payment_method, gateway=gw.name, amount=order.total)
        url = gw.start(p)
    except (GatewayError, ValueError) as e:
        return Response({"detail": str(e)}, status=502)
    except Exception:  # network errors from gateways
        return Response({"detail": "The payment provider is not responding. Please try again."}, status=502)
    return Response({"redirect_url": url})


@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
def mock_complete(request, pk):
    if not settings.PAYMENT_MOCK:
        return Response({"detail": "Mock payments are disabled."}, status=404)
    p = get_object_or_404(Payment, pk=pk, order__customer=request.user, gateway="mock")
    if request.data.get("outcome") == "success":
        mark_paid(p, f"MOCKTXN{p.pk:06d}", p.amount, {"mock": True})
        return Response({"redirect_url": _result_url(p.order, "success")})
    mark_failed(p, Payment.Status.CANCELLED, {"mock": True})
    return Response({"redirect_url": _result_url(p.order, "failed")})


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def bkash_callback(request):
    payment_id = request.GET.get("paymentID", "")
    p = get_object_or_404(Payment, gateway="bkash", gateway_ref=payment_id)
    if request.GET.get("status") != "success":
        mark_failed(p, Payment.Status.CANCELLED, dict(request.GET))
        return redirect(_result_url(p.order, "failed"))
    try:
        ok, trx, amount, raw = BkashGateway().confirm(payment_id)
    except Exception:
        return redirect(_result_url(p.order, "pending"))
    if ok:
        mark_paid(p, trx, amount, raw)
        return redirect(_result_url(p.order, "success"))
    mark_failed(p, Payment.Status.FAILED, raw)
    return redirect(_result_url(p.order, "failed"))


def _ssl_handle(data):
    tran_id = data.get("tran_id", "")
    p = get_object_or_404(Payment, gateway="sslcommerz", gateway_ref=tran_id)
    if data.get("status") not in ("VALID", "VALIDATED") or not data.get("val_id"):
        mark_failed(p, Payment.Status.FAILED if data.get("status") == "FAILED" else Payment.Status.CANCELLED, dict(data))
        return p, False
    ok, _, amount, raw = SSLCommerzGateway().confirm(data["val_id"])
    if ok:
        mark_paid(p, data.get("bank_tran_id") or data["val_id"], amount, raw)
    else:
        mark_failed(p, Payment.Status.FAILED, raw)
    return p, ok


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def sslcommerz_return(request):
    p, ok = _ssl_handle(request.data)
    return redirect(_result_url(p.order, "success" if ok else "failed"))


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def sslcommerz_ipn(request):
    _ssl_handle(request.data)
    return Response({"ok": True})


class PaymentAdminSerializer(serializers.ModelSerializer):
    order_code = serializers.CharField(source="order.code", read_only=True)
    customer = serializers.CharField(source="order.customer.email", read_only=True)

    class Meta:
        model = Payment
        fields = ["id", "order_code", "customer", "method", "gateway", "amount", "status", "transaction_id", "created_at"]


class AdminPaymentViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Payment.objects.select_related("order", "order__customer")
    serializer_class = PaymentAdminSerializer
    permission_classes = [IsAdmin]
    filterset_fields = ["method", "status", "gateway"]
    search_fields = ["order__code", "transaction_id", "order__customer__email"]
