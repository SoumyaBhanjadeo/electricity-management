import io
import csv
import os
from datetime import date, datetime, timezone
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, status
from openpyxl import load_workbook
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.schemas import BulkUploadResponse
from app.security import require_admin
from app.data_cleaner import validate_and_clean_record
from app.config import settings
from app import crud

router = APIRouter(prefix="/api/v1/upload", tags=["Bulk Upload"])

REQUIRED_COLUMNS = [
    "asset_id", "name", "asset_type", "latitude", "longitude",
    "elevation_m", "surveyed_on", "surveyor", "status",
    "condition_score", "attribute_json"
]

def cell_text(value):
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()

def rows_from_csv(content: bytes):
    try:
        decoded = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        decoded = content.decode("latin-1")
    reader = csv.DictReader(io.StringIO(decoded))
    fieldnames = list(reader.fieldnames or [])
    return fieldnames, list(reader)

def rows_from_excel(content: bytes):
    workbook = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    sheet = workbook.active
    row_iter = sheet.iter_rows(values_only=True)
    try:
        header = next(row_iter)
    except StopIteration:
        return [], []
    fieldnames = [cell_text(cell) for cell in header]
    records = []
    for values in row_iter:
        if not values or all(cell is None or cell_text(cell) == "" for cell in values):
            continue
        record = {}
        for index, column in enumerate(fieldnames):
            if not column:
                continue
            record[column] = cell_text(values[index]) if index < len(values) else ""
        records.append(record)
    workbook.close()
    return fieldnames, records

def read_upload(filename: str, content: bytes):
    lower = filename.lower()
    if lower.endswith(".csv"):
        return rows_from_csv(content)
    if lower.endswith(".xlsx"):
        return rows_from_excel(content)
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Upload a CSV or Excel file. Excel files must be .xlsx."
    )

@router.post("", response_model=BulkUploadResponse)
async def upload_equipment_file(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin)
):
    filename = file.filename or ""
    content = await file.read()
    fieldnames, records = read_upload(filename, content)
    if not fieldnames:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The file is empty or missing a header row."
        )

    missing = [col for col in REQUIRED_COLUMNS if col not in fieldnames]
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"The sheet is missing required columns: {', '.join(missing)}"
        )

    os.makedirs(settings.OUTPUT_DIR, exist_ok=True)
    timestamp_str = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    rejects_path = os.path.join(settings.OUTPUT_DIR, f"unusable_records_{timestamp_str}.csv")

    rows_read = 0
    rows_accepted = 0
    rows_rejected = 0
    rejected_rows = []
    accepted = []
    rejected = []

    for row in records:
        rows_read += 1
        cleaned_data, error_reason = validate_and_clean_record(row)
        if error_reason:
            rows_rejected += 1
            row_copy = dict(row)
            row_copy["rejection_reason"] = error_reason
            rejected_rows.append(row_copy)
            rejected.append({
                "asset_id": str(row.get("asset_id") or "").strip() or None,
                "name": str(row.get("name") or "").strip() or None,
                "asset_type": str(row.get("asset_type") or "").strip() or None,
                "rejection_reason": error_reason,
            })
            continue

        existing = crud.get_equipment_by_id(db, cleaned_data["asset_id"])
        if existing:
            rows_rejected += 1
            row_copy = dict(row)
            row_copy["rejection_reason"] = f"Equipment ID '{cleaned_data['asset_id']}' already exists in database"
            rejected_rows.append(row_copy)
            rejected.append({
                "asset_id": cleaned_data["asset_id"],
                "name": cleaned_data["name"],
                "asset_type": cleaned_data["asset_type"],
                "rejection_reason": row_copy["rejection_reason"],
            })
            continue

        crud.create_equipment_with_visit(db, cleaned_data, user_id=admin_user.id)
        rows_accepted += 1
        accepted.append({
            "asset_id": cleaned_data["asset_id"],
            "name": cleaned_data["name"],
            "asset_type": cleaned_data["asset_type"],
            "status": cleaned_data["status"],
            "surveyor": cleaned_data["surveyor"],
            "surveyed_on": cleaned_data["surveyed_on"],
            "condition_score": cleaned_data["condition_score"],
        })

    saved_rejects_file = None
    if rejected_rows:
        with open(rejects_path, "w", newline="", encoding="utf-8") as f:
            fieldnames = list(rejected_rows[0].keys())
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerows(rejected_rows)
        saved_rejects_file = rejects_path

    return BulkUploadResponse(
        rows_read=rows_read,
        rows_accepted=rows_accepted,
        rows_rejected=rows_rejected,
        rejects_file=saved_rejects_file,
        accepted=accepted,
        rejected=rejected,
    )