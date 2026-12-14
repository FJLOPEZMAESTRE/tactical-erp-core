"""DRF Serializers for Client and MeasurementProfile."""
from __future__ import annotations

from rest_framework import serializers

from apps.clients.models import Client, MeasurementProfile


class MeasurementProfileSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source="client.name", read_only=True)

    class Meta:
        model = MeasurementProfile
        fields = [
            "id",
            "client",
            "client_name",
            "person_name",
            "role_or_department",
            "standard_size",
            "chest_cm",
            "waist_cm",
            "hip_cm",
            "sleeve_length_cm",
            "inseam_cm",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "client_name", "created_at", "updated_at"]


class ClientSerializer(serializers.ModelSerializer):
    measurement_profiles = MeasurementProfileSerializer(many=True, read_only=True)
    profiles_count = serializers.IntegerField(
        source="measurement_profiles.count",
        read_only=True,
    )

    class Meta:
        model = Client
        fields = [
            "id",
            "name",
            "tax_id",
            "client_type",
            "email",
            "phone",
            "address",
            "is_active",
            "profiles_count",
            "measurement_profiles",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "profiles_count",
            "measurement_profiles",
            "created_at",
            "updated_at",
        ]
