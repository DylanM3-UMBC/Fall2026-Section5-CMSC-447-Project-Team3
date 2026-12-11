from types import SimpleNamespace
from unittest.mock import patch, MagicMock
import json
import jsonschema
import datetime
from django.http import JsonResponse
from django.test import RequestFactory, SimpleTestCase, TestCase
from supabase_auth.errors import AuthApiError
from django.contrib.auth.models import User
from .views import all_projects_in_system, login, signup, all_projects_in_system
# from .views import task, comment, edit, delete, all_projects_in_system, login, signup, all_projects_in_system

from .views import active_project_by_name, projects, project_floors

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


# class TestTask(TestCase):
#     @classmethod
#     def setUpTestData(cls):
#         cls.user = User.objects.create_user(username="tester@umbc.edu", password="123")
#         cls.project_name = "test_project"
#         cls.project_desc = "test_project_desc"
#         cls.created_by = "test_user@umbc.edu"
#         cls.created_on = datetime.datetime.now(datetime.timezone.utc).isoformat()
#         cls.modified_on = datetime.datetime.now(datetime.timezone.utc).isoformat()
#         cls.task_id = 1
#         cls.is_active_true = True
#         cls.is_active_false = False
#         cls.is_superuser_true = True
#         cls.is_superuser_false = False
#
#     def setUp(self):
#         self.factory = RequestFactory()
#
#     @patch("api.views.supabase_admin")
#     def test_tasks_contains_all_required_fields(self, mock_supabase):
#         payload = {
#             "project_name": self.project_name,
#             "project_desc": self.project_desc,
#             "task_id": self.task_id,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_true
#         }
#         mock_supabase.table.return_value.select.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.get("/api/task/")
#         response = task(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_true
#         }
#
#         self.assertEqual(response.status_code, 200)
#         self.assertEqual(data, payload)
#         self.assertEqual(set(data.keys()), required_keys)
#         self.assertEqual(set(data.values()), required_values)
#         # self.assertIn("GET", response.headers["Allow"])
#
#     @patch("api.views.supabase_admin")
#     def test_task_missing_required_fields(self, mock_supabase):
#         payload = {
#             "project_desc": self.project_desc,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_true
#         }
#         mock_supabase.table.return_value.select.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.get("/api/task/", data=payload)
#         response = task(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#
#         self.assertEqual(response.status_code, 400)
#         self.assertEqual(data, payload)
#         self.assertNotEqual(set(data.keys()), required_keys)
#         self.assertNotEqual(set(data.values()), required_values)
#
#
#     # @patch("api.views.supabase_admin")
#     # ## FUTURE implementation
#     # def test_task_is_not_active(self, mock_supabase):
#     #     payload = {
#     #         "project_name": self.project_name,
#     #         "project_desc": self.project_desc,
#     #         "created_by": self.created_by,
#     #         "created_on": self.created_on,
#     #         "modified_on": self.modified_on,
#     #         "is_active": self.is_active_false
#     #     }
#     #     mock_supabase.table.return_value.select.return_value.execute.return_value.data = [payload]
#     #
#     #     request = self.factory.get("/api/task/")
#     #     response = task(request)
#     #     data = json.loads(response.content)
#     #     required_fields = {
#     #         "project_name",
#     #         "project_desc",
#     #         "task_id",
#     #         "created_by",
#     #         "created_on",
#     #         "modified_on",
#     #         "is_active"
#     #     }
#     #     self.assertEqual(response.status_code, 200)
#     #     self.assertEqual(set(data.keys()), required_fields)
#
#     @patch("api.views.supabase_admin")
#     def test_task_method_valid(self, mock_supabase):
#         payload = {
#             "project_name": self.project_name,
#             "project_desc": self.project_desc,
#             "task_id": self.task_id,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_true
#         }
#         mock_supabase.table.return_value.insert.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.post("/api/task/", data=json.dumps(payload), content_type="application/json",)
#         response = task(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_true
#         }
#
#         self.assertEqual(response.status_code, 200)
#         self.assertEqual(data, payload)
#         self.assertEqual(set(data.keys()), required_keys)
#         self.assertEqual(set(data.values()), required_values)
#         # self.assertIn("POST", response.headers["Allow"])
#
#     @patch("api.views.supabase_admin")
#     def test_task_method_invalid(self, mock_supabase):
#         payload = {
#             "project_name": self.project_name,
#             "project_desc": self.project_desc,
#             "task_id": self.task_id,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_true
#         }
#         mock_supabase.table.return_value.insert.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.put("/api/task/", data=json.dumps(payload), content_type="application/json",)
#         response = task(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_true
#         }
#
#         self.assertEqual(response.status_code, 405)
#         # self.assertNotIn("PUT", response.headers["Allow"])
#         self.assertEqual(data, payload)
#         self.assertNotEqual(set(data.keys()), required_keys)
#         self.assertNotEqual(set(data.values()), required_values)
#
# class TestComment(TestCase):
#     @classmethod
#     def setUpTestData(cls):
#         cls.user = User.objects.create_user(username="tester@umbc.edu", password="123")
#         cls.project_name = "test_project"
#         cls.project_desc = "test_project_desc"
#         cls.task_id = 1
#         cls.created_by = "test_user@umbc.edu"
#         cls.created_on = datetime.datetime.now(datetime.timezone.utc).isoformat()
#         cls.modified_on = datetime.datetime.now(datetime.timezone.utc).isoformat()
#         cls.comment_id = 1
#         cls.is_active_true = True
#         cls.is_active_false = False
#         cls.is_superuser_true = True # future implementation
#         cls.is_superuser_false = False # future implementation
#         cls.factory = RequestFactory()
#
#     @patch("api.views.supabase_admin")
#     def test_comment_contains_all_required_fields(self, mock_supabase):
#         # DEBUG / FIX - payload keys/values
#         payload = {
#             "project_name": self.project_name,
#             "project_desc": self.project_desc,
#             "task_id": self.task_id,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_true
#         }
#         mock_supabase.table.return_value.select.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.get("/api/comment/")
#         response = comment(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "comment_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.comment_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_true
#         }
#
#         self.assertEqual(response.status_code, 200)
#         self.assertEqual(data, payload)
#         self.assertEqual(set(data.keys()), required_keys)
#         self.assertEqual(set(data.values()), required_values)
#         # self.assertIn("GET", response.headers["Allow"])
#
#     @patch("api.views.supabase_admin")
#     def test_comment_missing_required_fields(self, mock_supabase):
#         # DEBUG / FIX, payload keys and values
#         payload = {
#             "project_desc": self.project_desc,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_true
#         }
#         mock_supabase.table.return_value.select.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.get("/api/comment/", data=payload)
#         response = comment(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "comment_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.comment_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_true
#         }
#
#         self.assertEqual(response.status_code, 400)
#         self.assertEqual(data, payload)
#         self.assertNotEqual(set(data.keys()), required_keys)
#         self.assertNotEqual(set(data.values()), required_values)
#
#     @patch("api.views.supabase_admin")
#     def test_comment_method_valid(self, mock_supabase):
#         payload = {
#             "project_name": self.project_name,
#             "project_desc": self.project_desc,
#             "task_id": self.task_id,
#             "comment_id": self.comment_id,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_true
#         }
#         mock_supabase.table.return_value.insert.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.post("/api/comment/", data=json.dumps(payload), content_type="application/json",)
#         response = comment(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "comment_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.comment_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_true
#         }
#
#         self.assertEqual(response.status_code, 200)
#         self.assertEqual(data, payload)
#         self.assertEqual(set(data.keys()), required_keys)
#         self.assertEqual(set(data.values()), required_values)
#         # self.assertIn("POST", response.headers["Allow"])
#
#     @patch("api.views.supabase_admin")
#     def test_comment_method_invalid(self, mock_supabase):
#         payload = {
#             "project_name": self.project_name,
#             "project_desc": self.project_desc,
#             "task_id": self.task_id,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_true
#         }
#         mock_supabase.table.return_value.insert.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.put("/api/comment/", data=json.dumps(payload), content_type="application/json",)
#         response = comment(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "comment_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.comment_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_true
#         }
#
#         self.assertEqual(response.status_code, 405)
#         # self.assertNotIn("PUT", response.headers["Allow"])
#         self.assertEqual(data, payload)
#         self.assertNotEqual(set(data.keys()), required_keys)
#         self.assertNotEqual(set(data.values()), required_values)
#
# class TestDelete(TestCase):
#     @classmethod
#     def setUpTestData(cls):
#         cls.user = User.objects.create_user(username="tester@umbc.edu", password="123")
#         cls.project_name = "test_project"
#         cls.project_desc = "test_project_desc"
#         cls.task_id = 1
#         cls.created_by = "test_user@umbc.edu"
#         cls.created_on = datetime.datetime.now(datetime.timezone.utc).isoformat()
#         cls.modified_on = datetime.datetime.now(datetime.timezone.utc).isoformat()
#         cls.comment_id = 1
#         cls.is_active_true = True
#         cls.is_active_false = False
#         cls.is_superuser_true = True # future implementation
#         cls.is_superuser_false = False # future implementation
#         cls.factory = RequestFactory()
#
#     @patch("api.views.supabase_admin")
#     def test_delete_contains_all_required_fields(self, mock_supabase):
#         payload = {
#             "project_name": self.project_name,
#             "project_desc": self.project_desc,
#             "task_id": self.task_id,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_true
#         }
#         mock_supabase.table.return_value.select.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.get("/api/delete/")
#         response = delete(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "comment_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.comment_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_true
#         }
#
#         self.assertEqual(response.status_code, 200)
#         self.assertEqual(data, payload)
#         self.assertEqual(set(data.keys()), required_keys)
#         self.assertEqual(set(data.values()), required_values)
#         # self.assertIn("GET", response.headers["Allow"])
#
#     @patch("api.views.supabase_admin")
#     def test_delete_missing_required_fields(self, mock_supabase):
#         payload = {
#             "project_desc": self.project_desc,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on
#         }
#         mock_supabase.table.return_value.select.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.get("/api/delete/", data=payload)
#         response = delete(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "comment_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.comment_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_true
#         }
#
#         self.assertEqual(response.status_code, 400)
#         self.assertEqual(data, payload)
#         self.assertNotEqual(set(data.keys()), required_keys)
#         self.assertNotEqual(set(data.values()), required_values)
#
#     @patch("api.views.supabase_admin")
#     def test_delete_of_an_already_deleted_record(self, mock_supabase):
#         preexisting_db_record = {
#             "project_name": self.project_name,
#             "project_desc": self.project_desc,
#             "task_id": self.task_id,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_false
#         }
#
#         payload = {
#             "project_name": self.project_name,
#             "project_desc": self.project_desc,
#             "task_id": self.task_id,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_false
#         }
#         mock_supabase.table.return_value.select.return_value.execute.return_value.data = [preexisting_db_record]
#         mock_supabase.table.return_value.update.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.post(f"/api/delete/", data=json.dumps(preexisting_db_record), content_type="application/json")
#         dupe_request = self.factory.post(f"/api/delete/", data=json.dumps(payload), content_type="application/json")
#
#         response = delete(request)
#         dupe_response = delete(dupe_request)
#         data = json.loads(response.content)
#         dupe_data = json.loads(dupe_response.content)
#
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "comment_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.comment_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_true
#         }
#
#         self.assertEqual(dupe_data, data)
#         self.assertEqual(data, payload)
#         self.assertEqual(set(dupe_data.keys()), set(data.keys()))
#         self.assertEqual(set(dupe_data.values()), set(data.keys()))
#         # self.assertIn("POST", response.headers["Allow"])
#         self.assertEqual(dupe_response.status_code, 400)
#
#     @patch("api.views.supabase_admin")
#     def test_delete_method_valid(self, mock_supabase):
#         payload = {
#             "project_name": self.project_name,
#             "project_desc": self.project_desc,
#             "task_id": self.task_id,
#             "comment_id": self.comment_id,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_false
#         }
#         mock_supabase.table.return_value.insert.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.post("/api/delete/", data=json.dumps(payload), content_type="application/json",)
#         response = delete(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "comment_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.comment_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_false
#         }
#
#         self.assertEqual(response.status_code, 200)
#         self.assertEqual(data, payload)
#         self.assertEqual(set(data.keys()), required_keys)
#         self.assertEqual(set(data.values()), required_values)
#         # self.assertIn("POST", response.headers["Allow"])
#
#     @patch("api.views.supabase_admin")
#     def test_delete_method_invalid(self, mock_supabase):
#         payload = {
#             "project_name": self.project_name,
#             "project_desc": self.project_desc,
#             "task_id": self.task_id,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_false
#         }
#         mock_supabase.table.return_value.insert.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.put("/api/delete/", data=json.dumps(payload), content_type="application/json",)
#         response = delete(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "comment_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.comment_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_false
#         }
#
#         self.assertEqual(response.status_code, 405)
#         # self.assertNotIn("PUT", response.headers["Allow"])
#         self.assertEqual(data, payload)
#         self.assertEqual(set(data.keys()), required_keys)
#         self.assertEqual(set(data.values()), required_values)
#
# class TestEdit(TestCase):
#     @classmethod
#     def setUpTestData(cls):
#         cls.user = User.objects.create_user(username="tester@umbc.edu", password="123")
#         cls.project_name = "test_project"
#         cls.project_desc = "test_project_desc"
#         cls.task_id = 1
#         cls.created_by = "test_user@umbc.edu"
#         cls.created_on = datetime.datetime.now(datetime.timezone.utc).isoformat()
#         cls.modified_on = datetime.datetime.now(datetime.timezone.utc).isoformat()
#         cls.comment_id = 1
#         cls.is_active_true = True
#         cls.is_active_false = False
#         cls.is_superuser_true = True # future implementation
#         cls.is_superuser_false = False # future implementation
#         cls.factory = RequestFactory()
#
#     @patch("api.views.supabase_admin")
#     def test_edit_contains_all_required_fields(self, mock_supabase):
#         # DEBUG / FIX - payload keys/values
#         payload = {
#             "project_name": self.project_name,
#             "project_desc": self.project_desc,
#             "task_id": self.task_id,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_true
#         }
#         mock_supabase.table.return_value.select.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.get("/api/edit/")
#         response = edit(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "comment_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.comment_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_true
#         }
#
#         self.assertEqual(response.status_code, 200)
#         self.assertEqual(data, payload)
#         self.assertEqual(set(data.values()), required_values)
#         # self.assertIn("GET", response.headers["Allow"])
#
#     @patch("api.views.supabase_admin")
#     def test_edit_missing_required_fields(self, mock_supabase):
#         # DEBUG / FIX, payload keys and values
#         payload = {
#             "project_desc": self.project_desc,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "is_active": self.is_active_true
#         }
#         mock_supabase.table.return_value.select.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.get("/api/edit/", data=payload)
#         response = edit(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "comment_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.comment_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_true
#         }
#
#         self.assertEqual(response.status_code, 400)
#         self.assertEqual(data, payload)
#         self.assertNotEqual(set(data.values()), required_values)
#
#     @patch("api.views.supabase_admin")
#     def test_edit_method_valid(self, mock_supabase):
#         payload = {
#             "project_name": self.project_name,
#             "project_desc": self.project_desc,
#             "task_id": self.task_id,
#             "comment_id": self.comment_id,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_true
#         }
#         mock_supabase.table.return_value.insert.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.post("/api/edit/", data=json.dumps(payload), content_type="application/json",)
#         response = edit(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "comment_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.comment_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_true
#         }
#
#         self.assertEqual(response.status_code, 200)
#         self.assertEqual(data, payload)
#         self.assertEqual(set(data.values()), required_values)
#         # self.assertIn("POST", response.headers["Allow"])
#
#     @patch("api.views.supabase_admin")
#     def test_edit_method_invalid(self, mock_supabase):
#         payload = {
#             "project_name": self.project_name,
#             "project_desc": self.project_desc,
#             "task_id": self.task_id,
#             "created_by": self.created_by,
#             "created_on": self.created_on,
#             "modified_on": self.modified_on,
#             "is_active": self.is_active_true
#         }
#         mock_supabase.table.return_value.insert.return_value.execute.return_value.data = [payload]
#
#         request = self.factory.put("/api/edit/", data=json.dumps(payload), content_type="application/json",)
#         response = edit(request)
#         data = json.loads(response.content)
#         required_keys = {
#             "project_name",
#             "project_desc",
#             "task_id",
#             "comment_id",
#             "created_by",
#             "created_on",
#             "modified_on",
#             "is_active"
#         }
#         required_values = {
#             self.project_name,
#             self.project_desc,
#             self.task_id,
#             self.comment_id,
#             self.created_by,
#             self.created_on,
#             self.modified_on,
#             self.is_active_true
#         }
#
#         # self.assertEqual(response.status_code, 405)
#         self.assertNotIn("PUT", response.headers["Allow"])
#         self.assertEqual(data, payload)
#         self.assertNotEqual(set(data.values()), required_values)

class TestLogin(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(username="tester@umbc.edu", email="tester@umbc.edu", password="123")

    @patch("api.views.create_client")
    def test_login_invalid_method(self, mock_create_client):
        mock_create_client.return_value.auth.get_user.return_value = SimpleNamespace(id="uuid-dohRAY-123",
                                                                                     email=self.user.email)
        response = self.client.post(
            "/api/login/",
            HTTP_AUTHORIZATION="Bearer incomplete-token"
        )
        self.assertEqual(response.status_code, 404)
        # self.assertIn("POST", response.headers["Allow"])

    @patch("api.views.create_client")
    def test_login_invalid_token(self, mock_create_client):
        mock_create_client.return_value.auth.get_user.return_value = SimpleNamespace(
            user=SimpleNamespace(id="dohRAY-123", email="tester@umbc.edu"))

        response = self.client.post(
            "/api/login/",
            HTTP_AUTHORIZATION="Bearer bad-token"
        )
        self.assertEqual(response.status_code, 404)
        # self.assertIn("POST", response.headers["Allow"])


class TestProjects(TestCase):
    # These TESTS are flawed: debug / fix
    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(username="tester@umbc.edu", email="tester@umbc.edu", password="123")
        cls.project_name = "test_project"
        cls.project_desc = "test_project_desc"
        cls.project_id = 6
        cls.task_id = 1
        cls.created_by = "test_user@umbc.edu"
        cls.created_on = datetime.datetime.now(datetime.timezone.utc).isoformat()
        cls.modified_on = datetime.datetime.now(datetime.timezone.utc).isoformat()
        cls.comment_id = 1
        cls.is_active_true = True
        cls.is_active_false = False
        cls.is_superuser_true = True  # future implementation
        cls.is_superuser_false = False  # future implementation
        cls.factory = RequestFactory()

    @patch("api.views.supabase_admin")
    def test_projects_getall_invalid_token(self, mock_supabase):
        payload = {"projects": self.project_name}
        #
        # (
        #     mock_supabase
        #     .table.return_value
        #     .select.return_value
        #     .eq.return_value
        #     .eq.return_value
        #     .limit.return_value
        #     .execute.return_value
        #     .data
        # ) = payload

        mock_supabase.table.return_value.select.return_value.execute.return_value.data = [payload]

        required_keys = {
            "projects"
        }
        required_values = {
            self.project_name
        }

        if payload is not None:
            request = self.factory.get("/api/project/", content_type="application/json", )
            response = projects(request)
            data = json.loads(response.content)
            self.assertEqual(response.status_code, 401)
            # self.assertIn("GET", response.headers["Allow"])
            # response.headers["Allow"]
            self.assertNotEqual(data, payload)
            # self.assertEqual(set(data.values()), required_values)

        else:
            request = self.factory.get("/api/project/", content_type="application/json")
            response = projects(request)
            data = json.loads(response.content)
            self.assertEqual(response.status_code, 400)
            # self.assertIn("GET", response.headers["Allow"])
            self.assertNotEqual(data, payload)
            # self.assertNotEqual(set(data.values()), required_values)

    @patch("api.views.supabase")
    def test_projects_getall_none_found(self, mock_supabase):
        # (
        #     mock_supabase
        #     .table.return_value
        #     .select.return_value
        #     .eq.return_value
        #     .eq.return_value
        #     .limit.return_value
        #     .execute.return_value
        #     .data
        # )
        payload = {}

        mock_supabase.table.return_value.select.return_value.execute.return_value.data = []

        # response = self.client.get("/api/all_projects_in_system/?name=missing_item")
        response = self.client.get("/api/all_projects_in_system/", content_type="application/json")
        # print(response.status_code, repr(response.content))
        data = json.loads(response.content)
        self.assertNotEqual(data, payload)
        # self.assertNotEqual(data.status_code, {"error":"No data found"})
        # self.assertIn("GET", response.headers["Allow"])

# # Future Implementation
# class TestPassword(TestCase):
#     @classmethod
#     def setUpTestData(cls):
#         cls.user = User.objects.create_user(username="tester@umbc.edu", password="123")
#         cls.factory = RequestFactory()
#
#     def test_password_change(self):
#         self.user.set_password("")
#         self.user.save()
#
#     def test_password_complexity_validation(self):
#         pass

# # Future Implementation
# class TestJsonSchemaValidation(TestCase):
#     @classmethod
#     def setUpTestData(cls):
#         pass

# # Future Implementation
# class TestIsSuperUser(TestCase):
#     @classmethod
#     def setUpTestData(cls):
#         pass

# Future Implementation
# class TestCodeUpdatesForBreakage(TestCase):
#     @classmethod
#     def setUpTestData(cls):
#         pass