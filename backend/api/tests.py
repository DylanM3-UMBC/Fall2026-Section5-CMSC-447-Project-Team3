from types import SimpleNamespace
from unittest.mock import MagicMock, patch
import json

from django.http import JsonResponse
from django.test import RequestFactory, SimpleTestCase
from supabase_auth.errors import AuthApiError

from .auth import require_supabase_user


class RequestAuthenticationTests(SimpleTestCase):
    def setUp(self):
        self.factory = RequestFactory()

    @patch("api.auth.create_client")
    def test_missing_or_malformed_headers_do_not_run_view(self, create_client):
        @require_supabase_user
        def view(request):
            self.fail("Unauthenticated request reached the view")

        for header in ("", "Basic abc", "Bearer", "Bearer a b"):
            with self.subTest(header=header):
                response = view(self.factory.get("/projects", HTTP_AUTHORIZATION=header))
                self.assertEqual(response.status_code, 401)
        create_client.assert_not_called()

    @patch("api.auth.create_client")
    def test_valid_token_attaches_verified_user(self, create_client):
        user = SimpleNamespace(id="verified-user")
        create_client.return_value.auth.get_user.return_value = SimpleNamespace(user=user)

        @require_supabase_user
        def view(request):
            self.assertIs(request.supabase_user, user)
            return JsonResponse({"ok": True})

        response = view(self.factory.get("/projects", HTTP_AUTHORIZATION="Bearer test-token"))
        self.assertEqual(response.status_code, 200)
        create_client.return_value.auth.get_user.assert_called_once_with("test-token")

    @patch("api.auth.create_client")
    def test_failed_verification_blocks_view(self, create_client):
        @require_supabase_user
        def view(request):
            self.fail("Failed verification reached the view")

        for failure, status in (
            (AuthApiError("Invalid token", 401, "bad_jwt"), 401),
            (AuthApiError("Expired token", 403, "jwt_expired"), 401),
            (AuthApiError("Unavailable", 500, "unexpected_failure"), 503),
            (ConnectionError("Offline"), 503),
        ):
            with self.subTest(status=status, failure=str(failure)):
                create_client.return_value.auth.get_user.side_effect = failure
                response = view(self.factory.get("/projects", HTTP_AUTHORIZATION="Bearer test-token"))
                self.assertEqual(response.status_code, status)

    def test_project_endpoints_require_auth_but_login_and_signup_are_public(self):
        for path in ("/projects", "/projects/search?name=test"):
            self.assertEqual(self.client.get(path).status_code, 401)
        for path in ("/signup", "/login"):
            # Empty credentials reach each public view's validation.
            self.assertEqual(self.client.post(path, {}, content_type="application/json").status_code, 400)


class FloorTaskTests(SimpleTestCase):
    @patch("api.views.supabase_admin")
    @patch("api.auth.create_client")
    def test_create_task_keeps_name_and_type_out_of_pin_data(self, create_client, admin):
        create_client.return_value.auth.get_user.return_value = SimpleNamespace(
            user=SimpleNamespace(id="verified-user")
        )

        def query(data):
            result = MagicMock()
            result.select.return_value = result
            result.eq.return_value = result
            result.limit.return_value = result
            result.insert.return_value = result
            result.execute.return_value = SimpleNamespace(data=data)
            return result

        project = query([{"project_id": 1, "created_by": "verified-user"}])
        floor = query([{"floor_id": 2}])
        existing = query([])
        inserted = query([{"task_id": 7}])
        admin.table.side_effect = [project, floor, existing, inserted]
        pin = {
            "id": "pin_new",
            "number": 1,
            "x": 12,
            "y": 34,
            "title": "Repair door",
            "type": "Issue",
            "status": "open",
            "color": "#E53935",
            "comments": [],
            "photos": [],
        }

        response = self.client.put(
            "/projects/1/floors/2/tasks",
            data=json.dumps({"tasks": [pin]}),
            content_type="application/json",
            HTTP_AUTHORIZATION="Bearer test-token",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["tasks"][0]["id"], "7")
        fields = inserted.insert.call_args.args[0]
        self.assertEqual(fields["task_name"], "Repair door")
        self.assertEqual(fields["task_type"], "Issue")
        self.assertNotIn("title", fields["pin_data"])
        self.assertNotIn("type", fields["pin_data"])
        self.assertNotIn("id", fields["pin_data"])
        self.assertEqual(fields["pin_data"]["x"], 12)
