from django.contrib.auth.models import User
import json
from django.contrib.auth import get_user_model
from django.http import HttpResponseForbidden, JsonResponse
from django.utils.decorators import method_decorator
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_POST

User = get_user_model()

# DEBUG - method_decorator vs CBV approach

# @method_decorator(login_required, name="dispatch")
# @method_decorator(require_POST, name="dispatch")

@login_required
@require_POST
def create_user_request(request):
    # if not request.user.is_authenticated:
    #     # return HttpResponseForbidden("Authentication Failed")
    #     return JsonResponse({"Error": "Unauthorized request, user wasn't logged in"}, status=400)
    # elif not request.user.has_perm("myapp.create_user"):
    if not request.user.has_perm("myapp.create_user"): # DEBUG FIX
        # return HttpResponseForbidden("User doesn't have permission to create a user")
        return JsonResponse({"Error": "User doesn't have the authority to create a user."}, status=404)
    try:
        if request.content_type == "application/json":
            data = json.loads(request.body) if request.body else {}
        else:
            data = request.POST

        username = data.get("email", "").strip()
        # default password
        password = username[:3] + "123" + username[-3:] + "!@#"
        first_name = data.get("first_name", "").strip()
        last_name = data.get("last_name", "").strip()
        email = data.get("email", "").strip()
        role = data.get("role", "").strip()
        is_active = data.get("is_active", True)
        is_superuser = data.get("is_superuser", "").strip().lower() in ("yes", "1", "true")

        if not username or not email:
            return JsonResponse({"Error": "Username and email entry are required."}, status=400)
            return redirect("home")

        user_perms = request.user.get("username").get_group_permissions(username) # DEBUG FIX - use permission_mgr or?
        if not user_perms in []:
            return JsonResponse({"Error": "Username doesn't have the proper authorities."}, status=404)
        if request.user.is_superuser and data.get("is_superuser") == True:
            is_superuser = True
        if user_perms in ["myapp.create_user"]:  # ~~~~~~~~~~~~~~~~~~ DEBUG FIX
            user_created = User.objects.create_user(username=username,
                                                    email=email,
                                                    password=password,
                                                    first_name=first_name,
                                                    last_name=last_name,
                                                    role=role,
                                                    is_active=is_active,
                                                    is_superuser=is_superuser
                                                    )

            return JsonResponse({"created id": user_created.pk, "created username": user_created.username, },
                                status=201)
            user_created.save()
        else:
            return JsonResponse({"Error": "Attempt to create user failed"}, status=400)

    except json.JSONDecodeError:
        return JsonResponse({"Error": "Invalid JSON payload."}, status=400)
