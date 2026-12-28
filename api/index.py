"""Vercel entry point: serves the Django API, /django-admin/ and uploaded photos."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings_vercel"

from django.core.wsgi import get_wsgi_application  # noqa: E402

app = get_wsgi_application()
