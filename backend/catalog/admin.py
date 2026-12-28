from django.contrib import admin

from .models import Category, FoodItem, BranchMenu

for m in (Category, FoodItem, BranchMenu,):
    admin.site.register(m)
