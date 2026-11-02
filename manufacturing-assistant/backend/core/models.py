
import uuid
from django.conf import settings
from django.db import models


class ActivityLog(models.Model):
    user = models.CharField(max_length=150, default="admin")
    role = models.CharField(max_length=32, default="admin")
    activity = models.CharField(max_length=255)
    related_machine = models.CharField(max_length=255, blank=True, default="")
    related_manual = models.CharField(max_length=255, blank=True, default="")
    status = models.CharField(max_length=32, default="Success")
    details = models.TextField(blank=True, default="")
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-timestamp"]


class Machine(models.Model):
    STATUS_CHOICES = [
        ("operational", "Operational"),
        ("maintenance", "Maintenance"),
        ("offline", "Offline"),
        ("deactivated", "Deactivated"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    name = models.CharField(max_length=255)
    model = models.CharField(max_length=255)
    manufacturer = models.CharField(max_length=255, blank=True, default="")
    department = models.CharField(max_length=255, blank=True, default="")
    serial_number = models.CharField(max_length=128, blank=True, default="")
    status = models.CharField(
        max_length=32, choices=STATUS_CHOICES, default="operational"
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["id"]


class ProductType(models.Model):
    code = models.CharField(max_length=64, unique=True)
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]


class Manual(models.Model):
    PROCESSING_STATUS_CHOICES = [
        ("uploaded", "Uploaded"),
        ("extracting", "Extracting Text"),
        ("chunking", "Chunking"),
        ("embedding", "Generating Embeddings"),
        ("indexing", "Indexing in Qdrant"),
        ("indexed", "Successfully Indexed"),
        ("failed", "Failed"),
    ]

    name = models.CharField(max_length=255)
    model = models.CharField(max_length=255, blank=True, default="")
    manufacturer = models.CharField(max_length=255, blank=True, default="")
    revision = models.CharField(max_length=64, default="1.0")
    category = models.CharField(
        max_length=128, default="Operator & Maintenance Manual"
    )
    description = models.TextField(blank=True, default="")
    file = models.FileField(upload_to="manuals/")
    upload_date = models.DateTimeField(auto_now_add=True)
    processing_status = models.CharField(
        max_length=32, choices=PROCESSING_STATUS_CHOICES, default="uploaded"
    )
    processing_stage = models.CharField(max_length=64, default="Uploaded")
    error_message = models.TextField(blank=True, default="")
    page_count = models.IntegerField(default=0)
    chunk_count = models.IntegerField(default=0)
    is_latest_revision = models.BooleanField(default=True)
    is_active_revision = models.BooleanField(default=True)
    machine = models.ForeignKey(
        Machine,
        on_delete=models.SET_NULL,
        related_name="manuals",
        blank=True,
        null=True,
    )

    class Meta:
        ordering = ["-upload_date"]


class ManualChunk(models.Model):
    chunk_id = models.CharField(
        max_length=128, unique=True, default=uuid.uuid4
    )
    page_number = models.IntegerField(default=1)
    content = models.TextField()
    qdrant_point_id = models.CharField(max_length=128, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    manual = models.ForeignKey(
        Manual, on_delete=models.CASCADE, related_name="chunks"
    )

    class Meta:
        ordering = ["page_number", "id"]


class UserProfile(models.Model):
    ROLE_CHOICES = [
        ("admin", "Administrator"),
        ("engineer", "Engineer"),
        ("supervisor", "Supervisor"),
    ]

    role = models.CharField(max_length=32, choices=ROLE_CHOICES, default="engineer")
    department = models.CharField(max_length=255, blank=True, default="")
    is_active = models.BooleanField(default=True)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )


class QueryLog(models.Model):
    STATUS_CHOICES = [
        ("answered", "Answered"),
        ("insufficient_evidence", "Insufficient Evidence"),
        ("failed", "Failed"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="queries",
    )
    machine = models.ForeignKey(
        Machine,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="queries",
    )
    machine_id_str = models.CharField(max_length=64, blank=True, default="")
    question = models.TextField()
    answer = models.TextField()
    status = models.CharField(
        max_length=32, choices=STATUS_CHOICES, default="answered"
    )
    confidence = models.CharField(max_length=32, default="0%")
    manual_name = models.CharField(max_length=255, blank=True, default="")
    revision = models.CharField(max_length=64, blank=True, default="")
    page_number = models.CharField(max_length=64, blank=True, default="")
    hierarchy = models.CharField(max_length=255, blank=True, default="")
    source_references = models.JSONField(default=list, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)
    is_cleared = models.BooleanField(default=False)

    class Meta:
        ordering = ["-timestamp"]