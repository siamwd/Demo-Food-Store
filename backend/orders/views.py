from django.shortcuts import get_object_or_404
from rest_framework import mixins, permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.models import User
from core.permissions import IsAdmin

from . import services
from .models import Order
from .serializers import CreateOrderSerializer, OrderSerializer, QuoteSerializer


class CustomerOrderViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = "code"

    def get_queryset(self):
        return (Order.objects.filter(customer=self.request.user)
                .select_related("branch", "rider__rider_profile").prefetch_related("items", "events"))

    @action(detail=False, methods=["post"])
    def quote(self, request):
        s = QuoteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        q = services.quote(request.user, items=d["items"], lat=d["lat"], lng=d["lng"],
                           branch_id=d.get("branch"), coupon_code=d.get("coupon"))
        return Response(services.quote_json(q))

    def create(self, request):
        s = CreateOrderSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        order = services.create_order(request.user, s.validated_data)
        return Response(OrderSerializer(order, context={"request": request}).data, status=201)

    @action(detail=True, methods=["post"])
    def cancel(self, request, code=None):
        order = self.get_object()
        services.transition(order, "cancelled", request.user, note=request.data.get("reason", "Cancelled by customer"))
        order.refresh_from_db()
        return Response(OrderSerializer(order, context={"request": request}).data)


class AdminOrderViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [IsAdmin]
    lookup_field = "code"
    filterset_fields = ["status", "branch", "payment_method", "payment_status", "rider"]
    search_fields = ["code", "customer__email", "contact_phone", "contact_name"]
    ordering_fields = ["created_at", "total"]

    def get_queryset(self):
        return Order.objects.select_related("branch", "customer", "rider__rider_profile").prefetch_related("items", "events")

    @action(detail=True, methods=["post"])
    def status(self, request, code=None):
        order = services.transition(self.get_object(), request.data.get("status"), request.user,
                                    note=request.data.get("note", ""))
        return Response(OrderSerializer(order, context={"request": request}).data)

    @action(detail=True, methods=["post"], url_path="assign-rider")
    def assign_rider(self, request, code=None):
        order = self.get_object()
        rider = get_object_or_404(User, pk=request.data.get("rider"), role="rider", is_active=True)
        order.rider = rider
        order.save(update_fields=["rider"])
        order.events.create(status="rider_assigned", actor=request.user, note=rider.full_name)
        return Response(OrderSerializer(order, context={"request": request}).data)

    @action(detail=True, methods=["post"], url_path="mark-refunded")
    def mark_refunded(self, request, code=None):
        order = self.get_object()
        if order.payment_status != Order.PaymentStatus.REFUND_PENDING:
            return Response({"detail": "No refund is pending for this order."}, status=400)
        order.payment_status = Order.PaymentStatus.REFUNDED
        order.save(update_fields=["payment_status"])
        order.payments.filter(status="success").update(status="refunded")
        return Response(OrderSerializer(order, context={"request": request}).data)
