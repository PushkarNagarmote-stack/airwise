"""Thread-safe in-memory TTL cache wrapper."""

from threading import Lock
from typing import Generic, TypeVar

from cachetools import TTLCache

T = TypeVar("T")


class TTLStore(Generic[T]):
    """Bounded, thread-safe TTL cache backed by `cachetools.TTLCache`."""

    def __init__(self, maxsize: int = 256, ttl_seconds: int = 600) -> None:
        """Initialise cache with given capacity and TTL."""
        self._cache: TTLCache[str, T] = TTLCache(maxsize=maxsize, ttl=ttl_seconds)
        self._lock = Lock()

    def get(self, key: str) -> T | None:
        """Retrieve a cached value if present and unexpired."""
        with self._lock:
            return self._cache.get(key)

    def set(self, key: str, value: T) -> None:
        """Store a value under the given key."""
        with self._lock:
            self._cache[key] = value

    def clear(self) -> None:
        """Remove all cached entries."""
        with self._lock:
            self._cache.clear()

    def __len__(self) -> int:
        """Return the number of live (unexpired) entries."""
        with self._lock:
            return len(self._cache)
