from django.contrib import admin

from .models import RiderProfile, RiderEarning

for m in (RiderProfile, RiderEarning,):
    admin.site.register(m)
