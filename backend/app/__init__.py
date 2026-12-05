from pathlib import Path

from dotenv import load_dotenv

# Load backend/.env (if present) before any module reads os.environ.
# Variables already set in the environment take precedence.
load_dotenv(Path(__file__).resolve().parent.parent / ".env")
