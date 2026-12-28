from django.contrib import admin

from .models import Review

for m in (Review,):
    admin.site.register(m)
