from django.contrib.auth import logout, authenticate
import json
from django.http import HttpResponseForbidden, JsonResponse
from django.contrib.auth import logout
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_POST

@login_required
@require_POST
def user_logout_request(request):
    if not request.user.is_authenticated(request):
        return JsonResponse({"Error": "You can't log out if you aren't logged in/authenticated"}, status=40)
    try:
        # if request.content_type == "application/json":
        #     data = json.loads(request.body) if request.body else {}
        # else:
        #     data = request.POST

        logout(request)

        # DEBUG FIX ?? db needed or no
        # grab timestamp for audit

        return JsonResponse({"Message" : "You have been logged out"}, status=200)
    except Exception as e:
        return JsonResponse({"Error": f"There was an error during the logout attempt - {e}"}, status=404)
