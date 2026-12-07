from __future__ import annotations

from typing import Any

from openai import OpenAI

from makai.core.config import Config


class OpenCode2APIProvider:
    name = "opencode2api"

    def __init__(self, config: Config) -> None:
        if not config.api_key:
            raise ValueError("MAKAI_API_KEY is required")
        self.config = config
        self.client = OpenAI(base_url=config.base_url, api_key=config.api_key)

    def chat(self, messages: list[dict[str, Any]], **kwargs: Any):
        payload = {
            "model": self.config.model,
            "messages": messages,
        }
        payload.update(kwargs)
        return self.client.chat.completions.create(**payload)
