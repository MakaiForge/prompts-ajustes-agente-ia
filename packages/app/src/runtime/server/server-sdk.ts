import { useServer } from "./current"

// Lives apart from `client` so `client` never imports `current` (and so `runtime`): the `runtime -> client -> current ->
// runtime` cycle is gone while every component still reads the SDK through one hook.
export const useServerSDK = () => {
  const server = useServer()

  return server.ctx.sdk
}
