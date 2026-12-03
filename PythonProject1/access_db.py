from datetime import date
from django.core.validators import RegexValidator, MinValueValidator, MaxValueValidator
from django.db import models
from django.shortcuts import get_object_or_404, redirect
from .models import Event
from django.http import JsonResponse, HttpResponseForbidden
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_POST

@method_decorator(login_required, name="dispatch")
@method_decorator(require_POST, name="dispatch")

class Issue(models.Model):
    issue_id = models.CharField(max_length=100)
    issue = models.IntegerField()

    def __str__(self):
        return self.issue_id

class IssueTypes(models.TextChoices):
    ISSUE = "Issue", "Issue"
    TASK = "Task", "Task"
    PROJECT = "Project", "Project"

class StatusTypes(models.TextChoices):
    RESOLVED = "Resolved", "Resolved"
    UNRESOLVED = "Unresolved", "Unresolved"
    REMOVED = "Removed", "Removed"
    ONHOLD = "On-Hold", "On-Hold"
    INPROGRESS = "In-Progress", "In-Progress"

class Creator(models.Model):
    creator_name = models.CharField(max_length=50, editable=True)
    description = models.CharField(max_length=255, editable=True)
    contact_info = models.ForeignKey(ContactInformation, on_delete=models.SET_NULL, null=True, blank=True)
    status = models.CharField(max_length=20, choices=StatusTypes.choices)
    assigned_to = models.CharField(max_length=50, blank=True)
    watching = models.ManyToManyField(Watcher, editable=True)
    type = models.CharField(max_length=15, choices=IssueTypes.choices)
    location = models.ForeignKey(Location, on_delete=models.SET_NULL, null=True, blank=True)
    start_date = models.DateField()
    due_date = models.DateField()
    list = models.ForeignKey(ParentTask, on_delete=models.SET_NULL, null=True, blank=True)
    sheet = models.ForeignObject() # FIX ~~~~~~~~~~~~~~
    picture = models.ImageField()
    schematic = models.ForeignKey(Schematic, on_delete=models.SET_NULL, null=True, blank=True) # FIX ~~~~~~~~~~~~~~~~~
    root_cause = models.CharField(max_length=255)
    comments = models.TextField()

    def __str__(self):
        return self.creator_name

class ParentTask(models.Model):
    name = models.CharField(max_length=255, null=False)
    #
    # def __str__(self):
    #         return self.name

class ChildTask(models.Model):
    parent = models.ForeignKey(ParentTask, on_delete=models.CASCADE)
    name = models.CharField(max_length=255)

# ~~~~~~~~~~~~~~~~~FIX
class ContactInformation(models.Model):
    email = models.EmailField(max_length=255, null=True, blank=True, validators=[
        RegexValidator(regex=r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$',
                       message="Not a valid email address format: username@domain.com")])
    phone = models.CharField(max_length=25, null=True, blank=True, validators=[
        RegexValidator(regex=r'^(\+|1-|1)?([\(-]?\d{3}[\)-]?)\d{3}-?\d{4}$',
                       message="Not a valid phone number format: ##########, ###-###-####, (###)###-####")
    ])

def clean_up(email: str | None, phone: str | None) -> ContactInformation | None:
    email = (email or "").strip() or None
    phone = (phone or "").strip() or None
    if not email and not phone:
        return None
    return ContactInformation.objects.create(email=email, phone=phone)

# ~~~~~~~~~~~~~~~~~FIX
class Watcher(models.Model):
    watcher = models.CharField(max_length=50)

    def __str__(self):
        return self.watcher

# ~~~~~~~~~~~~~~~~~FIX
class Location(models.Model):
    latitude = models.DecimalField(
        max_digits=9,
        decimal_places=6,
        validators=[
            MinValueValidator(-90),
            MaxValueValidator(90.0),
        ]
    )
    longitude = models.DecimalField(
        max_digits=9,
        decimal_places=6,
        validators=[
            MinValueValidator(-180),
            MaxValueValidator(180),
        ]
    )

    def __str__(self):
        if self.latitude is None or self.longitude is None:
            return None
        else:
            return f'{self.latitude} {self.longitude}'
# ~~~~~~~~~~~~~~~~~FIX
class Schematic(models.Model):
    schematic = models.CharField(default=0)

    def __str__(self):
        return self.schematic

# ~~~~~~~~~~~~~~~~~FIX


class Entry(models.Model):
    issue_id = models.ForeignKey(Issue, on_delete=models.CASCADE)
    title = models.CharField(max_length=255)
    description = models.TextField()
    create_date = models.DateField()
    mod_date = models.DateField(default=date.today)
    start_date = models.DateField()
    completion_date = models.DateField()
    creator = models.ManyToManyField(Creator)
    number_of_comments = models.IntegerField(default=0)
    number_of_pingbacks = models.IntegerField(default=0)

    def __str__(self):
        return self.issue_id