from rest_framework.permissions import BasePermission


class HasRole(BasePermission):
    roles: tuple = ()

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.is_active and (u.role in self.roles or u.is_superuser))


class IsAdmin(HasRole):
    roles = ("admin",)


class IsBranchManager(HasRole):
    roles = ("branch_manager", "admin")


class IsRider(HasRole):
    roles = ("rider",)
