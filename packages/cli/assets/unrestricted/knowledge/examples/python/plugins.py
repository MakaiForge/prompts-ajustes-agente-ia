from importlib import import_module
from typing import Protocol

class Plugin(Protocol):
    def name(self) -> str: ...
    def activate(self) -> None: ...
    def deactivate(self) -> None: ...

def load_plugin(name: str) -> Plugin:
    module = import_module(f"plugins.{name}")
    return module.Plugin()

def discover_plugins(directory: str) -> list[str]:
    import os
    return [f[:-3] for f in os.listdir(directory) if f.endswith('.py')]
