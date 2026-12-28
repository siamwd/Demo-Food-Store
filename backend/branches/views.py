"""Branch manager dashboard API: live orders, menu availability, profile and sales report."""
from datetime import timedelta

from django.db.models import Count, DecimalField, ExpressionWrapper, F, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework import generics, mixins, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from catalog.models import BranchMenu, FoodItem
from catalog.serializers import BranchMenuSerializer, BranchSerializer, FoodItemSerializer
from core.permissions import IsBranchManager
from orders import services
from orders.models import Order, OrderItem
from orders.serializers import OrderSerializer

from .models import Branch


def my_branch(request):
    if request.user.role == "admin" and request.query_params.get("branch"):
        return Branch.objects.get(pk=request.query_params["branch"])
    b = request.user.managed_branches.first()
    if not b:
        raise PermissionDenied("No branch is linked to your account. Ask an admin.")
    return b


class BranchOrderViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [IsBranchManager]
    lookup_field = "code"
    filterset_fields = ["status"]
    search_fields = ["code", "contact_phone"]
    pagination_class = None

    def get_queryset(self):
        qs = Order.objects.filter(branch=my_branch(self.request)).select_related("rider__rider_profile", "branch").prefetch_related("items", "events")
        if self.request.query_params.get("live"):
            return qs.filter(status__in=Order.ACTIVE_STATUSES)
        days = min(int(self.request.query_params.get("days", 7)), 90)
        return qs.filter(created_at__gte=timezone.now() - timedelta(days=days))

    @action(detail=True, methods=["post"])
    def status(self, request, code=None):
        order = services.transition(self.get_object(), request.data.get("status"), request.user,
                                    note=request.data.get("note", ""))
        return Response(OrderSerializer(order, context={"request": request}).data)


class BranchMenuViewSet(mixins.ListModelMixin, mixins.UpdateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    """Availability per branch. DELETE removes the item from this branch only."""
    serializer_class = BranchMenuSerializer
    permission_classes = [IsBranchManager]
    pagination_class = None
    search_fields = ["food_item__name"]

    def get_queryset(self):
        return BranchMenu.objects.filter(branch=my_branch(self.request), food_item__is_active=True).select_related("food_item__category")


class BranchFoodViewSet(mixins.CreateModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    """Managers can add a new dish (sold at their branch) and edit dishes on their menu."""
    serializer_class = FoodItemSerializer
    permission_classes = [IsBranchManager]

    def get_queryset(self):
        return FoodItem.objects.filter(branch_entries__branch=my_branch(self.request))

    def perform_create(self, s):
        food = s.save()
        BranchMenu.objects.get_or_create(branch=my_branch(self.request), food_item=food)


class BranchProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = BranchSerializer
    permission_classes = [IsBranchManager]

    def get_object(self):
        return my_branch(self.request)

    def perform_update(self, s):
        # managers may edit day-to-day fields only
        allowed = {"phone", "opens_at", "closes_at", "avg_prep_minutes", "is_paused", "image"}
        for k in list(s.validated_data):
            if k not in allowed:
                s.validated_data.pop(k)
        s.save()


def sales_report(branch=None, days=7):
    since = timezone.now() - timedelta(days=days)
    qs = Order.objects.filter(status="delivered", delivered_at__gte=since)
    if branch:
        qs = qs.filter(branch=branch)
    totals = qs.aggregate(revenue=Sum("total"), orders=Count("id"))
    by_day = list(qs.annotate(day=TruncDate("delivered_at")).values("day").annotate(revenue=Sum("total"), orders=Count("id")).order_by("day"))
    items = OrderItem.objects.filter(order__in=qs)
    line = ExpressionWrapper(F("unit_price") * F("qty"), output_field=DecimalField(max_digits=12, decimal_places=2))
    top = list(items.values("name").annotate(units=Sum("qty"), revenue=Sum(line)).order_by("-units")[:5])
    return {"days": days, "revenue": totals["revenue"] or 0, "orders": totals["orders"],
            "avg_order": round((totals["revenue"] or 0) / totals["orders"], 2) if totals["orders"] else 0,
            "by_day": by_day, "top_items": top}


@api_view(["GET"])
@permission_classes([IsBranchManager])
def branch_report(request):
    b = my_branch(request)
    days = min(int(request.query_params.get("days", 7)), 365)
    today = timezone.localdate()
    today_qs = Order.objects.filter(branch=b, created_at__date=today).exclude(status__in=Order.DEAD_STATUSES)
    data = sales_report(b, days)
    data["today"] = {"orders": today_qs.count(), "revenue": today_qs.aggregate(s=Sum("total"))["s"] or 0}
    data["branch"] = BranchSerializer(b).data
    return Response(data)
