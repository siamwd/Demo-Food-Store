from django.urls import path

from mediastore.storage import serve_media

from .urls import urlpatterns as base_urlpatterns

urlpatterns = [path("media/<path:name>", serve_media)] + base_urlpatterns
