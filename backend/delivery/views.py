"""Rider app API + admin rider management."""
from datetime import timedelta

from django.db.models import Count, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.models import User
from core.permissions import IsAdmin, IsRider
from orders import services
from orders.models import Order
from orders.serializers import OrderSerializer

from .models import RiderEarning, RiderProfile


class RiderProfileSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="user.full_name", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    phone = serializers.CharField(source="user.phone", read_only=True)

    class Meta:
        model = RiderProfile
        fields = ["id", "user_id", "name", "email", "phone", "vehicle", "plate_number", "home_branch", "is_online", "lat", "lng", "last_seen", "rating_avg"]
        read_only_fields = ["user_id", "last_seen", "rating_avg"]


def profile(user):
    p, _ = RiderProfile.objects.get_or_create(user=user)
    return p


@api_view(["GET", "PATCH"])
@permission_classes([IsRider])
def me(request):
    p = profile(request.user)
    if request.method == "PATCH":
        s = RiderProfileSerializer(p, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save(last_seen=timezone.now())
    return Response(RiderProfileSerializer(p).data)


@api_view(["GET"])
@permission_classes([IsRider])
def assigned(request):
    qs = Order.objects.filter(rider=request.user, status__in=["accepted", "preparing", "ready", "picked_up"]).select_related("branch").prefetch_related("items", "events")
    return Response(OrderSerializer(qs, many=True, context={"request": request}).data)


@api_view(["POST"])
@permission_classes([IsRider])
def update_status(request, code):
    order = get_object_or_404(Order, code=code, rider=request.user)
    order = services.transition(order, request.data.get("status"), request.user, otp=request.data.get("otp"))
    return Response(OrderSerializer(order, context={"request": request}).data)


@api_view(["GET"])
@permission_classes([IsRider])
def history(request):
    qs = Order.objects.filter(rider=request.user, status="delivered").select_related("branch", "earning")[:100]
    return Response([{"code": o.code, "branch": o.branch.name, "address": o.address_line, "total": o.total,
                      "delivered_at": o.delivered_at, "earning": getattr(getattr(o, "earning", None), "amount", 0)} for o in qs])


@api_view(["GET"])
@permission_classes([IsRider])
def earnings(request):
    e = RiderEarning.objects.filter(rider=request.user)
    today = timezone.localdate()

    def agg(qs):
        r = qs.aggregate(amount=Sum("amount"), bonus=Sum("bonus"), n=Count("id"), cash=Sum("cash_collected"))
        return {"amount": (r["amount"] or 0) + (r["bonus"] or 0), "deliveries": r["n"], "cash_collected": r["cash"] or 0}

    return Response({
        "today": agg(e.filter(created_at__date=today)),
        "week": agg(e.filter(created_at__date__gte=today - timedelta(days=6))),
        "month": agg(e.filter(created_at__date__gte=today.replace(day=1))),
        "unsettled_cash": e.filter(is_settled=False).aggregate(s=Sum("cash_collected"))["s"] or 0,
    })


class AdminRiderViewSet(viewsets.ModelViewSet):
    """Create rider accounts and see their status."""
    serializer_class = RiderProfileSerializer
    permission_classes = [IsAdmin]
    queryset = RiderProfile.objects.select_related("user")
    filterset_fields = ["is_online", "home_branch"]
    search_fields = ["user__email", "user__first_name", "user__phone"]

    def create(self, request):
        d = request.data
        if User.objects.filter(email__iexact=d.get("email", "")).exists():
            return Response({"email": ["A user with this email exists."]}, status=400)
        if not d.get("email") or not d.get("password"):
            return Response({"detail": "email and password are required"}, status=400)
        u = User.objects.create_user(email=d["email"], password=d["password"], first_name=d.get("first_name", ""),
                                     last_name=d.get("last_name", ""), phone=d.get("phone", ""), role="rider")
        p = RiderProfile.objects.create(user=u, vehicle=d.get("vehicle", "motorbike"), plate_number=d.get("plate_number", ""),
                                        home_branch_id=d.get("home_branch") or None)
        return Response(RiderProfileSerializer(p).data, status=201)

    def destroy(self, request, *a, **kw):
        p = self.get_object()
        p.user.is_active = False
        p.user.save(update_fields=["is_active"])
        p.is_online = False
        p.save(update_fields=["is_online"])
        return Response(status=204)
