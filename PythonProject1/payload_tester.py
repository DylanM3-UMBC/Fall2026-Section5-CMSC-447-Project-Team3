import json
import pytest
from jsonschema import validate, ValidationError

LOGIN_SCHEMA = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "title": "login test",
    "type": "object",
    "properties": {
        "username": { "type": "string", "minLength": 3 },
        "password": { "type": "string", "minLength": 12 }
    },
    "required": ["username", "password"]
}

@pytest.mark.parametrize("valid_login_payloads", [
    {"username": "12_34", "password": "123456789011"},
    {"username": "joe", "password": "12345678hibye"},
    {"username": "Aisha", "password": "ForScoreEinTwenty"}
])
def test_schema_valid_login_payloads(valid_login_payloads):
    validate(instance=valid_login_payloads, schema=LOGIN_SCHEMA)


@pytest.mark.parametrize("invalid_login_payloads, expected_error_fragment", [
    ({"username": 1, "password": "123456789011"}, "Username is less short"),
    ({"username": "joe", "password": "12345678"}, "Password too short"),
    ({"username": "", "password": ""}, "Username and password can't be empty"),
    ({"username": None, "password": None}, "username and password can't be NULL values"),
    ({"username": "HENRY", "password": 12345678 }, "Password to short")
])
def test_schema_invalid_login_payloads(invalid_login_payloads, expected_error_fragment):
    with pytest.raises(ValidationError) as exc_info:
        validate(instance=invalid_login_payloads, schema=LOGIN_SCHEMA)

    assert expected_error_fragment in str(exc_info.value)

ISSUE_SUM_SCHEMA = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "title": "issue summary test",
    "type": "object",
    "properties": {
        "Title": { "type": "string" },
        "id": { "type": "integer", "minimum": 1 },
        "Status": { "type": "string", "enum": ["Resolved", "Unresolved", "Removed", "On-Hold", "In-Progress"] },
        "Assigned To": { "type": "string" },
        "Watching": { "type": "string" },
        "Type": { "type": "string", "enum": ["Issue", "Task", "Project"] },
        "Location": {
            "type": "object",
            "properties": {
                "Building": { "type": "string" },
                "has_coordinates": { "type": "boolean", "default": False },
                "Coordinates": {
                    "type": "object",
                    "properties": {
                        "latitude": { "type": "number", "minimum": -90, "maximum": 90 },
                        "longitude": { "type": "number", "minimum": -180, "maximum": 180 }
                    },
                    "required": ["latitude", "longitude"],
                    "additionalProperties": False
                }
            },
            "required": ["Building"],
            "additionalProperties": False
        },
        "Start_Date": { "type": "string", "format": "date" },
        "Due_Date": { "type": "string", "format": "date" },
        "List": { "type": "string" },
        "Sheet": { "type": "integer" },
        "Picture": {
            "type": "object",
            "properties": {
                "picture_title": { "type": "string" },
                "filename": { "type": "string", "pattern": "\\.(png|jpeg|jpg|img)$" },
                "Properties": {
                    "type": "object",
                    "properties": {
                        "width": { "type": "integer", "minimum": 1 },
                        "height": { "type": "integer", "minimum": 1 }
                    },
                    "required": ["width", "height"],
                    "additionalProperties": False
                }
            },
            "required": ["title", "filename", "Properties"],
            "additionalProperties": False
        },
        "Schematic": {
            "type": "object",
            "properties": {
                "schematic_title": { "type": "string" },
                "filename": { "type": "string", "pattern": "\\.(png|jpeg|jpg|img)$" },
                "Properties": {
                    "type": "object",
                    "properties": {
                        "width": { "type": "integer", "minimum": 1 },
                        "height": { "type": "integer", "minimum": 1 }
                    },
                    "required": ["width", "height"],
                    "additionalProperties": False
                }
            },
            "required": ["title", "filename", "Properties"],
            "additionalProperties": False
        },
        "Root_Cause": { "type": "string" },
        "Description": { "type": "string" },
        "Comment(s)": { "type": "string" },
        "has_contact_info": {
            "type": "boolean",
            "default": False
        },
        "Contact_Information": {
            "type": "object",
            "properties": {
                "Email": { "type": "string", "format": "email" },
                "Phone": { "type": "string" }
            },
            "required": ["Email"],
            "additionalProperties": False
        },
        "role": { "type": "string", "enum": ["admin", "user", "contractor"] }
    },
    "required": ["Title", "Status", "Description", "has_contact_info"],
    "additionalProperties": False,
    "if": {
        "properties": {
            "has_contact_info": { "const": True }
        }
    },
    "then": {
        "required": ["Contact_Information"]
    }
}

@pytest.mark.parametrize("valid_payload", [

    # --- Test Case 1: Minimal Payload (Only Required Fields) ---
    {
        "Title": "Bug in login flow",
        "Status": "Unresolved",
        "Description": "Users cannot log in using Google OAuth.",
        "has_contact_info": False
    },

    # --- Test Case 2: Fully Populated Payload (Nested Objects, Enums, & Conditional Rules) ---
    {
        "Title": "Database Migration & Schema Update",
        "id": 104,
        "Status": "In-Progress",
        "Assigned To": "Jane Doe",
        "Watching": "DevTeam",
        "Type": "Project",
        "Location": {
            "Building": "Building A",
            "has_coordinates": True,
            "Coordinates": {
                "latitude": 39.2833,
                "longitude": -76.6166
            }
        },
        "Start_Date": "2026-06-01",
        "Due_Date": "2026-06-15",
        "List": "Sprint 42",
        "Sheet": 3,
        "Picture": {
            "title": "Error Log UI",
            "filename": "error_ui.png",  # Matches filename regex pattern
            "Properties": {
                "width": 1920,
                "height": 1080
            }
        },
        "Root_Cause": "Token expiration mismatch",
        "Description": "Upgrade auth service to support modern tokens.",
        "Comment(s)": "Reviewed by architecture team.",
        "has_contact_info": True,  # Triggers 'if' condition
        "Contact_Information": {  # Required because has_contact_info is True
            "Email": "jane.doe@example.com",
            "Phone": "555-0199"
        },
        "role": "admin"
    }
])
def test_schema_valid_issue_sum_payloads(valid_issue_sum_payloads):
    """
    Verifies that valid, well-formed payloads successfully pass
    schema validation without throwing a ValidationError.
    """
    validate(instance=valid_issue_sum_payloads, schema=ISSUE_SUM_SCHEMA)

@pytest.mark.parametrize("invalid_payload, expected_error_fragment", [

    # 1. Missing a root required field ('Title')
    (
            {
                "Status": "Resolved",
                "Description": "Fixed the server crash.",
                "has_contact_info": False
            },
            "'Title' is a required property"
    ),

    # 2. Using an invalid string for an 'enum' field ('Status')
    (
            {
                "Title": "Server Crash",
                "Status": "PendingApproval",  # Invalid status choice
                "Description": "Fixed the server crash.",
                "has_contact_info": False
            },
            "'PendingApproval' is not one of"
    ),

    # 3. Failing the conditional rule (has_contact_info is True, but 'Contact_Information' is missing)
    (
            {
                "Title": "Bug Report",
                "Status": "In-Progress",
                "Description": "Investigating memory leak.",
                "has_contact_info": True  # Triggers the 'if' condition
                # Missing "Contact_Information" object, which is required by 'then'
            },
            "'Contact_Information' is a required property"
    ),

    # 4. Violating the regex pattern for a filename in 'Picture'
    (
            {
                "Title": "Screenshot Upload",
                "Status": "Unresolved",
                "Description": "UI bug on login page.",
                "has_contact_info": False,
                "Picture": {
                    "title": "Error UI",
                    "filename": "screenshot.txt",  # Invalid extension (not .png, .jpg, etc.)
                    "Properties": {
                        "width": 1920,
                        "height": 1080
                    }
                }
            },
            "does not match '\\\\.(png|jpeg|jpg|img)\\$'"
    ),

    # 5. Type mismatch (passing a string instead of an integer for 'id')
    (
            {
                "Title": "Database Migration",
                "Status": "On-Hold",
                "Description": "Migrating user database.",
                "has_contact_info": False,
                "id": "ISSUE-104"  # Should be integer, not string
            },
            "is not of type 'integer'"
    )
])
def test_schema_invalid_issue_sum_payloads(invalid_issue_sum_payloads, expected_error_fragment):
    """
    Verifies that malformed payloads raise a ValidationError
    containing the correct diagnostic message.
    """
    with pytest.raises(ValidationError) as exc_info:
        validate(instance=invalid_issue_sum_payloads, schema=ISSUE_SUM_SCHEMA)

    # Assert that the validation error message mentions the specific failure
    assert expected_error_fragment in str(exc_info.value)

CREATE_USER_SCHEMA = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "username": { "type": "string", "minLength": 3 },
    "password": { "type": "string", "minLength": 12 },
    "first_name": { "type": "string" },
    "last_name": { "type": "string" },
    "email": { "type": "string", "format": "email" },
    "phone": { "type": "string" },
    "role": { "type": "string", "enum": ["admin", "user", "contractor"] },
    "is_active": { "type": "boolean", "default": True }
  },
  "required": ["username", "password", "first_name", "last_name", "email", "role"],
  "additionalProperties": False
}

@pytest.mark.parametrize("valid_create_user_payload", [
    # 1. JSON Payload is properly formatted with valid inputs
    (
            {
                "username": "userName",
                "password": "ljdso;gjuf0odgu",
                "first_name": "firstName",
                "last_name": "lastName",
                "email": "jy83880@umbc.edu",
                "phone": "240-555-5555",
                "role": "user",
                "is_active": True
            },
            "This JSON payload contains a valid format"
    )
])
def test_schema_valid_create_user(valid_create_user):
    """
    Verifies that valid payloads run without issue.
    """
    validate(instance=valid_create_user, schema=CREATE_USER_SCHEMA)

@pytest.mark.parametrize("invalid_create_user_payload, expected_error_fragment", [

    # Validate() only states the first missing field, iteration over errors can state all
    # that are missing, but most services (unless specifically required) stop after the first
    # missing field.
    # 1. Missing required fields ('username')
    (
            {
                "password": "ljdso;gjuf0odgu",
                "first_name": "firstName",
                "last_name": "lastName",
                "email": "jy83880@umbc.edu",
                "phone": "240-555-5555",
                "role": "user",
                "is_active": True
            },
            "'Username' is a required property"
    ),

    # 2. Using an invalid string for an 'enum' field ('root' [linux term for superuser/admin]
    # instead of admin)
    (
            {
                "username": "normalUser",
                "password": "ljdso;gjuf0odgu",
                "first_name": "firstName",
                "last_name": "lastName",
                "email": "jy83880@umbc.edu",
                "phone": "240-555-5555",
                "role": "root",
                "is_active": True
            },
            "'root' is not a valid role"
    ),

    # 3. Password is less than minimum character length (12<= characters long)
    (
            {
                "username": "normalUser",
                "password": "gjuf0odgu",
                "first_name": "firstName",
                "last_name": "lastName",
                "email": "jy83880@umbc.edu",
                "phone": "240-555-5555",
                "role": "root",
                "is_active": True
            },
            "'Password' is too short"
    ),

    # 4. Inserting an invalid field ('is_admin': True)
    (
            {
                "username": "normalUser",
                "password": "ljdso;gjuf0odgu",
                "first_name": "firstName",
                "last_name": "lastName",
                "email": "jy83880@umbc.edu",
                "phone": "240-555-5555",
                "role": "root",
                "is_active": True,
                "is_admin": True
            },
            "'is_admin' is not a valid schema field/property"
    )
])
def test_schema_invalid_create_user(invalid_create_user, expected_error_fragment):
    """
    Verifies that malformed payloads raise a ValidationError
    containing the correct diagnostic message.
    """
    with pytest.raises(ValidationError) as exc_info:
        validate(instance=invalid_create_user, schema=CREATE_USER_SCHEMA)

    # Assert that the validation error message mentions the specific failure
    assert expected_error_fragment in str(exc_info.value)


DELETE_USER_SCHEMA = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "username": { "type": "string" },
    "email": { "type": "string", "format": "email" },
    "reason": { "type": "string", "maxLength": 255 }
  },
  "anyOf": [
    { "required": ["username"] },
    { "required": ["email"] }
  ],
  "additionalProperties": False
}

@pytest.mark.parametrize("valid_delete_user", [
    # True / hard deletion empties everything, where a soft deletion in-activates the account, and
    # and later deletes it. This approach makes undo's easier to handle from a proto-type standpoint.
    # Discussion about which parameters to delete should be restricted to truly unique identifers:
    # username, email, but what about a phone number?
    # 1. JSON Payload for delete user is valid
    (
            {
                "username": "ValidUser",
                "email": "",
            },
            "'Username' exists and is marked for deletion"
    ),
    (
            {
                "username": "",
                "email": "validuser@umbc.edu",
            },
            "'Email' exists and is marked for deletion."
    )
])
def test_schema_invalid_create_user(valid_delete_user, expected_error_fragment):
    """
    Verifies a valid delete user schema
    """
    validate(instance=valid_delete_user, schema=DELETE_USER_SCHEMA)


@pytest.mark.parametrize("invalid_delete_user, expected_error_fragment", [

    # 1. Missing required fields ('username', 'email') in order to perform deletion
    (
            {
            },
            "The presence of a 'Username or Email' required in order to delete a user"
    ),

    # 2. Attempting to delete a non-existent user should trigger an invalid deletion
    (
            {
                "username": "nonexistentUser",
                "email": ""
            },
            "'nonexistentUser' is not a valid user"
    ),

    # 3. Attempting to delete based on a partial/invalid email address
    (
            {
                "username": "",
                "email": "@umbc.edu"
            },
            "'Email' input is not a valid email address"
    )
])
def test_schema_invalid_create_user(invalid_delete_user, expected_error_fragment):
    """
    Verifies that malformed delete user payloads raise a ValidationError
    containing the correct diagnostic message.
    """
    with pytest.raises(ValidationError) as exc_info:
        validate(instance=invalid_delete_user, schema=DELETE_USER_SCHEMA)

    # Assert that the validation error message mentions the specific failure
    assert expected_error_fragment in str(exc_info.value)
