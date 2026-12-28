from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Address, User


@admin.register(User)
class BhojUserAdmin(UserAdmin):
    list_display = ("email", "first_name", "role", "is_active", "date_joined")
    list_filter = ("role", "is_active")
    search_fields = ("email", "first_name", "phone")
    ordering = ("-date_joined",)
    fieldsets = UserAdmin.fieldsets + (("Demo Store", {"fields": ("role", "phone", "avatar_url", "google_sub")}),)


admin.site.register(Address)
