from django.conf import settings
from django.db import models


class RiderProfile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="rider_profile")
    vehicle = models.CharField(max_length=20, default="motorbike",
                               choices=[("motorbike", "Motorbike"), ("bicycle", "Bicycle"), ("walk", "On foot")])
    plate_number = models.CharField(max_length=30, blank=True)
    nid_number = models.CharField(max_length=30, blank=True)
    home_branch = models.ForeignKey("branches.Branch", null=True, blank=True, on_delete=models.SET_NULL, related_name="riders")
    is_online = models.BooleanField(default=False)
    lat = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    lng = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    last_seen = models.DateTimeField(null=True, blank=True)
    rating_avg = models.DecimalField(max_digits=3, decimal_places=2, default=5)

    def __str__(self):
        return f"Rider {self.user}"


class RiderEarning(models.Model):
    rider = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="earnings")
    order = models.OneToOneField("orders.Order", on_delete=models.CASCADE, related_name="earning")
    amount = models.DecimalField(max_digits=8, decimal_places=2)
    bonus = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    cash_collected = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    is_settled = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
