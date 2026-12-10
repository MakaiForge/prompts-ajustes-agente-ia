import type { CreativeLayer } from "./manifest"

type Handle = { dispose: () => void }

export async function renderWebGPU(root: HTMLElement, layer: CreativeLayer, signal: { paused: boolean }): Promise<Handle> {
  if (typeof navigator === "undefined" || !(navigator as any).gpu) throw new Error("webgpu-unavailable")
  const gpu = (navigator as any).gpu
  const adapter = await gpu.requestAdapter()
  if (!adapter) throw new Error("webgpu-no-adapter")
  const device = await adapter.requestDevice()
  const canvas = document.createElement("canvas")
  canvas.style.position = "absolute"; canvas.style.inset = "0"; canvas.style.width = "100%"; canvas.style.height = "100%"
  canvas.style.opacity = String(layer.opacity ?? 1)
  canvas.style.mixBlendMode = (layer.blend ?? "normal") as string
  root.appendChild(canvas)
  const ctx = canvas.getContext("webgpu") as any
  if (!ctx) { canvas.remove(); throw new Error("webgpu-context") }
  const format = gpu.getPreferredCanvasFormat()
  ctx.configure({ device, format, alphaMode: "premultiplied" })
  const code = String(layer.params?.wgsl ?? DEFAULT_WGSL)
  const module = device.createShaderModule({ code })
  const pipeline = device.createRenderPipeline({
    layout: "auto",
    vertex: { module, entryPoint: "vs" },
    fragment: { module, entryPoint: "fs", targets: [{ format }] },
    primitive: { topology: "triangle-list" },
  })
  const uBuf = device.createBuffer({ size: 16, usage: 0x40 | 0x8 }) // UNIFORM|COPY_DST
  const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: uBuf } }] })
  let raf = 0
  const start = performance.now()
  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const r = canvas.getBoundingClientRect()
    const w = Math.max(1, Math.floor(r.width * dpr))
    const h = Math.max(1, Math.floor(r.height * dpr))
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  }
  const draw = () => {
    raf = requestAnimationFrame(draw)
    if (signal.paused) return
    resize()
    const t = (performance.now() - start) / 1000
    device.queue.writeBuffer(uBuf, 0, new Float32Array([t, canvas.width, canvas.height, 0]))
    const enc = device.createCommandEncoder()
    const pass = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 0 } }] })
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, bind)
    pass.draw(6)
    pass.end()
    device.queue.submit([enc.finish()])
  }
  draw()
  return { dispose() { cancelAnimationFrame(raf); uBuf.destroy(); canvas.remove() } }
}

export const DEFAULT_WGSL = `
struct U { time: f32, w: f32, h: f32, _p: f32 };
@group(0) @binding(0) var<uniform> u: U;
struct V { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  var p = array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(-1,1),vec2f(1,-1),vec2f(1,1));
  var out: V; out.pos = vec4f(p[i],0,1); out.uv = p[i]*0.5+0.5; return out;
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  let uv = (v.uv - 0.5) * vec2f(u.w/u.h, 1.0);
  let d = length(uv);
  let n = sin(d*8.0 - u.time*1.5) + sin(atan2(uv.y,uv.x)*5.0 + u.time);
  let col = 0.5 + 0.5*cos(vec3f(0.0,2.0,4.0)+n+u.time*0.3);
  return vec4f(col * smoothstep(1.2,0.1,d), 1.0);
}`
