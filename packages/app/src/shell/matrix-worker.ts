/// <reference lib="webworker" />
import { createMatrixRain, MATRIX_COLORS, type MatrixColors, type MatrixRain } from "./matrix-rain"

type Start = { type: "start"; canvas: OffscreenCanvas; density: number; dpr: number; colors?: MatrixColors }
type Density = { type: "density"; density: number }
type Colors = { type: "colors"; colors: MatrixColors }
type Resize = { type: "resize"; width: number; height: number }

let rain: MatrixRain | undefined
let canvas: OffscreenCanvas | undefined
let density = 0
let dpr = 1
let colors: MatrixColors = MATRIX_COLORS

const loop = (now: number) => {
  rain?.render(now)
  requestAnimationFrame(loop)
}

self.onmessage = (event: MessageEvent<Start | Density | Colors | Resize>) => {
  const data = event.data
  if (data.type === "start") {
    canvas = data.canvas
    density = data.density
    dpr = data.dpr
    colors = data.colors ?? MATRIX_COLORS
    rain = createMatrixRain(data.canvas, density, dpr, colors)
    requestAnimationFrame(loop)
  } else if (data.type === "density" && canvas) {
    density = data.density
    rain = createMatrixRain(canvas, density, dpr, colors)
  } else if (data.type === "colors" && canvas) {
    colors = data.colors
    rain = createMatrixRain(canvas, density, dpr, colors)
  } else if (data.type === "resize" && canvas) {
    const width = data.width
    const height = data.height
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    rain?.resize(width, height)
  }
}
