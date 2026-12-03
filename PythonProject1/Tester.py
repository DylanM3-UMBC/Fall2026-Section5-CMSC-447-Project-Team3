import sys
from pathlib import Path
from pprint import pprint

from ui_json_parser import JsonClass


if __name__ == "__main__":

    script_dir = Path(__file__).resolve().parent
    file_path = script_dir / 'payload_issue_summary.json'

    print(f"file_path: {file_path}")
    json_data = JsonClass.parse_ui_input(file_path)
    pprint(f"json_data: {json_data}")