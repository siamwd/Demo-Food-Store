from django.contrib import admin

from .models import Branch

for m in (Branch,):
    admin.site.register(m)
