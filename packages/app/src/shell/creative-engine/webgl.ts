import type { CreativeLayer } from "./manifest"

type Handle = { dispose: () => void }
const VS = `attribute vec2 p; void main(){ gl_Position=vec4(p,0.0,1.0); }`

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)
  if (!s) throw new Error("shader")
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const msg = gl.getShaderInfoLog(s) || "compile error"
    gl.deleteShader(s)
    throw new Error(msg)
  }
  return s
}

export function renderWebGL(root: HTMLElement, layer: CreativeLayer, signal: { paused: boolean }): Handle {
  const canvas = document.createElement("canvas")
  canvas.style.position = "absolute"
  canvas.style.inset = "0"
  canvas.style.width = "100%"
  canvas.style.height = "100%"
  canvas.style.opacity = String(layer.opacity ?? 1)
  canvas.style.mixBlendMode = (layer.blend ?? "normal") as string
  canvas.style.pointerEvents = layer.interactive ? "auto" : "none"
  root.appendChild(canvas)
  const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: false })
  if (!gl) {
    const fb = document.createElement("div")
    fb.style.position = "absolute"; fb.style.inset = "0"
    fb.style.background = String(layer.params?.fallbackColor ?? "radial-gradient(circle at 50% 40%, #3b1d5a, #090b16)")
    canvas.replaceWith(fb)
    return { dispose() { fb.remove() } }
  }
  const frag = String(layer.shader ?? layer.params?.fragment ?? DEFAULT_FRAG)
  let prog: WebGLProgram
  try {
    prog = gl.createProgram()!
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS))
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, frag))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || "link error")
  } catch (e) {
    console.error("[creative-engine:webgl]", e)
    canvas.remove()
    return { dispose() {} }
  }
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, "p")
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  const uTime = gl.getUniformLocation(prog, "u_time")
  const uRes = gl.getUniformLocation(prog, "u_resolution")
  let raf = 0
  const start = performance.now()
  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const r = canvas.getBoundingClientRect()
    const w = Math.max(1, Math.floor(r.width * dpr))
    const h = Math.max(1, Math.floor(r.height * dpr))
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0,0,w,h) }
  }
  const draw = () => {
    raf = requestAnimationFrame(draw)
    if (signal.paused) return
    resize()
    gl.useProgram(prog)
    gl.uniform1f(uTime, (performance.now() - start) / 1000)
    gl.uniform2f(uRes, canvas.width, canvas.height)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }
  draw()
  return { dispose() { cancelAnimationFrame(raf); gl.deleteProgram(prog); gl.deleteBuffer(buf); canvas.remove() } }
}

export const DEFAULT_FRAG = `#version 300 es
precision highp float;
uniform float u_time;
uniform vec2 u_resolution;
out vec4 outColor;
void main(){
  vec2 uv = (gl_FragCoord.xy / u_resolution.xy) * 2.0 - 1.0;
  uv.x *= u_resolution.x / u_resolution.y;
  float t = u_time * 0.25;
  float d = length(uv);
  float a = atan(uv.y, uv.x);
  float n = sin(d*6.0 - t*2.0) + sin(a*4.0 + t) + sin((uv.x+uv.y)*3.0 - t);
  vec3 col = 0.5 + 0.5*cos(vec3(0.0,2.0,4.0) + n + t);
  col *= smoothstep(1.4, 0.1, d);
  outColor = vec4(col, 1.0);
}`
