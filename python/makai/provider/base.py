from __future__ import annotations

from typing import Protocol, Any


class Provider(Protocol):
    name: str

    def chat(self, messages: list[dict[str, Any]], **kwargs: Any) -> Any: ...
