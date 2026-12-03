from django.contrib.auth.handlers.modwsgi import groups_for_user
from django.db import models
from django.contrib.auth.models import BaseUserManager, AbstractBaseUser, Permission
import json
from django.http import JsonResponse, HttpResponseForbidden
from django.views.decorators.http import require_GET, require_POST
from django.contrib.auth.decorators import login_required
from django.contrib.auth.models import Permission
from django.db.models import Q
from auth_users_only import is_authenticated

@login_required
class GetPermissions(BaseUserManager):

    @require_GET
    def query_permissions(self, request) -> JsonResponse:
        # if not request.user.is_authenticated(request):
        #     return HttpResponseForbidden("Authentication Failed")
        #     return JsonResponse({"Error": "Permissions Query Attempt Failed"}, status=200)
        if not request.user.is_active:
            return JsonResponse({"Error": "User account isn't active/doesn't exist"}, status=403)
        if request.user.get_group_permissions() not in ["myapp.view"]:  # ~~~~~~~~~~DEBUG FIX
            return JsonResponse({"Error": "You don't have permission to perform this action"}, status=404)
        try:
            # Need or no?
            # if request.content_type == "application/json":
            #     data = json.loads(request.body) if request.body else {}
            # else:
            #     data = request.POST
            user_permissions = request.user.get("username", "").strip()
            user_permissions = user_permissions.get_group_permissions()
            return JsonResponse({'id': user_permissions.pk, 'permissions': user_permissions.user}, status=201)
        except Exception as e:
            return JsonResponse({'Error': f"Unable to query user permissions {e}"}, status=400)

    @require_POST
    def edit_permissions(self, request) -> JsonResponse:
        # if not request.user.is_authenticated(request):
        #     return HttpResponseForbidden("Authentication Failed")
        #     return JsonResponse({"Error": "Permissions Query Attempt Failed"}, status=200)
        if not request.user.is_active:
            return JsonResponse({"Error": "User account isn't active/doesn't exist"}, status=403)
        if request.user.get_group_permissions() not in ["myapp.view"]:  # ~~~~~~~~~~DEBUG FIX
            return JsonResponse({"Error": "You don't have permission to perform this action"}, status=404)
        try:
            # Need or no?
            # if request.content_type == "application/json":
            #     data = json.loads(request.body) if request.body else {}
            # else:
            #     data = request.POST
            user_permissions = request.user.get("username", "").strip()

            # logic to edit the permissions
            # user_permissions.edit_group_permissions()

            return JsonResponse({'id': user_permissions.pk, 'permissions': user_permissions.user}, status=201)
        except Exception as e:
            return JsonResponse({'Error': f"Unable to query user permissions {e}"}, status=400)