from rest_framework import serializers

from branches.models import Branch

from .models import BranchMenu, Category, FoodItem


class CategorySerializer(serializers.ModelSerializer):
    item_count = serializers.IntegerField(read_only=True, required=False)

    class Meta:
        model = Category
        fields = ["id", "name", "slug", "image", "color", "sort_order", "is_active", "item_count"]
        read_only_fields = ["slug"]


class FoodItemSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    is_available = serializers.SerializerMethodField()
    branch_price = serializers.SerializerMethodField()

    class Meta:
        model = FoodItem
        fields = ["id", "name", "slug", "description", "category", "category_name", "price", "old_price", "branch_price",
                  "image", "color", "tag", "options", "is_veg", "is_spicy", "prep_minutes", "rating_avg",
                  "rating_count", "sold_count", "is_active", "is_available"]
        read_only_fields = ["slug", "rating_avg", "rating_count", "sold_count"]

    def _entry(self, obj):
        branch = self.context.get("branch")
        if not branch:
            return None
        cache = self.context.setdefault("_menu", {m.food_item_id: m for m in BranchMenu.objects.filter(branch=branch)})
        return cache.get(obj.id)

    def get_is_available(self, obj):
        if not self.context.get("branch"):
            return obj.is_active
        e = self._entry(obj)
        return bool(e and e.is_available and obj.is_active)

    def get_branch_price(self, obj):
        e = self._entry(obj)
        return e.price() if e else obj.price

    def validate_options(self, v):
        if not isinstance(v, list) or any(not isinstance(o, dict) or "name" not in o for o in v):
            raise serializers.ValidationError('Use a list like [{"name": "Large", "price": 120}].')
        return v


class BranchMenuSerializer(serializers.ModelSerializer):
    food = FoodItemSerializer(source="food_item", read_only=True)

    class Meta:
        model = BranchMenu
        fields = ["id", "food_item", "food", "is_available", "price_override"]
        read_only_fields = ["food_item"]


class BranchSerializer(serializers.ModelSerializer):
    is_open = serializers.SerializerMethodField()
    distance_km = serializers.SerializerMethodField()
    manager_email = serializers.CharField(source="manager.email", read_only=True, default=None)

    class Meta:
        model = Branch
        fields = ["id", "name", "slug", "address", "area", "phone", "image", "lat", "lng", "delivery_radius_km",
                  "opens_at", "closes_at", "avg_prep_minutes", "is_active", "is_paused", "is_open", "distance_km",
                  "manager", "manager_email"]

    def get_is_open(self, obj):
        return obj.is_open_now()

    def get_distance_km(self, obj):
        p = self.context.get("point")
        return round(obj.distance_km(*p), 2) if p else None
