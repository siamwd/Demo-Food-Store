from django.db.models import Count, Q
from django_filters import rest_framework as filters
from rest_framework import permissions, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from branches.models import Branch, nearest_branch
from core.permissions import IsAdmin

from .models import BranchMenu, Category, FoodItem
from .serializers import BranchSerializer, CategorySerializer, FoodItemSerializer


class FoodFilter(filters.FilterSet):
    category = filters.CharFilter(method="by_category")
    min_rating = filters.NumberFilter(field_name="rating_avg", lookup_expr="gte")
    max_price = filters.NumberFilter(field_name="price", lookup_expr="lte")
    max_prep = filters.NumberFilter(field_name="prep_minutes", lookup_expr="lte")
    offers = filters.BooleanFilter(method="by_offers")

    class Meta:
        model = FoodItem
        fields = ["tag", "is_veg"]

    def by_category(self, qs, name, value):
        return qs.filter(Q(category__slug=value) | Q(category__id=value if value.isdigit() else None))

    def by_offers(self, qs, name, value):
        return qs.exclude(tag="").exclude(tag="new") if value else qs


def _branch_from(request):
    bid = request.query_params.get("branch")
    if bid:
        return Branch.objects.filter(pk=bid).first()
    lat, lng = request.query_params.get("lat"), request.query_params.get("lng")
    if lat and lng:
        return nearest_branch(lat, lng)[0]
    return None


class PublicFoodViewSet(viewsets.ReadOnlyModelViewSet):
    """Customer menu. Pass ?branch=<id> to see availability and prices at that branch."""
    serializer_class = FoodItemSerializer
    permission_classes = [permissions.AllowAny]
    filterset_class = FoodFilter
    search_fields = ["name", "description", "category__name"]
    ordering_fields = ["price", "rating_avg", "sold_count", "prep_minutes", "created_at"]
    lookup_field = "slug"

    def get_queryset(self):
        qs = FoodItem.objects.filter(is_active=True, category__is_active=True).select_related("category")
        branch = _branch_from(self.request)
        if branch:
            qs = qs.filter(branch_entries__branch=branch)
        return qs

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "branch": _branch_from(self.request)}


class PublicCategoryViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None
    queryset = Category.objects.filter(is_active=True).annotate(item_count=Count("items", filter=Q(items__is_active=True)))


class PublicBranchViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = BranchSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None
    queryset = Branch.objects.filter(is_active=True)

    def get_serializer_context(self):
        lat, lng = self.request.query_params.get("lat"), self.request.query_params.get("lng")
        return {**super().get_serializer_context(), "point": (lat, lng) if lat and lng else None}

    @action(detail=False)
    def nearest(self, request):
        lat, lng = request.query_params.get("lat"), request.query_params.get("lng")
        if not (lat and lng):
            return Response({"detail": "lat and lng are required"}, status=400)
        b, km = nearest_branch(lat, lng)
        if not b:
            return Response({"detail": "No open branch delivers to this address right now."}, status=404)
        return Response(BranchSerializer(b, context={"point": (lat, lng)}).data)


# ------------------------------------------------------------------ admin
class AdminCategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [IsAdmin]
    queryset = Category.objects.annotate(item_count=Count("items"))
    search_fields = ["name"]

    def destroy(self, request, *a, **kw):
        c = self.get_object()
        if c.items.exists():
            return Response({"detail": "Move or delete this category's food items first."}, status=400)
        return super().destroy(request, *a, **kw)


class AdminFoodViewSet(viewsets.ModelViewSet):
    serializer_class = FoodItemSerializer
    permission_classes = [IsAdmin]
    queryset = FoodItem.objects.select_related("category")
    filterset_fields = ["category", "tag", "is_active"]
    search_fields = ["name"]
    ordering_fields = ["price", "sold_count", "rating_avg", "name"]

    def perform_create(self, s):
        food = s.save()
        # new food is sold at every branch by default; branches can switch it off
        BranchMenu.objects.bulk_create([BranchMenu(branch=b, food_item=food) for b in Branch.objects.all()],
                                       ignore_conflicts=True)

    def destroy(self, request, *a, **kw):
        f = self.get_object()
        f.is_active = False  # keep order history intact
        f.save(update_fields=["is_active"])
        return Response(status=204)


class AdminBranchViewSet(viewsets.ModelViewSet):
    serializer_class = BranchSerializer
    permission_classes = [IsAdmin]
    queryset = Branch.objects.select_related("manager")
    search_fields = ["name", "area"]

    def perform_create(self, s):
        b = s.save()
        BranchMenu.objects.bulk_create([BranchMenu(branch=b, food_item=f) for f in FoodItem.objects.filter(is_active=True)],
                                       ignore_conflicts=True)

    def destroy(self, request, *a, **kw):
        b = self.get_object()
        if b.orders.exists():
            b.is_active = False
            b.save(update_fields=["is_active"])
            return Response(status=204)
        return super().destroy(request, *a, **kw)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def search_suggest(request):
    q = (request.query_params.get("q") or "").strip()
    if len(q) < 2:
        return Response([])
    foods = FoodItem.objects.filter(is_active=True, name__icontains=q)[:6]
    cats = Category.objects.filter(is_active=True, name__icontains=q)[:3]
    return Response([{"type": "food", "label": f.name, "slug": f.slug} for f in foods] +
                    [{"type": "category", "label": c.name, "slug": c.slug} for c in cats])
