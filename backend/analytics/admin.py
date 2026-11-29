from django.contrib import admin
from .models import Visitor, PageView, AnalyticsEvent


@admin.register(Visitor)
class VisitorAdmin(admin.ModelAdmin):
    list_display = ('visitor_id', 'device_type', 'browser', 'country',
                    'page_views', 'is_returning', 'first_seen', 'last_seen')
    list_filter = ('device_type', 'browser', 'country', 'is_returning')
    search_fields = ('visitor_id', 'last_page')
    readonly_fields = ('ip_hash', 'first_seen', 'last_seen', 'updated_at')
    ordering = ('-last_seen',)


@admin.register(PageView)
class PageViewAdmin(admin.ModelAdmin):
    list_display = ('path', 'visitor', 'device_type', 'timestamp')
    list_filter = ('device_type',)
    search_fields = ('path',)
    date_hierarchy = 'timestamp'
    ordering = ('-timestamp',)


@admin.register(AnalyticsEvent)
class AnalyticsEventAdmin(admin.ModelAdmin):
    list_display = ('event_name', 'page', 'visitor', 'timestamp')
    list_filter = ('event_name',)
    search_fields = ('event_name', 'page')
    date_hierarchy = 'timestamp'
    ordering = ('-timestamp',)