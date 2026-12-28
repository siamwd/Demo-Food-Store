import mimetypes
from urllib.parse import quote

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import Storage
from django.http import Http404, HttpResponse
from django.utils.deconstruct import deconstructible

from .models import StoredFile


@deconstructible
class DatabaseStorage(Storage):
    def _open(self, name, mode="rb"):
        try:
            return ContentFile(bytes(StoredFile.objects.get(name=name).data), name=name)
        except StoredFile.DoesNotExist:
            raise FileNotFoundError(name)

    def _save(self, name, content):
        content.seek(0)
        StoredFile.objects.create(name=name, data=content.read())
        return name

    def exists(self, name):
        # Bundled demo photos are static files and win over the database,
        # so an upload must never reuse one of their names.
        return name in _bundled_names() or StoredFile.objects.filter(name=name).exists()

    def delete(self, name):
        StoredFile.objects.filter(name=name).delete()

    def size(self, name):
        return len(self._open(name).read())

    def url(self, name):
        return settings.MEDIA_URL + quote(name)


def _bundled_names():
    from core.management.commands import seed

    return (
        {f"foods/{f}" for f in seed.FOOD_IMAGE_FILES.values()}
        | {f"categories/{f}" for f in seed.CATEGORY_IMAGE_FILES}
        | {f"branches/{b[1]}.jpg" for b in seed.BRANCHES}
        | {f"banners/{b}.jpg" for b in ("first-order", "weekend", "big-orders")}
    )


def serve_media(request, name):
    data = StoredFile.objects.filter(name=name).values_list("data", flat=True).first()
    content_type = mimetypes.guess_type(name)[0] or ""
    if data is None or not content_type.startswith("image/") or "svg" in content_type:
        raise Http404
    response = HttpResponse(bytes(data), content_type=content_type)
    response["Cache-Control"] = "public, max-age=31536000, immutable"
    response["X-Content-Type-Options"] = "nosniff"
    return response
