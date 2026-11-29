from django.db import models
from django.conf import settings
import uuid


class Committee(models.Model):
    """Pakistani rotating savings committee (BC) tracker"""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='committees')
    name = models.CharField(max_length=120)
    monthly_amount = models.DecimalField(max_digits=12, decimal_places=2)
    members_count = models.PositiveIntegerField()
    my_turn = models.PositiveIntegerField(default=1)  # 1-based: kis mahine meri bari
    start_date = models.DateField()
    notes = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'committees'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.email} - {self.name}"


class Loan(models.Model):
    """Udhaar tracker — paisa diya ya liya"""
    DIRECTIONS = [
        ('lent', 'Maine Diya (Lent)'),
        ('borrowed', 'Maine Liya (Borrowed)'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='loans')
    person_name = models.CharField(max_length=120)
    direction = models.CharField(max_length=10, choices=DIRECTIONS)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    description = models.CharField(max_length=255, blank=True)
    date = models.DateField()
    due_date = models.DateField(null=True, blank=True)
    is_settled = models.BooleanField(default=False)
    settled_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'loans'
        ordering = ['is_settled', '-created_at']

    def __str__(self):
        return f"{self.user.email} - {self.person_name} - {self.amount}"
