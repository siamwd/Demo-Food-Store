from datetime import timedelta

from django.db.models import Avg, Count, DurationField, ExpressionWrapper, F, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.models import User
from branches.models import Branch
from branches.views import sales_report
from core.permissions import IsAdmin
from orders.models import Order
from payments.models import Payment


def _pct(cur, prev):
    if not prev:
        return None
    return round((float(cur) - float(prev)) / float(prev) * 100, 1)


@api_view(["GET"])
@permission_classes([IsAdmin])
def overview(request):
    days = min(int(request.query_params.get("days", 14)), 365)
    now = timezone.now()
    since, prev_since = now - timedelta(days=days), now - timedelta(days=days * 2)
    branch = request.query_params.get("branch")

    base = Order.objects.exclude(status__in=Order.DEAD_STATUSES)
    if branch:
        base = base.filter(branch_id=branch)
    cur, prev = base.filter(created_at__gte=since), base.filter(created_at__gte=prev_since, created_at__lt=since)
    sales = cur.filter(status="delivered").aggregate(s=Sum("total"))["s"] or 0
    prev_sales = prev.filter(status="delivered").aggregate(s=Sum("total"))["s"] or 0

    dur = ExpressionWrapper(F("delivered_at") - F("created_at"), output_field=DurationField())
    avg = cur.filter(status="delivered", delivered_at__isnull=False).annotate(d=dur).aggregate(a=Avg("d"))["a"]

    by_day = list(cur.filter(status="delivered").annotate(day=TruncDate("created_at")).values("day")
                  .annotate(revenue=Sum("total"), orders=Count("id")).order_by("day"))
    methods = list(cur.values("payment_method").annotate(n=Count("id"), amount=Sum("total")).order_by("-n"))
    statuses = dict(cur.values_list("status").annotate(n=Count("id")))
    branches = list(cur.values("branch__name").annotate(orders=Count("id"), revenue=Sum("total")).order_by("-revenue"))
    open_now = sum(1 for b in Branch.objects.filter(is_active=True) if b.is_open_now())

    return Response({
        "days": days,
        "kpis": {
            "gross_sales": sales, "gross_sales_change": _pct(sales, prev_sales),
            "orders": cur.count(), "orders_change": _pct(cur.count(), prev.count()),
            "avg_delivery_minutes": round(avg.total_seconds() / 60) if avg else None,
            "new_customers": User.objects.filter(role="customer", date_joined__gte=since).count(),
            "branches_open": open_now, "branches_total": Branch.objects.filter(is_active=True).count(),
            "live_orders": base.filter(status__in=Order.ACTIVE_STATUSES).count(),
            "refunds_pending": Order.objects.filter(payment_status="refund_pending").count(),
            "failed_payments": Payment.objects.filter(status="failed", created_at__gte=since).count(),
        },
        "sales_by_day": by_day,
        "payment_methods": methods,
        "status_counts": statuses,
        "branches": branches,
        "top_items": sales_report(None, days)["top_items"],
    })
