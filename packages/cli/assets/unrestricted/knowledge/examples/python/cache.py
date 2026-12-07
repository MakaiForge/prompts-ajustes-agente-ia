from functools import lru_cache
from pathlib import Path

@lru_cache(maxsize=128)
def load_texture(path: str) -> bytes:
    return Path(path).read_bytes()

class TtlCache:
    def __init__(self, ttl_seconds: int):
        self._ttl = ttl_seconds
        self._store: dict[str, tuple[float, object]] = {}
    
    def get(self, key: str) -> object | None:
        if key in self._store:
            ts, val = self._store[key]
            if (self._ts() - ts) < self._ttl:
                return val
            del self._store[key]
        return None
    
    def set(self, key: str, value: object) -> None:
        self._store[key] = (self._ts(), value)
    
    def _ts(self) -> float:
        import time
        return time.time()
