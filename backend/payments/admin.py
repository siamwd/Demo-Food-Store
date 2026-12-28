from django.contrib import admin

from .models import Payment

for m in (Payment,):
    admin.site.register(m)
