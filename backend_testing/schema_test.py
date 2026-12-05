import json
from jsonschema import validate, ValidationError

with open("schema.json") as s, open("data.json") as d:
    schema = json.load(s)
    data = json.load(d)

try:
    validate(instance=data, schema=schema)
    print("Ready to use! The test data perfectly matches the schema.")
except ValidationError as e:
    print(f"Validation failed: {e.message}")