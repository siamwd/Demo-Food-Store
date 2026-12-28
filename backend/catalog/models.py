from django.db import models
from django.utils.text import slugify


class Category(models.Model):
    name = models.CharField(max_length=80)
    slug = models.SlugField(unique=True, blank=True)
    image = models.ImageField(upload_to="categories/", blank=True, null=True)
    color = models.CharField(max_length=9, default="#FFE0CC", help_text="Tile background colour")
    sort_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["sort_order", "name"]
        verbose_name_plural = "categories"

    def save(self, *a, **kw):
        self.slug = self.slug or slugify(self.name)
        super().save(*a, **kw)

    def __str__(self):
        return self.name


class FoodItem(models.Model):
    class Tag(models.TextChoices):
        NONE = "", "None"
        OFFER = "offer", "Offer"
        FREE_DELIVERY = "free_delivery", "Free delivery"
        BOGO = "bogo", "Buy 1 get 1"
        NEW = "new", "New"
        BESTSELLER = "bestseller", "Bestseller"

    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="items")
    name = models.CharField(max_length=120)
    slug = models.SlugField(unique=True, blank=True, max_length=140)
    description = models.TextField(blank=True)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    old_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    image = models.ImageField(upload_to="foods/", blank=True, null=True)
    color = models.CharField(max_length=9, default="#F7D3C4", help_text="Placeholder tint when no image")
    tag = models.CharField(max_length=20, choices=Tag.choices, blank=True, default="")
    options = models.JSONField(default=list, blank=True,
                               help_text='e.g. [{"name": "Large", "price": 120}]')
    is_veg = models.BooleanField(default=False)
    is_spicy = models.BooleanField(default=False)
    prep_minutes = models.PositiveIntegerField(default=15)
    rating_avg = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    rating_count = models.PositiveIntegerField(default=0)
    sold_count = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-sold_count", "name"]
        indexes = [models.Index(fields=["is_active", "category"])]

    def save(self, *a, **kw):
        if not self.slug:
            base, n = slugify(self.name)[:120] or "item", 1
            slug = base
            while FoodItem.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                n += 1
                slug = f"{base}-{n}"
            self.slug = slug
        super().save(*a, **kw)

    def __str__(self):
        return self.name


class BranchMenu(models.Model):
    """Which food is sold at which branch (one central menu, per-branch availability)."""
    branch = models.ForeignKey("branches.Branch", on_delete=models.CASCADE, related_name="menu")
    food_item = models.ForeignKey(FoodItem, on_delete=models.CASCADE, related_name="branch_entries")
    is_available = models.BooleanField(default=True)
    price_override = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    class Meta:
        unique_together = ("branch", "food_item")

    def price(self):
        return self.price_override if self.price_override is not None else self.food_item.price
