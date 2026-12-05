from django.contrib import messages
from django.shortcuts import render, redirect
from django.contrib.auth.models import User
from django.http import JsonResponse, HttpResponseForbidden
import json
from json import JSONDecodeError
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_POST

# DEBUG Need to implement JsonResponse on output and errors.
@login_required
@require_POST
def delete_user_request(request):

    # if not request.user.is_authenticated(request):
    #     return HttpResponseForbidden("Authentication Failed")
    # elif not request.user.has_perm("myapp.delete_user"):
    if not request.user.has_perm("myapp.delete_user"):
        return JsonResponse({"Error": "User doesn't have permission to delete a user."}, status=403)

    try:
        if request.content_type == "application/json":
            data = json.loads(request.body) if request.body else {}
        else:
            data = request.POST
        username: str | None = None
        email: str | None = None
        # Unnecessary logic as email is the username, but later on after additional functionality/software maturity
        # it will be useful
        if (data.get("username", "").strip() is not None) or (data.get("email", "").strip() is not None):
            if data.get("username", "").strip() is not None:
                username = data.get("username", "").strip()
            else:
                email = data.get("email", "").strip()
            if (username is not None) or (email is not None):
                if username is not None:
                    user = User.objects.get(username=username)
                else:
                    user = User.objects.get(email=email).get_username()

                if user.is_active:
                    user.is_active = False
                    #user.delete()
                    user.password = ""

                    # DB code here
                    # DEBUG FIX ... set permissions to none

                    user.save()
                    return JsonResponse({"Message": "User deleted successfully"}, status=200)
                else:
                    return JsonResponse({"Error": "User/Email address does not exist"}, status=403)
            else:
                # raise ValueError("Username or an email must be entered to delete a user.")
                # messages.error(request, "Username or Email address must be entered")
                # return redirect("home")

                return JsonResponse({"Error": "Username or Email address must be entered"}, status=400)

    except JSONDecodeError as e:
        return JsonResponse({"Error": f"Invalid JSON payload field (username, email) inputs - {e}"}, status=400)

