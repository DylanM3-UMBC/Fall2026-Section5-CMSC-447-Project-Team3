from django.urls import path

from . import views

urlpatterns = [
    path("signup", views.signup, name="signup"),
    path("profile/image", views.profile_image, name="profile-image"),
    path("login", views.login, name="login"),
    path("forgot-password", views.forgot_password, name="forgot-password"),
    path("projects", views.projects, name="projects"),
    path("profiles/search", views.search_profiles, name="search-profiles"),
    path("projects/<int:project_id>/shares", views.project_shares, name="project-shares"),
    path(
        "projects/search",
        views.active_project_by_name,
        name="active-project-by-name",
    ),
    path("projects/<int:project_id>/floors", views.project_floors, name="project-floors"),
    path("projects/<int:project_id>/floors/<int:floor_id>", views.project_floor, name="project-floor"),
    path("projects/<int:project_id>/floors/<int:floor_id>/tasks", views.floor_tasks, name="floor-tasks"),
]
