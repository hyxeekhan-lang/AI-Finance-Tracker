"""Gamification API views: streak + badges, weekly summary, and a punch-in
endpoint that records today's activity and evaluates new badges.

Every view is auth-enforced (IsAuthenticated) and scoped to request.user.
No cross-user data is read or returned.
"""
import logging

from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Streak, Badge
from .gamification_service import (
    BADGE_REGISTRY, touch_streak, get_streak, week_active_count,
    evaluate_badges, build_weekly_summary,
)

logger = logging.getLogger(__name__)


def _badge_payload(badge: Badge) -> dict:
    meta = BADGE_REGISTRY.get(badge.badge_key, {})
    return {
        'badge_key': badge.badge_key,
        'title': meta.get('title', badge.badge_key),
        'emoji': meta.get('emoji', '🏅'),
        'tier': badge.tier,
        'desc': meta.get('desc', ''),
        'earned_at': badge.earned_at.isoformat(),
    }


class StreakView(APIView):
    """GET: current streak, longest streak, this-week active days, and the
    badges the user has earned. POST: punch in for today (record activity),
    update the streak, and evaluate newly-earned badges."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        streak = get_streak(request.user)
        badges = Badge.objects.filter(user=request.user).order_by('-earned_at')
        active_days = week_active_count(streak)
        return Response({
            'current_streak': streak.current_streak,
            'longest_streak': streak.longest_streak,
            'last_active_date': streak.last_active_date.isoformat() if streak.last_active_date else None,
            'week_active_days': active_days,
            'badges': [_badge_payload(b) for b in badges],
            'badges_earned': badges.count(),
            'badges_total': len(BADGE_REGISTRY),
        })

    def post(self, request):
        """Record activity for today and evaluate badges."""
        try:
            streak = touch_streak(request.user)
            new_badges = evaluate_badges(request.user)
        except Exception:
            logger.exception('streak punch failed')
            return Response(
                {'error': 'Could not update streak'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
        active_days = week_active_count(streak)
        return Response({
            'current_streak': streak.current_streak,
            'longest_streak': streak.longest_streak,
            'last_active_date': streak.last_active_date.isoformat() if streak.last_active_date else None,
            'week_active_days': active_days,
            'new_badges': [_badge_payload(b) for b in new_badges],
        }, status=status.HTTP_200_OK)


class WeeklySummaryView(APIView):
    """GET: this-week vs last-week income/expense summary + active days."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(build_weekly_summary(request.user))


class BadgesView(generics.ListAPIView):
    """GET: all earned badges for the user."""
    permission_classes = [permissions.IsAuthenticated]

    def list(self, request, *args, **kwargs):
        badges = Badge.objects.filter(user=request.user).order_by('-earned_at')
        return Response({
            'badges': [_badge_payload(b) for b in badges],
            'earned': badges.count(),
            'total': len(BADGE_REGISTRY),
        })
