"""Read-only SQLite connection helper."""

from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path


@contextmanager
def get_readonly_connection(db_path: Path) -> Iterator[sqlite3.Connection]:
    """Open a read-only SQLite connection with query_only and page cache pragmas."""
    if not db_path.exists():
        raise FileNotFoundError(f"SQLite database not found at {db_path}")

    uri = f"file:{db_path.resolve()}?mode=ro"
    conn = sqlite3.connect(uri, uri=True, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA query_only = ON")
        conn.execute("PRAGMA cache_size = -32000")  # ~32 MB page cache
        conn.execute("PRAGMA temp_store = MEMORY")
        yield conn
    finally:
        conn.close()
