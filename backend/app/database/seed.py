"""Idempotent demo user and sample dataset seeder for local/preview startup."""

from pathlib import Path
from uuid import uuid4

from sqlalchemy.orm import Session

from app.auth.security import hash_password
from app.core.config import get_settings
from app.core.logging import logger
from app.datasets.profiler import detect_encoding_and_parse, profile_dataframe
from app.models.models import Dataset, User

DEMO_EMAIL = "digitalbackoffice@gmail.com"
DEMO_PASSWORD = "DigitalBack@11"
DEMO_NAME = "Digital Back Office Demo"


def seed_demo_account(db: Session) -> None:
    """Create the demo user and attach sample CSV datasets if not already present."""
    settings = get_settings()
    if settings.APP_ENV == "test":
        return

    user = db.query(User).filter(User.email == DEMO_EMAIL).first()
    if not user:
        user = User(
            email=DEMO_EMAIL,
            full_name=DEMO_NAME,
            password_hash=hash_password(DEMO_PASSWORD),
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        logger.info("Seeded demo user account: DigitalBackOffice@gmail.com")

    existing_count = db.query(Dataset).filter(Dataset.user_id == user.id).count()
    if existing_count > 0:
        return

    # Locate data/samples relative to project root
    repo_root = Path(__file__).resolve().parents[3]
    samples_dir = repo_root / "data" / "samples"
    if not samples_dir.exists():
        return

    user_dir = Path(settings.UPLOAD_DIR) / user.id
    user_dir.mkdir(parents=True, exist_ok=True)

    for sample_name in ("sales_data.csv", "customers.csv"):
        sample_path = samples_dir / sample_name
        if not sample_path.exists():
            continue
        raw_bytes = sample_path.read_bytes()
        df, encoding = detect_encoding_and_parse(raw_bytes, sample_name)
        profile = profile_dataframe(df)
        dataset_id = str(uuid4())
        dest = user_dir / f"{dataset_id}.csv"
        dest.write_bytes(raw_bytes)

        db.add(
            Dataset(
                id=dataset_id,
                user_id=user.id,
                name=sample_path.stem,
                original_filename=sample_name,
                storage_path=str(dest),
                file_size_bytes=len(raw_bytes),
                encoding=encoding,
                row_count=profile["row_count"],
                column_count=profile["column_count"],
                quality_score=profile["quality_score"],
                profile_json=profile,
            )
        )
    db.commit()
    logger.info("Seeded sample CSV datasets for demo account.")
