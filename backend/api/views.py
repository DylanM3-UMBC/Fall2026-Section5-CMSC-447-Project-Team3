import datetime
import json
import logging
import os
from uuid import uuid4

from django.http import JsonResponse
from django.shortcuts import render  # might not be needed
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from supabase import ClientOptions, create_client
from supabase_auth.errors import AuthApiError
from storage3.exceptions import StorageApiError

from io import BytesIO
from pypdf import PdfReader
from pypdf.errors import PdfReadError


from .auth import require_supabase_user
from .supabase_client import supabase, supabase_admin

FRONTEND_LOGIN_URL = "http://localhost:8081/login"
FRONTEND_RESET_URL = os.environ.get(
    "FRONTEND_RESET_URL", "http://localhost:8081/reset_password"
)

FILE_SIZE_LIMIT = 10 * 1024 * 1024
PROFILE_IMAGE_SIZE_LIMIT = 5 * 1024 * 1024
PROFILE_IMAGE_BUCKET = "user-profile-images"

logger = logging.getLogger(__name__)


class ProfileImageTooLarge(ValueError):
    pass


def profile_image_upload_error(error):
    if isinstance(error, StorageApiError):
        if str(error.status) == "413" or error.code == "EntityTooLarge":
            return "This photo exceeds the storage bucket's size limit. Choose a smaller photo.", 413
        if error.code == "InvalidMimeType":
            return "This photo type is not allowed by the storage bucket. Choose a JPEG or PNG photo.", 400
    return "Could not save your profile photo. Please try again later.", 500


def read_profile_image(image):
    if image is None:
        raise ValueError("Choose an image.")
    if image.size > PROFILE_IMAGE_SIZE_LIMIT:
        raise ProfileImageTooLarge("Profile photo must be 5 MB or smaller. Choose a smaller photo.")
    contents = image.read()
    if contents.startswith(b"\xff\xd8\xff"):
        return contents, "image/jpeg", "jpg"
    if contents.startswith(b"\x89PNG\r\n\x1a\n"):
        return contents, "image/png", "png"
    raise ValueError("Profile photo must be a JPEG or PNG. Choose a different photo.")


def save_profile_image(user_id, contents, content_type, extension):
    path = f"{user_id}/{uuid4()}.{extension}"
    bucket = supabase_admin.storage.from_(PROFILE_IMAGE_BUCKET)
    bucket.upload(path=path, file=contents, file_options={"content-type": content_type})
    try:
        image_url = bucket.get_public_url(path)
        result = (
            supabase_admin.table("profile")
            .update({"profile_img": image_url})
            .eq("user_record", user_id)
            .execute()
        )
        if not result.data:
            raise ValueError("No profile record exists for this user.")
        return image_url
    except Exception:
        try:
            bucket.remove([path])
        except Exception:
            logger.exception("Could not remove unused profile image")
        raise


def accessible_project(project_id, user_id):
    """Return an active project when the user owns it or has an active share."""
    result = (
        supabase_admin.table("project")
        .select("project_id,created_by")
        .eq("project_id", project_id)
        .eq("is_active", True)
        .limit(1)
        .execute()
    )
    if not result.data:
        return None
    project = result.data[0]
    if project["created_by"] == user_id:
        return project

    profile = (
        supabase_admin.table("profile")
        .select("id")
        .eq("user_record", user_id)
        .limit(1)
        .execute()
    )
    if not profile.data:
        return None
    share = (
        supabase_admin.table("shared_project")
        .select("shared_project_id")
        .eq("project_id", project_id)
        .eq("shared_user_profile_id", profile.data[0]["id"])
        .eq("is_active", True)
        .limit(1)
        .execute()
    )
    return project if share.data else None


"""
this is the method called to sign up a new user
"""
@csrf_exempt
@require_http_methods(["POST"])
def signup(request):
    if request.content_type == "multipart/form-data":
        data = request.POST
    else:
        try:
            data = json.loads(request.body)
        except (json.JSONDecodeError, UnicodeDecodeError):
            return JsonResponse({"error": "Request body must be valid JSON"}, status=400)
    if not isinstance(data, dict) and not hasattr(data, "get"):
        return JsonResponse({"error": "Expected signup fields."}, status=400)
    
    first_name = data.get("firstName", "").strip()
    last_name = data.get("lastName", "").strip()
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    #this is where you check pw/username constraints 
    if not first_name or not email or not password:
        return JsonResponse({
            "error": "Name, email, and password are required"
        }, status=400)

    if len(password) < 8:
        return JsonResponse({
            "error": "Password must be at least 8 characters"
        }, status=400)

    image_data = None
    if request.FILES.get("image"):
        try:
            image_data = read_profile_image(request.FILES["image"])
        except ValueError as error:
            status = 413 if isinstance(error, ProfileImageTooLarge) else 400
            return JsonResponse({"error": str(error)}, status=status)

    try:
        response = supabase.auth.sign_up({
            "email": email,
            "password": password,
            "options": {
                "email_redirect_to": FRONTEND_LOGIN_URL,
                "data": {
                    "first_name": first_name,
                    "last_name": last_name,
                }
            }
        })

        session = response.session
        image_error = None
        if image_data:
            try:
                if response.user is None:
                    raise ValueError("Signup did not return a user record.")
                save_profile_image(response.user.id, *image_data)
            except Exception as error:
                logger.exception("Account created, but profile image could not be saved")
                image_error, _ = profile_image_upload_error(error)

        return JsonResponse({
            "message": (
                "Signup processed. Check your email for confirmation."
                if session is None
                else "Signup processed. You can now sign in."
            ),
            "image_error": image_error,
            "requires_email_confirmation": session is None,
        }, status=201)

    except Exception as error:
        print(f"Signup error: {error}")

        return JsonResponse({
            "error": f"Unable to create account: {error}"
        }, status=400)


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_supabase_user
def profile_image(request):
    user_id = request.supabase_user.id
    if request.method == "GET":
        try:
            result = (
                supabase_admin.table("profile")
                .select("profile_img")
                .eq("user_record", user_id)
                .limit(1)
                .execute()
            )
            return JsonResponse({
                "profile_img": result.data[0].get("profile_img") if result.data else None
            })
        except Exception:
            logger.exception("Could not load profile image")
            return JsonResponse({"error": "Could not load profile image."}, status=500)

    try:
        image_data = read_profile_image(request.FILES.get("image"))
    except ValueError as error:
        status = 413 if isinstance(error, ProfileImageTooLarge) else 400
        return JsonResponse({"error": str(error)}, status=status)
    try:
        image_url = save_profile_image(user_id, *image_data)
        return JsonResponse({"profile_img": image_url})
    except Exception as error:
        logger.exception("Could not save profile image")
        message, status = profile_image_upload_error(error)
        return JsonResponse({"error": message}, status=status)



"""
method called to log a user in 
"""
@csrf_exempt
@require_http_methods(["POST"])
def login(request):
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Invalid JSON."}, status=400)

    if not isinstance(data, dict):
        return JsonResponse({"error": "Expected a JSON object."}, status=400)

    email = data.get("email")
    password = data.get("password")

    if (
        not isinstance(email, str)
        or not email.strip()
        or not isinstance(password, str)
        or not password
    ):
        return JsonResponse(
            {"error": "Email and password are required."},
            status=400,
        )

    try:
        client = create_client(
            os.environ["SUPABASE_URL"],
            os.environ["SUPABASE_PUBLISHABLE_KEY"],
            options=ClientOptions(
                persist_session=False,
                auto_refresh_token=False,
            ),
        )

        result = client.auth.sign_in_with_password({
            "email": email.strip().lower(),
            "password": password,
        })

        if result.session is None:
            return JsonResponse(
                {"error": "Unable to establish a session."},
                status=401,
            )

        response = JsonResponse({
            "session": {
                "access_token": result.session.access_token,
                "refresh_token": result.session.refresh_token,
            },
        })
        response["Cache-Control"] = "no-store"
        return response

    except AuthApiError as error:
        if getattr(error, "code", None) == "email_not_confirmed":
            return JsonResponse(
                {"error": "Confirm your email before signing in."},
                status=403,
            )

        return JsonResponse(
            {"error": "Unable to sign in. Check your credentials and try again."},
            status=401,
        )

    except Exception:
        return JsonResponse(
            {"error": "Sign-in is temporarily unavailable."},
            status=503,
        )


@csrf_exempt
@require_http_methods(["POST"])
def forgot_password(request):
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Invalid JSON."}, status=400)

    email = data.get("email") if isinstance(data, dict) else None
    if not isinstance(email, str) or not email.strip():
        return JsonResponse({"error": "Email is required."}, status=400)
    platform = data.get("platform", "web")
    if platform not in ("web", "native"):
        return JsonResponse({"error": "Invalid platform."}, status=400)

    try:
        supabase.auth.reset_password_for_email(
            email.strip().lower(),
            {"redirect_to": FRONTEND_RESET_URL},
        )
    except AuthApiError:
        logger.exception("Could not request password reset")
        return JsonResponse({"error": "Could not send a reset link. Try again later."}, status=503)
    except Exception:
        logger.exception("Password reset service unavailable")
        return JsonResponse({"error": "Password reset is temporarily unavailable."}, status=503)

    response = JsonResponse({
        "message": "If an account exists for this email, a reset link is on its way."
    })
    response["Cache-Control"] = "no-store"
    return response
    


#Example 1
# get a list of projects (i.e. select all rows in a table)
# test: curl http://127.0.0.1:5000/projects
@require_http_methods(["GET"])
# @require_supabase_user
def all_projects_in_system(request):
    try:
        response = (
            supabase
            .table("project")
            .select("*")
            .execute()
        )

        return JsonResponse({
            "projects": response.data
        })

    except Exception as error:
        print(f"Project query error: {error}")

        return JsonResponse({
            "error": "Unable to load projects"
        }, status=500)


#Example 2
#filter for a specific row. in this case, we're filtering by the project name, and a field called is_active, which just determines if this is an active project or not
#both are columns (fields) I created in the supabase table named "project"
# test: curl "http://localhost:5000/projects/search?name=tets%20project%204"
@require_http_methods(["GET"])
@require_supabase_user
def active_project_by_name(request):
    project_name = request.GET.get("name", "").strip()

    if not project_name:
        return JsonResponse({
            "error": "The name query parameter is required"
        }, status=400)

    try:
        response = (
            supabase
            .table("project")
            .select("*")
            .eq("project_name", project_name)
            .eq("is_active", True) #see, you can stack filters to query, instead of writing SQL scripts or ORM queries
            .limit(1) #you can indicate a limit to return only 1 result, or specify another number
            .execute()
        )

        return JsonResponse({
            "projects": response.data
        })

    except Exception as error:
        print(f"Project query error: {error}")

        return JsonResponse({
            "error": "Unable to search projects"
        }, status=500)


"""
this is the method called to 
1.) get a list of projects belonging to a signed in user
2.) create a new project for a signed in user
"""
@csrf_exempt
@require_http_methods(["GET", "POST", "DELETE"])
@require_supabase_user
def projects(request):
    user_id = request.supabase_user.id
    # print(f"POST Project | raw request: {request}")

    if request.method == "GET":
        week_start = week_end = None
        if request.GET.get("week_start") or request.GET.get("week_end"):
            try:
                week_start = datetime.datetime.fromisoformat(request.GET["week_start"])
                week_end = datetime.datetime.fromisoformat(request.GET["week_end"])
                if (
                    week_start.tzinfo is None
                    or week_end.tzinfo is None
                    or not week_start < week_end
                    or week_end - week_start > datetime.timedelta(days=8)
                ):
                    raise ValueError
            except (KeyError, ValueError):
                return JsonResponse({"error": "Invalid week range."}, status=400)
        try:
            result = (
                supabase_admin.table("project")
                .select("*")
                .eq("created_by", user_id)
                .eq("is_active", True)
                .execute()
            )
            projects = [{**project, "is_owner": True} for project in (result.data or [])]
            owned_ids = {project["project_id"] for project in projects}
            profile = (
                supabase_admin.table("profile")
                .select("id")
                .eq("user_record", user_id)
                .limit(1)
                .execute()
            )
            if profile.data:
                shares = (
                    supabase_admin.table("shared_project")
                    .select("project_id")
                    .eq("shared_user_profile_id", profile.data[0]["id"])
                    .eq("is_active", True)
                    .execute()
                ).data or []
                shared_ids = list({share["project_id"] for share in shares} - owned_ids)
                if shared_ids:
                    shared_projects = (
                        supabase_admin.table("project")
                        .select("*")
                        .in_("project_id", shared_ids)
                        .eq("is_active", True)
                        .execute()
                    ).data or []
                    projects.extend({**project, "is_owner": False} for project in shared_projects)
            project_ids = [project["project_id"] for project in projects]
            sheet_counts = {project_id: 0 for project_id in project_ids}
            task_counts = {project_id: 0 for project_id in project_ids}
            weekly_task_created_on = []

            if project_ids:
                floors = (
                    supabase_admin.table("floor")
                    .select("floor_id,project_id")
                    .in_("project_id", project_ids)
                    .eq("is_active", True)
                    .execute()
                ).data or []
                floor_projects = {}
                for floor in floors:
                    project_id = floor["project_id"]
                    sheet_counts[project_id] += 1
                    floor_projects[floor["floor_id"]] = project_id

                if floor_projects:
                    tasks = (
                        supabase_admin.table("task")
                        .select("floor_id,created_on")
                        .in_("floor_id", list(floor_projects))
                        .eq("is_active", True)
                        .execute()
                    ).data or []
                    for task in tasks:
                        task_counts[floor_projects[task["floor_id"]]] += 1
                        created_on = task.get("created_on")
                        if week_start and created_on and floor_projects[task["floor_id"]] in owned_ids:
                            created_at = datetime.datetime.fromisoformat(created_on.replace("Z", "+00:00"))
                            if week_start <= created_at < week_end:
                                weekly_task_created_on.append(created_on)

            payload = {"projects": [
                {
                    **project,
                    "sheet_count": sheet_counts[project["project_id"]],
                    "task_count": task_counts[project["project_id"]],
                }
                for project in projects
            ]}
            if week_start:
                payload["weekly_task_created_on"] = weekly_task_created_on
            return JsonResponse(payload)
        except Exception:
            logger.exception("Could not load projects")
            return JsonResponse(
                {"error": "Could not load projects."},
                status=500,
            )

    # get data
    try:
        data = json.loads(request.body)
        # print(f"POST Project | data received: {data}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Invalid JSON."}, status=400)

    if not isinstance(data, dict):
        return JsonResponse({"error": "Expected a JSON object."}, status=400)

    if request.method == "DELETE":
        try: 
            project_id = data.get("project_id")
            result = (
                supabase_admin.table("project")
                    .update({
                        "modified_on": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                        "modified_by": user_id,
                        "is_active": False
                    })
                    .eq("project_id", project_id)
                    .eq("created_by", user_id)
                    .execute()
            )
            return JsonResponse({"project": result.data[0]})
        except Exception:
                    logger.exception("Could not delete project")
                    return JsonResponse(
                        {"error": f"Could not delete project. "},
                        status=500,
                    )

    name = data.get("project_name")
    description = data.get("project_desc", "")
    if not isinstance(name, str) or not name.strip():
        return JsonResponse(
            {"error": "Project name is required."},
            status=400,
        )
    if not isinstance(description, str):
        return JsonResponse({"error": "Project description must be text."}, status=400)

    try:
        result = supabase_admin.table("project").insert({
            "project_name": name.strip(),
            "project_desc": description.strip(),
            "created_by": user_id,
            "modified_on": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "modified_by": user_id,
            "is_active": True
        }).execute()
        # print(f"POST Project | response from database: {result}")

    except Exception:
        logger.exception("Could not create project")
        return JsonResponse(
            {"error": "Could not create project."},
            status=500,
        )
    return JsonResponse({"project": result.data[0]}, status=201)


@require_http_methods(["GET"])
@require_supabase_user
def search_profiles(request):
    name = request.GET.get("name", "").strip()
    if len(name) < 2:
        return JsonResponse({"error": "Enter at least two characters."}, status=400)

    try:
        matches = {}
        for column in ("first_name", "last_name"):
            rows = (
                supabase_admin.table("profile")
                .select("id,first_name,last_name,user_record")
                .ilike(column, f"%{name}%")
                .limit(10)
                .execute()
            ).data or []
            for row in rows:
                if row.get("user_record") and row["user_record"] != request.supabase_user.id:
                    matches[row["id"]] = {
                        "id": row["id"],
                        "first_name": row["first_name"],
                        "last_name": row["last_name"],
                    }
        return JsonResponse({"profiles": list(matches.values())[:10]})
    except Exception:
        logger.exception("Could not search profiles")
        return JsonResponse({"error": "Could not search profiles."}, status=500)


@csrf_exempt
@require_http_methods(["POST"])
@require_supabase_user
def project_shares(request, project_id):
    user_id = request.supabase_user.id
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Invalid JSON."}, status=400)
    profile_id = data.get("profile_id") if isinstance(data, dict) else None
    if type(profile_id) is not int or profile_id <= 0:
        return JsonResponse({"error": "Choose a user to share with."}, status=400)

    try:
        project = (
            supabase_admin.table("project")
            .select("project_id")
            .eq("project_id", project_id)
            .eq("created_by", user_id)
            .eq("is_active", True)
            .limit(1)
            .execute()
        )
        if not project.data:
            return JsonResponse({"error": "Project not found."}, status=404)

        profile = (
            supabase_admin.table("profile")
            .select("id,user_record")
            .eq("id", profile_id)
            .limit(1)
            .execute()
        )
        if not profile.data or not profile.data[0].get("user_record"):
            return JsonResponse({"error": "User not found."}, status=404)
        if profile.data[0]["user_record"] == user_id:
            return JsonResponse({"error": "You already own this project."}, status=400)

        existing = (
            supabase_admin.table("shared_project")
            .select("shared_project_id,is_active")
            .eq("project_id", project_id)
            .eq("shared_user_profile_id", profile_id)
            .limit(1)
            .execute()
        )
        if existing.data:
            share = existing.data[0]
            if share["is_active"]:
                return JsonResponse({"message": "Project is already shared with this user."})
            result = (
                supabase_admin.table("shared_project")
                .update({
                    "is_active": True,
                    "modified_by": user_id,
                    "modified_on": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                })
                .eq("shared_project_id", share["shared_project_id"])
                .execute()
            )
        else:
            result = supabase_admin.table("shared_project").insert({
                "project_id": project_id,
                "shared_user_profile_id": profile_id,
                "created_by": user_id,
                "modified_by": user_id,
                "is_active": True,
            }).execute()
        return JsonResponse({"share": result.data[0]}, status=201)
    except Exception:
        logger.exception("Could not share project")
        return JsonResponse({"error": "Could not share project."}, status=500)


# function to create and send back floor PDFs
@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_supabase_user
def project_floors(request, project_id):
    user_id = request.supabase_user.id

    try:
        if not accessible_project(project_id, user_id):
            return JsonResponse({"error": "Project not found."}, status=404)
    except Exception:
        logger.exception("Could not check project access")
        return JsonResponse({"error": "Could not load project."}, status=500)

    if request.method == "GET":
        try:
            floors = (
                supabase_admin.table("floor")
                .select("*")
                .eq("project_id", project_id)
                .eq("is_active", True)
                .order("floor_id")
                .execute()
            )
            return JsonResponse({"floors": floors.data})
        except Exception:
            logger.exception("Could not load floors")
            return JsonResponse({"error": "Could not load floors."}, status=500)

    pdf = request.FILES.get("pdf")
    if pdf is None or not pdf.name.lower().endswith(".pdf"):
        return JsonResponse({"error": "Choose a PDF file."}, status=400)
    if pdf.size > FILE_SIZE_LIMIT:
        return JsonResponse({"error": "PDF must be 10 MB or smaller."}, status=400)

    contents = pdf.read()
    if not contents.startswith(b"%PDF-"):
        return JsonResponse({"error": "Invalid PDF file."}, status=400)

    try:
        reader = PdfReader(BytesIO(contents))
        if reader.is_encrypted:
            return JsonResponse({"error": "Password-protected PDFs are not supported."}, status=400)
        page_count = len(reader.pages)
        if page_count == 0:
            return JsonResponse({"error": "PDF has no pages."}, status=400)
    except (PdfReadError, ValueError):
        return JsonResponse({"error": "Could not read PDF."}, status=400)

    path = f"{user_id}/{project_id}/{uuid4()}.pdf"
    bucket = supabase_admin.storage.from_(os.environ["SUPABASE_PDF_BUCKET"])
    uploaded = False

    try:
        bucket.upload(
            path=path,
            file=contents,
            file_options={"content-type": "application/pdf"},
        )
        uploaded = True
        pdf_url = bucket.get_public_url(path)

        rows = [
            {
                "project_id": project_id,
                "floor_plan_pdf": pdf_url,
                "page_number": page_number,
                "pdf_name": pdf.name,
                "modified_on": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                "modified_by": user_id,
                "created_by": user_id,
                "is_active": True
            }
            for page_number in range(1, page_count + 1)
        ]
        result = supabase_admin.table("floor").insert(rows).execute()
        return JsonResponse({"floors": result.data}, status=201)

    except Exception:
        logger.exception("Could not save floors")
        if uploaded:
            try:
                bucket.remove([path])
            except Exception:
                logger.exception("Could not remove unused PDF")
        return JsonResponse({"error": "Could not save floors."}, status=500)

# delete, and perhaps update (in the future) sheets/project floors
@csrf_exempt
@require_http_methods(["DELETE"])
@require_supabase_user
def project_floor(request, project_id, floor_id):
    user_id = request.supabase_user.id
    try:
        if not accessible_project(project_id, user_id):
            return JsonResponse({"error": "Project not found."}, status=404)

        floor = (
            supabase_admin.table("floor")
            .update({
                "is_active": False,
                "modified_on": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                "modified_by": user_id,
            })
            .eq("floor_id", floor_id)
            .eq("project_id", project_id)
            .eq("is_active", True)
            .execute()
        )
        if not floor.data:
            return JsonResponse({"error": "Floor not found."}, status=404)
        return JsonResponse({"floor": floor.data[0]})
    except Exception:
        logger.exception("Could not delete floor")
        return JsonResponse({"error": "Could not delete floor."}, status=500)


@csrf_exempt
@require_http_methods(["GET", "PUT"])
@require_supabase_user
def floor_tasks(request, project_id, floor_id):
    user_id = request.supabase_user.id
    try:
        if not accessible_project(project_id, user_id):
            return JsonResponse({"error": "Project not found."}, status=404)
        floor = (
            supabase_admin.table("floor")
            .select("floor_id")
            .eq("floor_id", floor_id)
            .eq("project_id", project_id)
            .eq("is_active", True)
            .limit(1)
            .execute()
        )
        if not floor.data:
            return JsonResponse({"error": "Floor not found."}, status=404)

        existing = (
            supabase_admin.table("task")
            .select("task_id,task_name,task_type,pin_data")
            .eq("floor_id", floor_id)
            .eq("is_active", True)
            .execute()
        ).data or []

        if request.method == "GET":
            return JsonResponse({"tasks": [
                {
                    **(row.get("pin_data") or {}),
                    "id": str(row["task_id"]),
                    "title": row["task_name"],
                    "type": row["task_type"],
                }
                for row in existing
            ]})

        try:
            payload = json.loads(request.body)
        except (json.JSONDecodeError, UnicodeDecodeError):
            return JsonResponse({"error": "Invalid JSON."}, status=400)
        pins = payload.get("tasks") if isinstance(payload, dict) else None
        if not isinstance(pins, list) or any(
            not isinstance(pin, dict)
            or not isinstance(pin.get("title"), str)
            or not isinstance(pin.get("type"), str)
            or not isinstance(pin.get("number"), int)
            or not isinstance(pin.get("x"), (int, float))
            or not isinstance(pin.get("y"), (int, float))
            for pin in pins
        ):
            return JsonResponse({"error": "Invalid tasks."}, status=400)

        now = datetime.datetime.now(datetime.timezone.utc).isoformat()
        existing_ids = {row["task_id"] for row in existing}
        kept_ids = set()
        saved = []
        for pin in pins:
            pin_id = pin.get("id")
            task_id = int(pin_id) if isinstance(pin_id, str) and pin_id.isdigit() else None
            fields = {
                "task_name": pin["title"],
                "task_type": pin["type"],
                "pin_data": {
                    key: value for key, value in pin.items()
                    if key not in ("id", "title", "type")
                },
                "modified_on": now,
                "modified_by": user_id,
                "is_active": True,
            }
            if task_id in existing_ids and task_id not in kept_ids:
                row = (
                    supabase_admin.table("task")
                    .update(fields)
                    .eq("task_id", task_id)
                    .eq("floor_id", floor_id)
                    .execute()
                ).data[0]
            else:
                row = (
                    supabase_admin.table("task")
                    .insert({**fields, "floor_id": floor_id, "created_by": user_id})
                    .execute()
                ).data[0]
            kept_ids.add(row["task_id"])
            saved.append({**pin, "id": str(row["task_id"])})

        for task_id in existing_ids - kept_ids:
            (
                supabase_admin.table("task")
                .update({"is_active": False, "modified_on": now, "modified_by": user_id})
                .eq("task_id", task_id)
                .eq("floor_id", floor_id)
                .execute()
            )
        return JsonResponse({"tasks": saved})
    except Exception:
        logger.exception("Could not load or save floor tasks")
        return JsonResponse({"error": "Could not load or save floor tasks."}, status=500)
