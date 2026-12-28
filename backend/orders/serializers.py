from rest_framework import serializers

from .models import Order, OrderEvent, OrderItem


class OrderItemSerializer(serializers.ModelSerializer):
    line_total = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    food_slug = serializers.CharField(source="food_item.slug", read_only=True, default=None)

    class Meta:
        model = OrderItem
        fields = ["id", "food_item", "food_slug", "name", "unit_price", "qty", "option", "note", "line_total"]


class OrderEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderEvent
        fields = ["status", "note", "created_at"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    events = OrderEventSerializer(many=True, read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    branch_lat = serializers.DecimalField(source="branch.lat", max_digits=9, decimal_places=6, read_only=True)
    branch_lng = serializers.DecimalField(source="branch.lng", max_digits=9, decimal_places=6, read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    payment_method_label = serializers.CharField(source="get_payment_method_display", read_only=True)
    rider = serializers.SerializerMethodField()
    customer_email = serializers.CharField(source="customer.email", read_only=True)
    has_review = serializers.SerializerMethodField()
    delivery_otp = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = ["code", "status", "status_label", "payment_method", "payment_method_label", "payment_status",
                  "branch", "branch_name", "branch_lat", "branch_lng", "customer_email",
                  "contact_name", "contact_phone", "address_line", "apartment", "rider_note", "lat", "lng", "distance_km",
                  "subtotal", "delivery_fee", "platform_fee", "discount", "total", "eta_min", "eta_max",
                  "delivery_otp", "reject_reason", "rider", "items", "events", "has_review",
                  "created_at", "accepted_at", "ready_at", "picked_up_at", "delivered_at"]

    def get_rider(self, o):
        if not o.rider:
            return None
        p = getattr(o.rider, "rider_profile", None)
        return {"id": o.rider.id, "name": o.rider.full_name, "phone": o.rider.phone,
                "vehicle": p.vehicle if p else "", "plate": p.plate_number if p else "",
                "lat": p.lat if p else None, "lng": p.lng if p else None}

    def get_has_review(self, o):
        return hasattr(o, "review")

    def get_delivery_otp(self, o):
        # only the customer (and admin) may see the handover code
        u = self.context.get("request").user if self.context.get("request") else None
        if u and (u.id == o.customer_id or u.role == "admin"):
            return o.delivery_otp
        return None


class CartItemSerializer(serializers.Serializer):
    food_item = serializers.IntegerField()
    qty = serializers.IntegerField(min_value=1, max_value=50)
    option = serializers.CharField(required=False, allow_blank=True, max_length=80)
    note = serializers.CharField(required=False, allow_blank=True, max_length=200)


class QuoteSerializer(serializers.Serializer):
    items = CartItemSerializer(many=True)
    lat = serializers.DecimalField(max_digits=9, decimal_places=6)
    lng = serializers.DecimalField(max_digits=9, decimal_places=6)
    branch = serializers.IntegerField(required=False, allow_null=True)
    coupon = serializers.CharField(required=False, allow_blank=True)


class CreateOrderSerializer(QuoteSerializer):
    payment_method = serializers.ChoiceField(choices=Order.PaymentMethod.choices)
    contact_name = serializers.CharField(required=False, allow_blank=True, max_length=120)
    contact_phone = serializers.RegexField(r"^(\+?880|0)1[3-9]\d{8}$",
                                           error_messages={"invalid": "Enter a valid Bangladeshi mobile number."})
    address_line = serializers.CharField(max_length=255)
    apartment = serializers.CharField(required=False, allow_blank=True, max_length=80)
    rider_note = serializers.CharField(required=False, allow_blank=True, max_length=255)
