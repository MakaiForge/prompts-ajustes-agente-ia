from dataclasses import dataclass, field
from pathlib import Path

@dataclass(frozen=True)
class AppConfig:
    config_dir: Path
    log_level: str = "INFO"
    max_retries: int = 3
    timeout_seconds: float = 30.0
    
    @classmethod
    def from_env(cls):
        return cls(
            config_dir=Path.home() / ".config" / "myapp",
            log_level=__import__("os", {}).environ.get("LOG_LEVEL", "INFO"),
        )
