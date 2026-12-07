from __future__ import annotations

from makai.core.agent import Agent
from makai.core.config import load_config
from makai.provider.opencode2api import OpenCode2APIProvider
from makai.theme import get_theme


def main() -> None:
    config = load_config()
    theme = get_theme(config.theme)
    provider = OpenCode2APIProvider(config)
    agent = Agent(provider=provider, config=config)

    print(f"Makai [{theme.name}] -> {config.base_url} | model={config.model}")
    print("Digite 'sair' para encerrar.\n")

    while True:
        try:
            user_input = input("voce> ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if not user_input:
            continue
        if user_input.lower() in {"sair", "exit", "quit"}:
            break
        try:
            reply = agent.chat(user_input)
            print(f"\nmakai> {reply}\n")
        except Exception as exc:
            print(f"\nerro> {exc}\n")
