"""In-process thread-safe TTL + LRU cache for read-only analytics responses."""

from __future__ import annotations

import threading
import time
from collections import OrderedDict
from typing import Any


class TTLLRUCache:
    """Bounded LRU cache with per-entry TTL expiration."""

    def __init__(self, maxsize: int = 512, ttl_seconds: int = 300) -> None:
        self._maxsize = maxsize
        self._ttl_seconds = ttl_seconds
        self._store: OrderedDict[tuple[Any, ...], tuple[float, Any]] = OrderedDict()
        self._lock = threading.Lock()

    def get(self, key: tuple[Any, ...]) -> Any | None:
        if self._ttl_seconds <= 0:
            return None
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            expires_at, value = entry
            if now >= expires_at:
                del self._store[key]
                return None
            self._store.move_to_end(key)
            return value

    def set(self, key: tuple[Any, ...], value: Any) -> None:
        if self._ttl_seconds <= 0:
            return
        expires_at = time.monotonic() + self._ttl_seconds
        with self._lock:
            if key in self._store:
                self._store.move_to_end(key)
            self._store[key] = (expires_at, value)
            while len(self._store) > self._maxsize:
                self._store.popitem(last=False)

    def clear(self) -> None:
        with self._lock:
            self._store.clear()
