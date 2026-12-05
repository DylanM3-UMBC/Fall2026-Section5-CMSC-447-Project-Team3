from django.contrib.auth.models import User
from django.contrib.auth import get_user_model
import json
from django.http import JsonResponse
from django.utils.decorators import method_decorator
from django.views.decorators.http import require_POST
from django.core.mail import send_mail

# DEBUG - method_decorator vs CBV approach

@method_decorator(require_POST, name="dispatch")
def request_user_account_reactivation(request):
    try:
        if request.content_type == "application/json":
            data = json.loads(request.body) if request.body else {}
        else:
            data = request.POST

        if not data.get("is_active", "").strip() and data.get("email", "").strip() is not None:

            # DEBUG FIX  db code here/ function here

            return send_mail(
                subject="Requesting Account Reactivation [Test-Implementation]",
                message="To Architecture/Engineering 'Punch List' Documentation Software Admins,",
                from_email="pq63854@umbc.edu",
                cc_email=f"{request.user.email}",
                recipient_list=["dylanm3@umbc.edu", "a460@umbc.edu"]
            )
        else:
            return JsonResponse({"Error": f"Reactivation Email Submission Invalid"}, status=400)
    except Exception as e:
            return JsonResponse({"Error": f"Reactivation Email Submission Failed - {e}"}, status=500)




    # try:
    #     if request.body:
    #         data = json.loads(request.body)
    #     else:
    #         data = json.loads(request.POST)
    #
    # except json.JSONDecodeError:
    #     return JsonResponse({"Error": "Invalid JSON payload."}, status=400)
    # user_name = request.POST.get("user_name")
    # # default password
    # password = user_name[:3] + "123" + user_name[-3:] + "!@#"
    # first_name = request.POST.get("first_name")
    # last_name = request.POST.get("last_name")
    # email = request.POST.get("email")
    # role = request.POST.get("role")
    # is_active = request.POST.get("is_active", True)
    # is_superuser = request.POST.get("is_superuser")
    #
    # if not user_name or not email:
    #     return JsonResponse({"Error": "Username and email entry are required."}, status=400)
    #     return redirect("home")
    #
    # user_perms = request.POST.get("user_name").get_group_permissions(user_name)
    #
    # if request.user.is_superuser and is_superuser == True:
    #     is_superuser = True
    # if user_perms in ["myapp.create_user"]: # ~~~~~~~~~~~~~~~~~~ DEBUG FIX
    #     user_created = User.objects.create_user(username=user_name,
    #                                     email=email,
    #                                     password=password,
    #                                     first_name=first_name,
    #                                     last_name=last_name,
    #                                     role=role,
    #                                     is_active=is_active,
    #                                     is_superuser=is_superuser
    #     )
    #
    #     return JsonResponse({"created id": user_created.pk, "created user_name": user_created.username, }, status=201)
    #     user_created.save()




