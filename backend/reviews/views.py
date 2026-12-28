from decimal import Decimal

from django.db import transaction
from django.db.models import Avg, Count
from django.shortcuts import get_object_or_404
from rest_framework import permissions, serializers, viewsets
from rest_framework.response import Response

from catalog.models import FoodItem
from core.permissions import IsAdmin
from orders.models import Order

from .models import Review


class ReviewSerializer(serializers.ModelSerializer):
    customer_name = serializers.SerializerMethodField()
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    order_code = serializers.CharField(write_only=True)
    items = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = ["id", "order_code", "rating", "rider_rating", "comment", "customer_name", "branch_name", "items", "is_published", "created_at"]
        read_only_fields = ["is_published"]

    def get_customer_name(self, r):
        u = r.customer
        return f"{u.first_name} {u.last_name[:1]}.".strip() if u.first_name else "Customer"

    def get_items(self, r):
        return [i.name for i in r.order.items.all()[:3]]

    def validate_rating(self, v):
        if not 1 <= v <= 5:
            raise serializers.ValidationError("Rating must be 1 to 5.")
        return v


class ReviewViewSet(viewsets.ModelViewSet):
    """GET: published reviews (public). POST: review your delivered order."""
    serializer_class = ReviewSerializer
    http_method_names = ["get", "post"]
    filterset_fields = ["branch", "rating"]

    def get_permissions(self):
        return [permissions.AllowAny()] if self.request.method == "GET" else [permissions.IsAuthenticated()]

    def get_queryset(self):
        return Review.objects.filter(is_published=True).select_related("customer", "branch", "order").prefetch_related("order__items")

    @transaction.atomic
    def create(self, request):
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        order = get_object_or_404(Order, code=s.validated_data.pop("order_code"), customer=request.user)
        if order.status != "delivered":
            return Response({"detail": "You can review an order after it is delivered."}, status=400)
        if hasattr(order, "review"):
            return Response({"detail": "You already reviewed this order."}, status=400)
        review = s.save(order=order, customer=request.user, branch=order.branch)
        for item_id in order.items.values_list("food_item", flat=True):
            if not item_id:
                continue
            agg = Review.objects.filter(order__items__food_item=item_id).aggregate(a=Avg("rating"), n=Count("id"))
            FoodItem.objects.filter(pk=item_id).update(rating_avg=Decimal(str(round(agg["a"], 2))), rating_count=agg["n"])
        if review.rider_rating and order.rider_id:
            from delivery.models import RiderProfile
            a = Review.objects.filter(order__rider=order.rider, rider_rating__isnull=False).aggregate(a=Avg("rider_rating"))["a"]
            RiderProfile.objects.filter(user=order.rider).update(rating_avg=Decimal(str(round(a, 2))))
        return Response(self.get_serializer(review).data, status=201)


class AdminReviewViewSet(viewsets.ModelViewSet):
    queryset = Review.objects.select_related("customer", "branch", "order")
    serializer_class = ReviewSerializer
    permission_classes = [IsAdmin]
    http_method_names = ["get", "patch", "delete"]
    filterset_fields = ["branch", "rating", "is_published"]

    def partial_update(self, request, *a, **kw):
        r = self.get_object()
        r.is_published = bool(request.data.get("is_published", r.is_published))
        r.save(update_fields=["is_published"])
        return Response(self.get_serializer(r).data)
