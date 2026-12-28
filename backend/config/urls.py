from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenBlacklistView, TokenRefreshView

from accounts import views as acc
from analytics import views as analytics
from branches import views as branch
from catalog import views as cat
from cms import views as cms
from delivery import views as rider
from orders import views as orders
from payments import views as pay
from promotions import views as promo
from reviews import views as rev

public = DefaultRouter()
public.register("foods", cat.PublicFoodViewSet, basename="food")
public.register("categories", cat.PublicCategoryViewSet, basename="category")
public.register("branches", cat.PublicBranchViewSet, basename="branch")
public.register("orders", orders.CustomerOrderViewSet, basename="order")
public.register("reviews", rev.ReviewViewSet, basename="review")
public.register("auth/addresses", acc.AddressViewSet, basename="address")

admin_r = DefaultRouter()
admin_r.register("orders", orders.AdminOrderViewSet, basename="admin-order")
admin_r.register("branches", cat.AdminBranchViewSet, basename="admin-branch")
admin_r.register("categories", cat.AdminCategoryViewSet, basename="admin-category")
admin_r.register("foods", cat.AdminFoodViewSet, basename="admin-food")
admin_r.register("users", acc.AdminUserViewSet, basename="admin-user")
admin_r.register("riders", rider.AdminRiderViewSet, basename="admin-rider")
admin_r.register("coupons", promo.AdminCouponViewSet, basename="admin-coupon")
admin_r.register("delivery-rules", promo.AdminDeliveryRuleViewSet, basename="admin-delivery-rule")
admin_r.register("payments", pay.AdminPaymentViewSet, basename="admin-payment")
admin_r.register("banners", cms.AdminBannerViewSet, basename="admin-banner")
admin_r.register("pages", cms.AdminPageViewSet, basename="admin-page")
admin_r.register("messages", cms.AdminContactViewSet, basename="admin-message")
admin_r.register("reviews", rev.AdminReviewViewSet, basename="admin-review")

branch_r = DefaultRouter()
branch_r.register("orders", branch.BranchOrderViewSet, basename="branch-order")
branch_r.register("menu", branch.BranchMenuViewSet, basename="branch-menu")
branch_r.register("foods", branch.BranchFoodViewSet, basename="branch-food")

urlpatterns = [
    path("django-admin/", admin.site.urls),
    # auth
    path("api/auth/register/", acc.RegisterView.as_view()),
    path("api/auth/login/", acc.LoginView.as_view()),
    path("api/auth/google/", acc.GoogleLoginView.as_view()),
    path("api/auth/refresh/", TokenRefreshView.as_view()),
    path("api/auth/logout/", TokenBlacklistView.as_view()),
    path("api/auth/me/", acc.MeView.as_view()),
    # public
    path("api/site/", cms.public_site),
    path("api/pages/<slug:slug>/", cms.public_page),
    path("api/contact/", cms.contact),
    path("api/search/suggest/", cat.search_suggest),
    path("api/delivery-rules/", promo.public_delivery_rules),
    path("api/coupons/validate/", promo.validate_coupon),
    # payments
    path("api/payments/<str:code>/init/", pay.init_payment),
    path("api/payments/mock/<int:pk>/complete/", pay.mock_complete),
    path("api/payments/bkash/callback/", pay.bkash_callback),
    path("api/payments/sslcommerz/return/", pay.sslcommerz_return),
    path("api/payments/sslcommerz/ipn/", pay.sslcommerz_ipn),
    # branch dashboard
    path("api/branch/profile/", branch.BranchProfileView.as_view()),
    path("api/branch/report/", branch.branch_report),
    path("api/branch/", include(branch_r.urls)),
    # rider app
    path("api/rider/me/", rider.me),
    path("api/rider/orders/", rider.assigned),
    path("api/rider/orders/<str:code>/status/", rider.update_status),
    path("api/rider/history/", rider.history),
    path("api/rider/earnings/", rider.earnings),
    # admin dashboard
    path("api/admin/overview/", analytics.overview),
    path("api/admin/settings/", cms.admin_settings),
    path("api/admin/", include(admin_r.urls)),
    path("api/", include(public.urls)),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
