from django.conf import settings
import json
from django.http import JsonResponse
from django.shortcuts import redirect
from django.contrib.auth import get_user_model, authenticate
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_POST

@login_required
@require_POST
def is_authenticated(request):

    try:
        if request.content_type == "application/json":
            data = json.loads(request.body) if request.body else {}
        else:
            data = request.POST
        username = request.POST.get("username", "").strip()
        password = request.POST.get("password", "").strip()
        user = authenticate(request, username=username, password=password)
        if not request.user.is_authenticated:
            return JsonResponse({"Error": "User not authenticated"}, status=401)
        else:
            return True
    except json.JSONDecodeError:
        return JsonResponse({"Error": "Invalid JSON payload."}, status=400)
