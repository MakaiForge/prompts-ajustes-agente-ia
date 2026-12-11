import asyncio
import json

async def handle_client(reader, writer):
    try:
        data = await reader.readline()
        msg = json.loads(data.decode())
        result = process(msg)
        writer.write(json.dumps(result).encode() + b'\n')
        await writer.drain()
    except Exception as e:
        error = {"error": str(e)}
        writer.write(json.dumps(error).encode() + b'\n')
        await writer.drain()
    finally:
        writer.close()

async def main():
    server = await asyncio.start_server(handle_client, '127.0.0.1', 8765)
    async with server:
        await server.serve_forever()

asyncio.run(main())
