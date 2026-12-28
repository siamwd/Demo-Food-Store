from rest_framework import permissions, serializers, viewsets
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from core.permissions import IsAdmin

from .models import Banner, ContactMessage, Page, SiteSetting


class SiteSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteSetting
        exclude = ["id"]


class PublicSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteSetting
        fields = ["site_name", "tagline", "tagline_bn", "multi_branch", "hotline", "support_email", "office_address",
                  "facebook_url", "instagram_url", "platform_fee", "free_delivery_over", "min_order", "cod_limit",
                  "enabled_payment_methods"]


class BannerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Banner
        fields = "__all__"


class PageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Page
        fields = "__all__"


class ContactSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = "__all__"
        read_only_fields = ["is_resolved", "created_at"]


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def public_site(request):
    """Everything the homepage needs in one call."""
    return Response({
        "settings": PublicSettingSerializer(SiteSetting.get()).data,
        "banners": BannerSerializer(Banner.objects.filter(is_active=True), many=True, context={"request": request}).data,
    })


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def public_page(request, slug):
    p = Page.objects.filter(slug=slug, is_published=True).first()
    if not p:
        return Response({"detail": "Not found"}, status=404)
    return Response(PageSerializer(p).data)


class ContactThrottle(AnonRateThrottle):
    rate = "5/hour"


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
@throttle_classes([ContactThrottle])
def contact(request):
    s = ContactSerializer(data=request.data)
    s.is_valid(raise_exception=True)
    s.save()
    return Response({"detail": "Thanks! Our team will get back to you soon."}, status=201)


@api_view(["GET", "PATCH"])
@permission_classes([IsAdmin])
def admin_settings(request):
    obj = SiteSetting.get()
    if request.method == "PATCH":
        s = SiteSettingSerializer(obj, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
    return Response(SiteSettingSerializer(obj).data)


class AdminBannerViewSet(viewsets.ModelViewSet):
    queryset = Banner.objects.all()
    serializer_class = BannerSerializer
    permission_classes = [IsAdmin]


class AdminPageViewSet(viewsets.ModelViewSet):
    queryset = Page.objects.all()
    serializer_class = PageSerializer
    permission_classes = [IsAdmin]


class AdminContactViewSet(viewsets.ModelViewSet):
    queryset = ContactMessage.objects.all()
    serializer_class = ContactSerializer
    permission_classes = [IsAdmin]
    filterset_fields = ["is_resolved"]
    search_fields = ["name", "email", "message"]
