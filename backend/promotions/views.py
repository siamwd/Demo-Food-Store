from decimal import Decimal

from rest_framework import permissions, serializers, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from core.permissions import IsAdmin

from .models import Coupon, DeliveryRule


class CouponSerializer(serializers.ModelSerializer):
    class Meta:
        model = Coupon
        fields = "__all__"
        read_only_fields = ["used_count"]


class DeliveryRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = DeliveryRule
        fields = "__all__"


class AdminCouponViewSet(viewsets.ModelViewSet):
    queryset = Coupon.objects.all()
    serializer_class = CouponSerializer
    permission_classes = [IsAdmin]
    search_fields = ["code", "description"]
    filterset_fields = ["is_active", "kind"]


class AdminDeliveryRuleViewSet(viewsets.ModelViewSet):
    queryset = DeliveryRule.objects.all()
    serializer_class = DeliveryRuleSerializer
    permission_classes = [IsAdmin]
    pagination_class = None


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def public_delivery_rules(request):
    return Response(DeliveryRuleSerializer(DeliveryRule.objects.filter(is_active=True), many=True).data)


@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
def validate_coupon(request):
    code = (request.data.get("code") or "").strip()
    subtotal = Decimal(str(request.data.get("subtotal") or 0))
    c = Coupon.objects.filter(code__iexact=code).first()
    if not c:
        return Response({"valid": False, "message": "This coupon code does not exist."})
    ok, msg = c.validate_for(request.user, subtotal)
    return Response({"valid": ok, "message": msg, "code": c.code, "description": c.description})
