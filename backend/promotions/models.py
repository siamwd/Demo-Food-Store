from decimal import ROUND_HALF_UP, Decimal

from django.db import models
from django.utils import timezone


class DeliveryRule(models.Model):
    """Distance band pricing, e.g. 0–2 km ৳29, 2–5 km ৳49, 5+ km ৳49 + ৳10/km beyond 5."""
    min_km = models.DecimalField(max_digits=5, decimal_places=2)
    max_km = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True, help_text="Empty = no upper limit")
    base_fee = models.DecimalField(max_digits=8, decimal_places=2)
    per_km_fee = models.DecimalField(max_digits=8, decimal_places=2, default=0, help_text="Charged per km above min_km")
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["min_km"]

    @staticmethod
    def fee_for(km):
        km = Decimal(str(round(km, 2)))
        rules = DeliveryRule.objects.filter(is_active=True)
        for r in rules:
            if km >= r.min_km and (r.max_km is None or km < r.max_km):
                extra = (km - r.min_km) * r.per_km_fee
                return (r.base_fee + extra).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
        last = rules.last()
        return last.base_fee if last else Decimal("49")


class Coupon(models.Model):
    class Kind(models.TextChoices):
        PERCENT = "percent", "Percent"
        FIXED = "fixed", "Fixed amount"
        FREE_DELIVERY = "free_delivery", "Free delivery"

    code = models.CharField(max_length=30, unique=True)
    description = models.CharField(max_length=160, blank=True)
    kind = models.CharField(max_length=20, choices=Kind.choices, default=Kind.PERCENT)
    value = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    max_discount = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    min_order = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    usage_limit = models.PositiveIntegerField(null=True, blank=True, help_text="Total uses allowed; empty = unlimited")
    per_user_limit = models.PositiveIntegerField(default=1)
    used_count = models.PositiveIntegerField(default=0)
    first_order_only = models.BooleanField(default=False)
    valid_from = models.DateTimeField(default=timezone.now)
    valid_to = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-is_active", "-id"]

    def save(self, *a, **kw):
        self.code = self.code.upper().strip()
        super().save(*a, **kw)

    def __str__(self):
        return self.code

    def validate_for(self, user, subtotal):
        """Returns (ok, message). Does not compute the amount."""
        now = timezone.now()
        if not self.is_active or now < self.valid_from or (self.valid_to and now > self.valid_to):
            return False, "This coupon is not active."
        if self.usage_limit is not None and self.used_count >= self.usage_limit:
            return False, "This coupon has been fully used."
        if subtotal < self.min_order:
            return False, f"Add ৳{self.min_order - subtotal:.0f} more to use this coupon."
        if user and user.is_authenticated:
            from orders.models import Order
            mine = Order.objects.filter(customer=user).exclude(status__in=Order.DEAD_STATUSES)
            if self.first_order_only and mine.exists():
                return False, "This coupon is for your first order only."
            if mine.filter(coupon=self).count() >= self.per_user_limit:
                return False, "You have already used this coupon."
        return True, "Coupon applied."

    def discount_for(self, subtotal, delivery_fee):
        """Returns (item_discount, delivery_discount)."""
        if self.kind == self.Kind.FREE_DELIVERY:
            return Decimal("0"), delivery_fee
        if self.kind == self.Kind.PERCENT:
            d = (subtotal * self.value / Decimal("100")).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
        else:
            d = self.value
        if self.max_discount is not None:
            d = min(d, self.max_discount)
        return min(d, subtotal), Decimal("0")
