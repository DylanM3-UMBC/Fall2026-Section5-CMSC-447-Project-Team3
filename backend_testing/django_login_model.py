from django.contrib.auth import views
from django.urls import path

urlpatterns = [
    path(
        "login/",
        views.LoginView.as_view(template_name="registration/login.html"),
        name="login",
    ),
    path("logout/", views.LogoutView.as_view(), name="logout"),
]

# ===========================================================

# from django.contrib.auth.decorators import login_required
# from django.http import HttpResponse
#
# @login_required
# def dashboard_view(request):
#     # request.user is an instance of django.contrib.auth.models.User
#     return HttpResponse(f"Welcome back, {request.user.username}!")

# ===========================================================

# from django.contrib.auth import authenticate, login
# from django.shortcuts import redirect, render
#
#
# def custom_login_view(request):
#     if request.method == "POST":
#         username = request.POST.get("username")
#         password = request.POST.get("password")
#
#         # Verifies credentials against the User model
#         user = authenticate(request, username=username, password=password)
#
#         if user is not None:
#             # Attaches the user to the current session
#             login(request, user)
#             return redirect("dashboard")
#
#     return render(request, "registration/login.html")