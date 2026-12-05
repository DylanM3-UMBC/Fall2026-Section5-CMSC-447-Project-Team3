from django.contrib import messages
from django.shortcuts import render, redirect
from django.contrib.auth.models import User
import json
from django.http import JsonResponse, HttpResponseForbidden
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_POST

## serializer = MySerializer(data=request.data, context={'request': request})
## request = self.context.get('request')
## value = request.query_params.get('foo')
## def get_queryset(self):
##    username = self.request.query_params.get("username")
##    if username:
##        return User.objects.filter(username=username)
##    return User.objects.all()

## request.GET.get("fieldName") is the stock Django
## request.query_params.get("fieldName") is Django rest framework
## DRF has automatic serialization

@login_required
@require_POST
def edit_user_request(request):
    if not request.user.is_authenticated(request):
        # return HttpResponseForbidden("Authentication Failed")
        return JsonResponse({"Error": "User isn't authenticated"}, status=401)
    try:
        if request.content_type == "application/json":
            data = json.loads(request.body) if request.body else {}
        else:
            data = request.POST
        ## ~~~~~~~~~~~~~~~~~~~~~ DEBUG FIX
        username = request.query_params.get("username", "").strip()
        email = request.query_params.get("email", "").strip()

        # DEBUG FIX  db code here/ function here

        if (username is not None) or (email is not None):
            if username is not None:
                user = User.objects.get(username=username)
            else:
                user = User.objects.get(email=email).get_username()

            # if user.is_active and user.get_username() == username:
            if user.is_active:
                user.is_active = False
                #user.delete()
                user.save()
                # messages.success(request, "User deleted successfully")
                # return redirect("home")
                return JsonResponse({"Message": "User was deleted successfully"}, status=200)
            else:
                # messages.error(request, "User/Email address does not exist")
                # return redirect("home")
                return JsonResponse({"Error": "User/Email address does not exist"}, status=403)
        else:
            # messages.error(request, "Username or Email address must be entered")
            # return redirect("home")
            return JsonResponse({"Error": "Username or Email address must have values entered"}, status=400)
    except Exception as e:
        # messages.error(request, f"Deletion ERROR: {e}")
        # return redirect("home")
        return JsonResponse({"Error": f"There was an error during deletion attempt - {e}"}, status=400)