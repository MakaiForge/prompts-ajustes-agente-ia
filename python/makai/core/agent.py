from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any

from makai.core.config import Config
from makai.provider.base import Provider


def default_tools() -> list[dict[str, Any]]:
    return [
        {
            "type": "function",
            "function": {
                "name": "read_file",
                "description": "Read a UTF-8 text file",
                "parameters": {
                    "type": "object",
                    "properties": {"path": {"type": "string"}},
                    "required": ["path"],
                    "additionalProperties": False,
                },
            },
        }
    ]


def run_tool(name: str, arguments: str) -> str:
    try:
        args = json.loads(arguments or "{}")
        if name == "read_file":
            from pathlib import Path

            return Path(args["path"]).read_text(encoding="utf-8")
        return f"unknown tool: {name}"
    except Exception as exc:
        return f"tool error: {exc}"


@dataclass
class Agent:
    provider: Provider
    config: Config
    messages: list[dict[str, Any]] = field(default_factory=list)
    tools_enabled: bool = False

    def __post_init__(self) -> None:
        if self.config.system_prompt:
            self.messages.append({"role": "system", "content": self.config.system_prompt})

    def chat(self, user_input: str) -> str:
        self.messages.append({"role": "user", "content": user_input})
        for _ in range(8):
            kwargs: dict[str, Any] = {}
            if self.tools_enabled:
                kwargs["tools"] = default_tools()
                kwargs["tool_choice"] = "auto"
            response = self.provider.chat(self.messages, **kwargs)
            message = response.choices[0].message
            assistant = {"role": "assistant", "content": message.content or ""}

            if getattr(message, "tool_calls", None):
                assistant["tool_calls"] = [
                    {
                        "id": tc.id,
                        "type": "function",
                        "function": {"name": tc.function.name, "arguments": tc.function.arguments},
                    }
                    for tc in message.tool_calls
                ]
                self.messages.append(assistant)
                for tc in message.tool_calls:
                    result = run_tool(tc.function.name, tc.function.arguments)
                    self.messages.append({"role": "tool", "tool_call_id": tc.id, "content": result})
                continue

            self.messages.append(assistant)
            return message.content or ""
        return "tool loop limit reached"
