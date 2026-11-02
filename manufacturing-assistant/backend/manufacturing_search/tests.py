from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status
from core.models import Machine, Manual, QueryLog

User = get_user_model()


class ManufacturingSearchApiTests(TestCase):
    """
    Integration tests for Manufacturing AI Query, Machine Management,
    Manual Ingestion security permissions, and Query History.
    """

    def setUp(self):
        self.client = APIClient()

        # Seed test users
        self.engineer = User.objects.create_user(
            username="eng_qa",
            email="eng_qa@example.com",
            password="password123",
            role="engineer"
        )
        self.admin = User.objects.create_user(
            username="admin_qa",
            email="admin_qa@example.com",
            password="password123",
            role="admin",
            is_staff=True
        )

        # Seed test machines
        self.hp200 = Machine.objects.create(
            id="M-HP200",
            name="HP-200 Industrial Hydraulic Press",
            model="HP-200",
            status="operational"
        )
        self.ac90 = Machine.objects.create(
            id="M-AC90",
            name="AC-90 Industrial Air Compressor",
            model="AC-90",
            status="operational"
        )

        # Seed test manual
        self.manual = Manual.objects.create(
            name="HP-200 Operations Manual",
            model="HP-200",
            revision="1.0",
            machine=self.hp200,
            processing_status="indexed"
        )

    def test_01_machines_list(self):
        """Test GET /api/machines/ returns list of active machines."""
        response = self.client.get("/api/machines/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        machine_ids = [m["id"] for m in response.data]
        self.assertIn("M-HP200", machine_ids)
        self.assertIn("M-AC90", machine_ids)

    def test_02_missing_question_validation(self):
        """Test /api/ai/query/ rejects requests with missing question."""
        payload = {
            "machine_id": "M-HP200",
            "question": ""
        }
        response = self.client.post("/api/ai/query/", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("error", response.data)

    def test_03_missing_machine_id_validation(self):
        """Test /api/ai/query/ rejects requests with missing machine ID."""
        payload = {
            "machine_id": "",
            "question": "What does E17 mean?"
        }
        response = self.client.post("/api/ai/query/", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("error", response.data)

    def test_04_valid_query_end_to_end(self):
        """Test asking technical question about E17 returns grounded answer and citations."""
        self.client.force_authenticate(user=self.engineer)
        payload = {
            "machine_id": "M-HP200",
            "question": "What does E17 mean?",
            "structure_aware": True
        }
        response = self.client.post("/api/ai/query/", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["status"], "success")
        self.assertIn("answer_html", response.data)
        self.assertIn("source", response.data)
        self.assertTrue(len(response.data["source"]["manual_name"]) > 0)

        # Verify QueryLog was persisted
        log_entry = QueryLog.objects.filter(question="What does E17 mean?").first()
        self.assertIsNotNone(log_entry)
        self.assertEqual(log_entry.status, "answered")

    def test_05_unanswerable_query_safe_abstention(self):
        """Test asking out-of-scope question returns safe abstention without fabrication."""
        self.client.force_authenticate(user=self.engineer)
        payload = {
            "machine_id": "M-HP200",
            "question": "What is the warranty period and replacement cost?",
            "structure_aware": True
        }
        response = self.client.post("/api/ai/query/", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["status"], "insufficient_evidence")

        # Verify QueryLog has insufficient_evidence status
        log_entry = QueryLog.objects.filter(question="What is the warranty period and replacement cost?").first()
        self.assertIsNotNone(log_entry)
        self.assertEqual(log_entry.status, "insufficient_evidence")

    def test_06_automated_check_engineer_cannot_upload_manual(self):
        """
        AUTOMATED SECURITY CHECK:
        Engineers must NOT be permitted to upload manuals. Server returns HTTP 403 Forbidden.
        """
        self.client.force_authenticate(user=self.engineer)
        response = self.client.post("/api/manuals/upload/", {"name": "Test Manual"}, format="multipart")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("error", response.data)

    def test_07_unauthenticated_cannot_upload_manual(self):
        """Unauthenticated requests cannot upload manuals."""
        response = self.client.post("/api/manuals/upload/", {"name": "Test Manual"}, format="multipart")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_08_query_history_persisted_and_clearable(self):
        """Test retrieving and clearing query history."""
        self.client.force_authenticate(user=self.engineer)

        # Seed a query log
        QueryLog.objects.create(
            user=self.engineer,
            machine=self.hp200,
            machine_id_str="M-HP200",
            question="Filter check interval?",
            answer="Check every 100 hours.",
            status="answered"
        )

        response = self.client.get("/api/queries/history/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(len(response.data) >= 1)

        # Clear history
        clear_res = self.client.delete("/api/queries/history/clear/")
        self.assertEqual(clear_res.status_code, status.HTTP_200_OK)

        # History should now be empty for this engineer
        response_after = self.client.get("/api/queries/history/")
        self.assertEqual(len(response_after.data), 0)

    def test_09_admin_stats_overview(self):
        """Test GET /api/admin/stats/overview/ returns system statistics."""
        response = self.client.get("/api/admin/stats/overview/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("total_machines", response.data)
        self.assertIn("total_manuals", response.data)
        self.assertIn("total_chunks", response.data)
        self.assertIn("total_queries", response.data)
