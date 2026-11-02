from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status

User = get_user_model()


class AuthenticationApiTests(TestCase):
    """
    Test suite for user authentication and role verification.
    """

    def setUp(self):
        self.client = APIClient()

        # 1. Standard active engineer account
        self.engineer = User.objects.create_user(
            username="eng_test",
            email="eng_test@example.com",
            password="testpassword123",
            role="engineer",
            is_active=True
        )

        # 2. Standard active admin account
        self.admin = User.objects.create_user(
            username="admin_test",
            email="admin_test@example.com",
            password="testpassword123",
            role="admin",
            is_active=True
        )

        # 3. Inactive account
        self.inactive_user = User.objects.create_user(
            username="inactive_test",
            email="inactive_test@example.com",
            password="testpassword123",
            role="engineer",
            is_active=False
        )

    def test_01_valid_login(self):
        """Test valid login returns 200 OK, authentication token, and correct role."""
        payload = {
            "email": "eng_test@example.com",
            "password": "testpassword123",
            "requested_role": "engineer"
        }
        response = self.client.post("/api/auth/login/", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("token", response.data)
        self.assertEqual(response.data["role"], "engineer")
        self.assertEqual(response.data["user"]["email"], "eng_test@example.com")

    def test_02_invalid_password(self):
        """Test login with wrong password returns 401 Unauthorized."""
        payload = {
            "email": "eng_test@example.com",
            "password": "wrongpassword",
            "requested_role": "engineer"
        }
        response = self.client.post("/api/auth/login/", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertIn("error", response.data)

    def test_03_invalid_email(self):
        """Test login with non-existent email returns 401 Unauthorized."""
        payload = {
            "email": "nonexistent@example.com",
            "password": "testpassword123",
            "requested_role": "engineer"
        }
        response = self.client.post("/api/auth/login/", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_04_wrong_role_mismatch(self):
        """Test requesting a role that does not match account role returns 403 Forbidden."""
        payload = {
            "email": "eng_test@example.com",
            "password": "testpassword123",
            "requested_role": "admin"  # Account is engineer
        }
        response = self.client.post("/api/auth/login/", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("error", response.data)

    def test_05_inactive_account_denial(self):
        """Test inactive account cannot authenticate and returns 403 Forbidden."""
        payload = {
            "email": "inactive_test@example.com",
            "password": "testpassword123",
            "requested_role": "engineer"
        }
        response = self.client.post("/api/auth/login/", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("error", response.data)

    def test_06_profile_authenticated(self):
        """Test /api/auth/me/ returns user profile when authenticated."""
        self.client.force_authenticate(user=self.engineer)
        response = self.client.get("/api/auth/me/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["email"], "eng_test@example.com")
        self.assertEqual(response.data["role"], "engineer")

    def test_07_profile_unauthenticated(self):
        """Test /api/auth/me/ returns 401 when unauthenticated."""
        response = self.client.get("/api/auth/me/")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
