from dataclasses import dataclass
import os

from dotenv import load_dotenv


@dataclass(slots=True)
class Config:
    base_url: str
    api_key: str
    model: str
    system_prompt: str
    theme: str


def load_config() -> Config:
    load_dotenv()
    return Config(
        base_url=os.getenv("MAKAI_BASE_URL", "http://127.0.0.1:8080/v1"),
        api_key=os.getenv("MAKAI_API_KEY", ""),
        model=os.getenv("MAKAI_MODEL", "deepseek-v4.1-flash-free"),
        system_prompt=os.getenv("MAKAI_SYSTEM_PROMPT", "You are Makai, a helpful coding assistant."),
        theme=os.getenv("MAKAI_THEME", "default"),
    )
