from decimal import Decimal

from django.db import models


class SiteSetting(models.Model):
    """Single row of site-wide settings editable from the admin dashboard."""
    site_name = models.CharField(max_length=80, default="Demo Store")
    tagline = models.CharField(max_length=160, default="Cooked fresh in our kitchens, at your door in 30 minutes.")
    tagline_bn = models.CharField(max_length=160, default="ক্ষুধা লাগলেই — ডেমো স্টোর।")
    multi_branch = models.BooleanField(default=True, help_text="Show the branches section and branch picker")
    hotline = models.CharField(max_length=30, blank=True)
    support_email = models.EmailField(blank=True)
    office_address = models.CharField(max_length=255, blank=True)
    facebook_url = models.URLField(blank=True)
    instagram_url = models.URLField(blank=True)
    platform_fee = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal("5"))
    surge_fee = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal("0"),
                                    help_text="Extra delivery charge during rain/peak; set 0 to turn off")
    free_delivery_over = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    min_order = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("199"))
    cod_limit = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("3000"))
    rider_base_pay = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal("45"))
    rider_per_km = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal("10"))
    enabled_payment_methods = models.JSONField(default=list, blank=True,
                                               help_text='e.g. ["cod","bkash","nagad","rocket","card"]')

    @classmethod
    def get(cls):
        obj, _ = cls.objects.get_or_create(pk=1, defaults={"enabled_payment_methods": ["cod", "bkash", "nagad", "rocket", "card"]})
        return obj

    def __str__(self):
        return "Site settings"


class Banner(models.Model):
    class Placement(models.TextChoices):
        HERO = "hero", "Hero"
        OFFER = "offer", "Offer strip"

    placement = models.CharField(max_length=10, choices=Placement.choices, default=Placement.OFFER)
    eyebrow = models.CharField(max_length=60, blank=True)
    title = models.CharField(max_length=120)
    subtitle = models.CharField(max_length=200, blank=True)
    image = models.ImageField(upload_to="banners/", blank=True, null=True)
    cta_text = models.CharField(max_length=40, blank=True)
    cta_link = models.CharField(max_length=200, blank=True)
    theme = models.CharField(max_length=10, default="dark", choices=[("dark", "Dark"), ("brand", "Brand red"), ("amber", "Amber")])
    sort_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["sort_order", "id"]


class Page(models.Model):
    slug = models.SlugField(unique=True)
    title = models.CharField(max_length=120)
    body = models.TextField()
    is_published = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)


class ContactMessage(models.Model):
    name = models.CharField(max_length=120)
    email = models.EmailField()
    phone = models.CharField(max_length=20, blank=True)
    subject = models.CharField(max_length=160, blank=True)
    message = models.TextField()
    is_resolved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["is_resolved", "-created_at"]
