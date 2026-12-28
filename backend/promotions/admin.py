from django.contrib import admin

from .models import Coupon, DeliveryRule

for m in (Coupon, DeliveryRule,):
    admin.site.register(m)
