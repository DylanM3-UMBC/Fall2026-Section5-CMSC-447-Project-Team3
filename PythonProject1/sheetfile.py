from django.contrib.auth.handlers.modwsgi import groups_for_user
from django.db import models
from django.contrib.auth.models import BaseUserManager, AbstractBaseUser, Permission
from django.http import JsonResponse, HttpResponseForbidden
from django.views.decorators.http import require_GET
from django.contrib.auth.models import Permission
from django.db.models import Q
from auth_users_only import is_authenticated

@require_GET
class GetPermissions(BaseUserManager):

    def query_permissions(self, request):

         try:
            if not request.user.is_authenticated(request):
                return HttpResponseForbidden("Authentication Failed")
            if not request.user.is_active:
                return HttpResponseForbidden("User Not Active")
            if request.user.get_group_permissions() not in ["myapp.view"]: # ~~~~~~~~~~DEBUG FIX
                return HttpResponseForbidden("You don't have permission to perform this action")
            else:
                user = request.GET.get("username").get_group_permissions()

            return JsonResponse({'id': user.pk, 'permissions': user.user}, status=201)
         except Exception as e:
             return JsonResponse({'Error': "Unable to query user permissions"}, status=400)
