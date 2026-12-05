from django.contrib.auth import authenticate, login
import json
from django.http import JsonResponse
from django.shortcuts import render, redirect
# from django.utils.decorators import method_decorator
from django.views.decorators.http import require_POST
# from django.contrib.auth.decorators import login_required

# NOTE: request.user is equivalent to django.contrib.auth.models.User as User

# @method_decorator(require_POST, name="dispatch")
# @login_required(login_url='/accounts/login/')

# @login_required
@require_POST
def user_login_request(request):
    try:
        if request.content_type == "application/json":
            data = json.loads(request.body) if request.body else {}
        else:
            data = request.POST
        username = data.get("email", "").strip()
        password = data.get("password", "").strip()

        # Email is the username, and an email... fix create_user

        user = authenticate(request, username=username, password=password)
        if user is not None:
            login(request, user)
            return JsonResponse({"Message": "Successful Login"}, status=200)
        else:
            # Need to map to the correct URL path
            return JsonResponse({"Error": "Invalid Login Attempt"}, status=404)
    except json.JSONDecodeError:
        return JsonResponse({"Error": "Invalid JSON payload."}, status=400)
