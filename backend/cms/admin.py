from django.contrib import admin

from .models import SiteSetting, Banner, Page, ContactMessage

for m in (SiteSetting, Banner, Page, ContactMessage,):
    admin.site.register(m)
