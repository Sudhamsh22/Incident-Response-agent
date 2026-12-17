import json
import os
import sqlite3
import threading
from contextlib import contextmanager
from pathlib import Path
from .data import seed_incidents

DB_PATH = Path(os.getenv("RETRACE_DB_PATH", str(Path(__file__).parent / "retrace.db")))
WRITE_LOCK = threading.Lock()


@contextmanager
def database():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def initialize():
    with WRITE_LOCK, database() as conn:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("CREATE TABLE IF NOT EXISTS incidents (id TEXT PRIMARY KEY, data TEXT NOT NULL)")
        conn.execute("CREATE TABLE IF NOT EXISTS analyses (id TEXT PRIMARY KEY, incident_id TEXT NOT NULL, data TEXT NOT NULL)")
        conn.execute("CREATE TABLE IF NOT EXISTS verdicts (analysis_id TEXT PRIMARY KEY, data TEXT NOT NULL)")
        conn.execute("CREATE TABLE IF NOT EXISTS outbox (incident_id TEXT PRIMARY KEY, status TEXT NOT NULL, updated_at TEXT)")
        if conn.execute("SELECT COUNT(*) FROM incidents").fetchone()[0] == 0:
            conn.executemany("INSERT INTO incidents VALUES (?, ?)", [(i["id"], json.dumps(i)) for i in seed_incidents()])


def incidents():
    with database() as conn:
        return [json.loads(r["data"]) for r in conn.execute("SELECT data FROM incidents")]


def get_incident(incident_id):
    with database() as conn:
        row = conn.execute("SELECT data FROM incidents WHERE id=?", (incident_id,)).fetchone()
        return json.loads(row["data"]) if row else None


def save_incident(item):
    with WRITE_LOCK, database() as conn:
        conn.execute("INSERT OR REPLACE INTO incidents VALUES (?,?)", (item["id"], json.dumps(item)))


def create_incident(item):
    with WRITE_LOCK, database() as conn:
        number = conn.execute("SELECT MAX(CAST(SUBSTR(id,5) AS INTEGER)) FROM incidents").fetchone()[0] or 1000
        item["id"] = f"INC-{number + 1}"
        conn.execute("INSERT INTO incidents VALUES (?,?)", (item["id"], json.dumps(item)))
    return item


def save_analysis(item):
    with database() as conn:
        conn.execute("INSERT INTO analyses VALUES (?,?,?)", (item["id"], item["incident_id"], json.dumps(item)))


def get_analysis(analysis_id):
    with database() as conn:
        row = conn.execute("SELECT data FROM analyses WHERE id=?", (analysis_id,)).fetchone()
        return json.loads(row["data"]) if row else None


def analysis_history(incident_id):
    with database() as conn:
        rows = conn.execute("SELECT data FROM analyses WHERE incident_id=? ORDER BY rowid DESC LIMIT 20", (incident_id,))
        return [json.loads(r["data"]) for r in rows]


def record_verdict(incident_id, analysis_id, verdict, pending_cloud):
    """Commit the verdict, incident update and cloud outbox as one transaction."""
    with WRITE_LOCK, database() as conn:
        if conn.execute("SELECT 1 FROM verdicts WHERE analysis_id=?", (analysis_id,)).fetchone():
            raise ValueError("A verdict was already recorded for this analysis.")
        row = conn.execute("SELECT data FROM incidents WHERE id=?", (incident_id,)).fetchone()
        item = json.loads(row["data"])
        item["root_cause"] = verdict["root_cause"]
        item["fixes"].append({"fix": verdict["fix"], "outcome": verdict["outcome"], "notes": verdict["notes"]})
        item["learned"] = True
        item["family"] = None  # New knowledge must be retrieved from its text, not a seed label.
        item["status"] = "resolved" if verdict["outcome"] == "worked" else "investigating"
        item["resolved_at"] = verdict["created_at"] if verdict["outcome"] == "worked" else None
        conn.execute("UPDATE incidents SET data=? WHERE id=?", (json.dumps(item), incident_id))
        conn.execute("INSERT INTO verdicts VALUES (?,?)", (analysis_id, json.dumps(verdict)))
        if pending_cloud:
            conn.execute("INSERT OR REPLACE INTO outbox VALUES (?, 'pending', ?)", (incident_id, verdict["created_at"]))
    return item


def sync_status(incident_id, status):
    with database() as conn:
        conn.execute("UPDATE outbox SET status=? WHERE incident_id=?", (status, incident_id))


def pending_sync():
    with database() as conn:
        return [row[0] for row in conn.execute("SELECT incident_id FROM outbox WHERE status IN ('pending','failed')")]
