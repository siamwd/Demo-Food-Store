from rest_framework.pagination import LimitOffsetPagination, PageNumberPagination


class Pagination(PageNumberPagination):
    """Page-number pagination by default; switches to limit/offset when ?offset= is sent
    (used by the homepage infinite feed: first 32 dishes, then 12 at a time)."""
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100

    def paginate_queryset(self, queryset, request, view=None):
        if "offset" in request.query_params:
            self._lo = LimitOffsetPagination()
            self._lo.default_limit, self._lo.max_limit = 12, 100
            return self._lo.paginate_queryset(queryset, request, view)
        self._lo = None
        return super().paginate_queryset(queryset, request, view)

    def get_paginated_response(self, data):
        if self._lo:
            return self._lo.get_paginated_response(data)
        return super().get_paginated_response(data)
