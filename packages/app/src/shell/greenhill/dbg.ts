import { levelPalette, paletteColor } from "./level"
for (let line = 0; line < 3; line++) {
  console.log("line", line, levelPalette.slice(line * 16, line * 16 + 16).map(w => w.toString(16).padStart(4, "0") + "=" + paletteColor(w)).join(" "))
}
