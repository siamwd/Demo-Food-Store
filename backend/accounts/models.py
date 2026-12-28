from django.contrib.auth.models import AbstractUser, UserManager
from django.db import models


class Manager(UserManager):
    def _fill(self, email, extra):
        email = self.normalize_email(email)
        extra.setdefault("username", email)
        return email, extra

    def create_user(self, email=None, password=None, **extra):
        email, extra = self._fill(email, extra)
        return super().create_user(email=email, password=password, **extra)

    def create_superuser(self, email=None, password=None, **extra):
        email, extra = self._fill(email, extra)
        extra.setdefault("role", "admin")
        return super().create_superuser(email=email, password=password, **extra)


class User(AbstractUser):
    class Role(models.TextChoices):
        CUSTOMER = "customer", "Customer"
        BRANCH_MANAGER = "branch_manager", "Branch manager"
        RIDER = "rider", "Rider"
        ADMIN = "admin", "Admin"

    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=20, blank=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CUSTOMER, db_index=True)
    avatar_url = models.URLField(blank=True)
    google_sub = models.CharField(max_length=64, unique=True, null=True, blank=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]
    objects = Manager()

    @property
    def full_name(self):
        return (f"{self.first_name} {self.last_name}").strip() or self.email.split("@")[0]

    def __str__(self):
        return self.email


class Address(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="addresses")
    label = models.CharField(max_length=40, default="Home")
    line = models.CharField(max_length=255)
    area = models.CharField(max_length=80, blank=True)
    apartment = models.CharField(max_length=80, blank=True)
    phone = models.CharField(max_length=20)
    note = models.CharField(max_length=255, blank=True)
    lat = models.DecimalField(max_digits=9, decimal_places=6)
    lng = models.DecimalField(max_digits=9, decimal_places=6)
    is_default = models.BooleanField(default=False)

    class Meta:
        ordering = ["-is_default", "-id"]

    def save(self, *args, **kwargs):
        if self.is_default:
            Address.objects.filter(user=self.user).exclude(pk=self.pk).update(is_default=False)
        super().save(*args, **kwargs)
