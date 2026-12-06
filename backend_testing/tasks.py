import datetime
import json
import logging
from django.http import JsonResponse
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_POST, require_GET
from django.shortcuts import render  # might not be needed
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from supabase import ClientOptions, create_client
from supabase_auth.errors import AuthApiError

from .auth import require_supabase_user
from .supabase_client import supabase, supabase_admin

FRONTEND_LOGIN_URL = "http://localhost:8081/login"
FILE_SIZE_LIMIT = 10 * 1024 * 1024

logger = logging.getLogger(__name__)

"""
this is the method called to 
1.) get a list of tasks belonging to a signed in user
2.) create a new comment for a signed in user
"""

@csrf_exempt
@require_http_methods(["GET", "POST"])
# @login_required
@require_supabase_user
def tasks(request):
    user_id = request.supabase_user.id

    # print(f"POST Task | raw request: {request}")

    if request.method == "GET":
        try:
            result = (
                supabase_admin.table("tasks")
                .select("*")
                .eq("created_by", user_id)
                .execute()
            )
            return JsonResponse({"tasks": result.data})
        except Exception:
            logger.exception(f"Could not load tasks for {user_id}.")
            return JsonResponse(
                {"error": f"Could not load tasks for {user_id}."},
                status=500,
            )

    try:
        data = json.loads(request.body)
        # print(f"POST Task | data received: {data}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Invalid JSON."}, status=400)

    if not isinstance(data, dict):
        return JsonResponse({"error": "Expected a JSON object."}, status=400)

    name = data.get("project_name", "").strip()
    description = data.get("project_desc", "").strip()
    if not isinstance(name, str):
        return JsonResponse(
            {"error": "Project name is required."},
            status=400,
        )
    if not isinstance(description, str):
        return JsonResponse({"error": "Project description must be text."}, status=400)

    try:
        if request.method == "POST":
            task_id = get_task_id(name, description, user_id)

        result = supabase_admin.table("tasks").insert({
            "project_name": name,
            "project_desc": description,
            "task_id": task_id,
            "created_by": user_id,
            "created_on": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "modified_on": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "modified_by": user_id,
            "is_active": True
        }).execute()
        # print(f"POST Task | response from database: {result}")

    except Exception:
        logger.exception(f"Could not create task for {user_id}.")
        return JsonResponse(
            {"error": f"Could not create task for {user_id}."},
            status=500,
        )
    return JsonResponse({"cs": result.data[0]}, status=201)


def get_task_id(data, user_id):

    name = data.name.id
    desc = data.description.id
    try:
        result = (
            supabase_admin.table("tasks")
            .select("*")
            .or_(f"name.eq{name}, desc.eq.{desc}")
            .eq("created_on", desc=True)
            .limit(1)
            .execute()
        )

        if result.data:
            task_id_counter = result.data[0].get("tasks", 0)
        else:
            task_id_counter = 0
        incremented_counter = task_id_counter + 1

        return JsonResponse({"task_id": incremented_counter})
    except Exception:
        logger.exception(f"Could not load tasks for {user_id}.")
        return JsonResponse({"error": f"Could not load tasks for {user_id}."}, status=500)