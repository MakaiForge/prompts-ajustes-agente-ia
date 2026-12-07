from __future__ import annotations

from dataclasses import dataclass, field
from typing import Callable, Any


@dataclass
class Plugin:
    name: str
    register: Callable[["PluginRegistry"], Any]


@dataclass
class PluginRegistry:
    plugins: dict[str, Plugin] = field(default_factory=dict)

    def register(self, plugin: Plugin) -> None:
        self.plugins[plugin.name] = plugin
        plugin.register(self)

    def get(self, name: str) -> Plugin | None:
        return self.plugins.get(name)

    def list(self) -> list[str]:
        return sorted(self.plugins.keys())
