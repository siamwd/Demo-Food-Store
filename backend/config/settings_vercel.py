"""Production settings for Vercel. Local development keeps using config.settings."""
import hashlib
import os

os.environ.setdefault("DEBUG", "False")

import dj_database_url  # noqa: E402
from django.core.exceptions import ImproperlyConfigured  # noqa: E402

from .settings import *  # noqa: E402,F401,F403
from .settings import BASE_DIR, INSTALLED_APPS, env, env_list  # noqa: E402

_db_url = env("DATABASE_URL")
if not _db_url:
    raise ImproperlyConfigured("DATABASE_URL is missing. Connect a Postgres database to this Vercel project.")
DATABASES = {"default": dj_database_url.parse(_db_url, conn_max_age=0)}
DATABASES["default"]["DISABLE_SERVER_SIDE_CURSORS"] = True  # required by pooled connections

# Without an explicit SECRET_KEY, derive one from the private database URL
# rather than fall back to the development key, which is public in this repo.
SECRET_KEY = env("SECRET_KEY") or hashlib.sha256(
    f"demo-food-store:{env('DATABASE_URL_UNPOOLED') or _db_url}".encode()).hexdigest()

_hosts = [h for h in (env("VERCEL_PROJECT_PRODUCTION_URL"), env("VERCEL_BRANCH_URL"), env("VERCEL_URL")) if h]
ALLOWED_HOSTS = _hosts + env_list("ALLOWED_HOSTS")
CSRF_TRUSTED_ORIGINS = [f"https://{h}" for h in ALLOWED_HOSTS]
CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS")  # website and API share one domain

_site = f"https://{_hosts[0]}" if _hosts else "http://localhost:8000"
FRONTEND_URL = env("FRONTEND_URL", _site)
BACKEND_URL = env("BACKEND_URL", _site)

# Vercel's disk is not permanent, so uploaded photos are kept in Postgres.
INSTALLED_APPS = INSTALLED_APPS + ["mediastore"]
ROOT_URLCONF = "config.urls_vercel"
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR.parent / "frontend" / "dist" / "static"
STORAGES = {
    "default": {"BACKEND": "mediastore.storage.DatabaseStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}
