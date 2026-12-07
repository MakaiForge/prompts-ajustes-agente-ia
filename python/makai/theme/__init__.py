from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Theme:
    name: str
    primary: str
    accent: str
    background: str
    foreground: str


THEMES: dict[str, Theme] = {
    "default": Theme("default", "#7c3aed", "#22d3ee", "#0b1020", "#e5e7eb"),
    "light": Theme("light", "#2563eb", "#0891b2", "#ffffff", "#111827"),
}


def get_theme(name: str) -> Theme:
    return THEMES.get(name, THEMES["default"])
