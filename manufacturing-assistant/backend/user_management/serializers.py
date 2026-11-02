from rest_framework import serializers


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    requested_role = serializers.ChoiceField(
        choices=['admin', 'engineer', 'supervisor']
    )