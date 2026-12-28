from django.contrib import admin

from .models import Order, OrderItem, OrderEvent

for m in (Order, OrderItem, OrderEvent,):
    admin.site.register(m)
