from datetime import datetime, timedelta, timezone

# Default as-of for the demo pipeline (Asia/Ulaanbaatar midnight); pass another to score_risks for real runs.
AS_OF = datetime(2026, 12, 1, tzinfo=timezone(timedelta(hours=8)))
