import asyncio
import json

async def call(method: str, params: dict) -> dict:
    reader, writer = await asyncio.open_connection('127.0.0.1', 8765)
    msg = json.dumps({"method": method, "params": params})
    writer.write(msg.encode() + b'\n')
    await writer.drain()
    data = await reader.readline()
    writer.close()
    return json.loads(data.decode())
