from __future__ import annotations

from makai.core.config import Config


class MakaiSDK:
    def __init__(self, config: Config) -> None:
        self.config = config

    def info(self) -> dict[str, str]:
        return {
            "base_url": self.config.base_url,
            "model": self.config.model,
            "theme": self.config.theme,
        }
