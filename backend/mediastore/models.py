from django.db import models


class StoredFile(models.Model):
    """An uploaded photo, kept in the database because Vercel has no permanent disk."""

    name = models.CharField(max_length=255, unique=True)
    data = models.BinaryField()
    created_at = models.DateTimeField(auto_now_add=True)
