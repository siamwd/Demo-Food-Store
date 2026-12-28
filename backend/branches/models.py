import math
from datetime import datetime

from django.conf import settings
from django.db import models
from django.utils import timezone


def haversine_km(lat1, lng1, lat2, lng2):
    r = 6371.0
    p1, p2 = math.radians(float(lat1)), math.radians(float(lat2))
    dp = p2 - p1
    dl = math.radians(float(lng2) - float(lng1))
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


class Branch(models.Model):
    name = models.CharField(max_length=120)
    slug = models.SlugField(unique=True)
    address = models.CharField(max_length=255)
    area = models.CharField(max_length=80, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    image = models.ImageField(upload_to="branches/", blank=True, null=True)
    lat = models.DecimalField(max_digits=9, decimal_places=6)
    lng = models.DecimalField(max_digits=9, decimal_places=6)
    delivery_radius_km = models.DecimalField(max_digits=5, decimal_places=2, default=6)
    opens_at = models.TimeField(default="10:00")
    closes_at = models.TimeField(default="23:30")
    avg_prep_minutes = models.PositiveIntegerField(default=15)
    is_active = models.BooleanField(default=True)
    is_paused = models.BooleanField(default=False, help_text="Temporarily stop taking orders")
    manager = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                related_name="managed_branches", limit_choices_to={"role": "branch_manager"})
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "branches"

    def __str__(self):
        return self.name

    def is_open_now(self, now=None):
        if not self.is_active or self.is_paused:
            return False
        t = timezone.localtime(now or timezone.now()).time()
        if self.opens_at <= self.closes_at:
            return self.opens_at <= t <= self.closes_at
        return t >= self.opens_at or t <= self.closes_at  # past midnight

    def distance_km(self, lat, lng):
        return haversine_km(self.lat, self.lng, lat, lng)

    def eta_minutes(self, distance_km):
        # prep time + ~3 min per km riding in Dhaka traffic + handover buffer
        low = self.avg_prep_minutes + int(distance_km * 3) + 5
        return low, low + 10


def nearest_branch(lat, lng, require_open=True):
    """Nearest active branch whose delivery radius covers the point. Returns (branch, km) or (None, None)."""
    best = None
    for b in Branch.objects.filter(is_active=True):
        if require_open and not b.is_open_now():
            continue
        d = b.distance_km(lat, lng)
        if d <= float(b.delivery_radius_km) and (best is None or d < best[1]):
            best = (b, d)
    return best or (None, None)
