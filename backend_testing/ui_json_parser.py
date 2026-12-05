import sys
from pathlib import Path
import os
import django
from django.http import JsonResponse, HttpResponse, Http404, HttpResponseRedirect
import supabase
from supabase import create_client, Client
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from jsonschema import validate, ValidationError

############################
import json
from pathlib import Path
from django.conf import settings

# 1. Point to the folder where your .schema.json files live
# (Assuming your files are in an 'api/schemas/' directory)
SCHEMAS_DIR = Path(settings.BASE_DIR) / "api" / "schemas"

# 2. Helper function to load any schema safely
def load_schema(filename):
    schema_file_path = SCHEMAS_DIR / filename
    with open(schema_file_path, "r", encoding="utf-8") as f:
        return json.load(f)

# 3. Load your schemas into variables ready for validation
LOGIN_SCHEMA = load_schema("login.schema.json")
QUERY_SCHEMA = load_schema("query.schema.json")
ISSUE_SUM_SCHEMA = load_schema("issue_sum.schema.json")
CREATE_USER_SCHEMA = load_schema("create_user.schema.json")
EDIT_USER_SCHEMA = load_schema("edit_user.schema.json")
DELETE_USER_SCHEMA = load_schema("delete_user.schema.json")

def api_login(request):
    data = json.loads(request.body)

    try:
        validate(instance=data, schema=LOGIN_SCHEMA)
    except ValidationError as e:
        return JsonResponse({"LOGIN ERROR: Invalid Username/Password Information": e.message}, status=400)

    return JsonResponse({"success": True})

def api_create_user(request):
    data = json.loads(request.body)

    try:
        validate(instance=data, schema=CREATE_USER_SCHEMA)
    except ValidationError as e:
        return JsonResponse({"CREATION ERROR: Required field/information missing": e.message}, status=400)

    return JsonResponse({"success": True})

def api_edit_user(request):
    data = json.loads(request.body)

    try:
        validate(instance=data, schema=EDIT_USER_SCHEMA)
    except ValidationError as e:
        return JsonResponse({"EDITING ERROR: Required field/information missing": e.message}, status=400)

    return JsonResponse({"success": True})

def api_delete_user(request):
    data = json.loads(request.body)

    try:
        validate(instance=data, schema=DELETE_USER_SCHEMA)
    except ValidationError as e:
        return JsonResponse({"DELETION ERROR: Required field/information missing": e.message}, status=400)

    return JsonResponse({"success": True})

def api_issue_sum(request):
    data = json.loads(request.body)

    try:
        validate(instance=data, schema=ISSUE_SUM_SCHEMA)
    except ValidationError as e:
        return JsonResponse({"ISSUE SUMMARY ERROR: Required field/information missing": e.message}, status=400)

def api_query(request):
    data = json.loads(request.body)

    try:
        validate(instance=data, schema=QUERY_SCHEMA)
    except ValidationError as e:
        return JsonResponse({"QUERY ERROR: Invalid Query Syntax": e.message}, status=400)
############################

# # urls.py
# from django.urls import path
# from . import views
#
# urlpatterns = [
#     path('api/login', views.api_login, name='api_login'),
#     path('api/query', views.api_query, name='api_query'),
#     path('api/q', views.api_query, name='api_query_short'), # Shares the same query view/schema
# ]

def api_login(request):
    """Handles POST /api/login"""
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed"}, status=405)

    try:
        data = json.loads(request.body)
        # Validate against the Login Schema
        validate(instance=data, schema=LOGIN_SCHEMA)
    except (json.JSONDecodeError, ValidationError) as e:
        error_msg = e.message if isinstance(e, ValidationError) else "Invalid JSON"
        return JsonResponse({"error": error_msg}, status=400)

    # Process valid login...
    return JsonResponse({"success": True, "message": "User authenticated"})

@api_view(['POST'])
def submit_issue(request):
    data = request.data  # DRF automatically parses JSON body

    # Optional: Validate via your JSON Schema first
    try:
        validate(instance=data, schema=ISSUE_SUM_SCHEMA)
    except ValidationError as e:
        return Response({"error": f"Schema validation failed: {e.message}"}, status=status.HTTP_400_BAD_REQUEST)

    user_name = data.get("user_name")
    password = data.get("password")

    if not user_name or not password:
        return Response(
            {"error": "user_name and password are required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    # Save to database / Supabase...
    return Response({"message": "Successfully submitted!"}, status=status.HTTP_201_CREATED)


def update_issue(request, issue_id):
    data = json.loads(request.body)

    # 1. Validate against the loose Edit Schema
    try:
        validate(instance=data, schema=ISSUE_EDIT_SCHEMA)
    except ValidationError as e:
        return JsonResponse({"error": e.message}, status=400)

    # 2. Build a dictionary containing ONLY the fields the user sent
    update_data = {}
    if "schematic_title" in data:
        update_data["title"] = data["schematic_title"]
    if "filename" in data:
        update_data["filename"] = data["filename"]
    if "Properties" in data:
        # If Properties is passed, handle width/height updates
        if "width" in data["Properties"]:
            update_data["width"] = data["Properties"]["width"]
        if "height" in data["Properties"]:
            update_data["height"] = data["Properties"]["height"]

    # 3. Send only the modified fields to Supabase
    response = supabase.table("issues").update(update_data).eq("id", issue_id).execute()

    return JsonResponse({"success": True, "updated_fields": list(update_data.keys())})


from django.http import JsonResponse

def delete_user(request, user_id):
    # 1. Ensure the method is actually DELETE
    if request.method != "DELETE":
        return JsonResponse({"error": "Method not allowed"}, status=405)

    # 2. Perform the database deletion via Supabase using the URL parameter
    response = supabase.table("users").delete().eq("id", user_id).execute()

    return JsonResponse({"success": True, "message": "User deleted successfully"})


import pytest



# from flask import Flask, request, jsonify
#
# app = Flask(__name__)
#
# @app.route("/api/endpoint", methods=["POST"])
# def receive_json():
#     # Automatically parses the JSON payload sent from a frontend/client
#     data = request.get_json()
#     print("Simulated API received:", data)
#     return jsonify({"status": "success", "received": data})
#
# if __name__ == "__main__":
#     app.run(debug=True, port=5000)

class JsonClass:
    @staticmethod
    def parse_ui_input(payload, port=None):
        try:
            with open(payload, "rb") as ui_input:
                data = json.load(ui_input)
            if data:
                # return data
                # for key, value in data.items():
                #     print(key, ": ", value)
                #     print("===" * 20)

                user_name = data.get("user_name")
                password = data.get("password")
                file_name = data.get("file_name")
                contact_info = data.get("contact_info")

                SUPABASE_URL = "https://jwbdapeepllqdzrpdxha.supabase.co/"
                SUPABASE_PUBLISHABLE_KEY = "sb_publishable_EV7hSe1QwiO0A_KFydflXg_ehxloWyZ"
                # url : str = os.environ.get(SUPABASE_URL=SUPABASE_URL)
                # key : str = os.environ.get(SUPABASE_PUBLISHABLE_KEY=SUPABASE_KEY)

                supabase_client = create_client(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
                # verify_user = supabase.table("users").select("userName").ilike("userName", f'%{user_name}%')
                # verify_password = supabase.table("users").select("userName") and supabase.ilike("userName", f'%{user_name}%')

                if not user_name or not password:
                    # If using a web framework like FastAPI:
                    return JsonResponse({"Error": "Username and/or password are required"}, status=400)
                    # raise HTTPException(status_code=400, detail="User name and/or password are required.")
                else:
                    response = (
                        supabase_client.table(
                            "fileName"
                        ).select("*").ilike(
                            "file_name", f"%{fileName}%"
                        )
                        .execute()
                    )
                    data = response.data

                # supabase_client = create_client(url, key)
            else:
                return "NOPE, failed"
        except Exception as e:
            print(f"ERROR - failed to parse json: {e}")


def delete_user(request, identify_user):
    data = json.loads(request.body)

    # 1. Validate against DELETE_USER_SCHEMA
    validate(instance=data, schema=DELETE_USER_SCHEMA)

    # 2. Build the Supabase query dynamically based on what was provided
    query = supabase.table("users").delete()

    if "username" in data:
        query = query.eq("username", data["username"])
    elif "email" in data:
        query = query.eq("email", data["email"])

    # 3. Execute the deletion
    response = query.execute()

    return JsonResponse({"success": True, "deleted_count": len(response.data)})


def test_delete_user_invalid_id_format(client):
    # Negative test: Sending an invalid ID format in the URL
    response = client.delete("/api/users/not-a-valid-uuid/")

    # Assert that the API safely rejects it with a client error
    assert response.status_code in [400, 404]


def test_delete_non_existent_user(client):
    # Negative test: Valid UUID format, but user doesn't exist in Supabase
    fake_uuid = "00000000-0000-0000-0000-000000000000"
    response = client.delete(f"/api/users/{fake_uuid}/")

    assert response.status_code == 404
