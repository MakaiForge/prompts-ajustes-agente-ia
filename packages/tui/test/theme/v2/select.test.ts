import { expect, test } from "bun:test"
import { selectTheme, selectThemeMode, supportsThemeMode, themeModes } from "@opencode/theme/tui"
import { getMakaiClassicTheme } from "../../../src/theme"

test("selects complete light and dark themes independently", () => {
  const light = selectTheme(getMakaiClassicTheme(), "light")
  const dark = selectTheme(getMakaiClassicTheme(), "dark")
  expect(selectTheme(getMakaiClassicTheme())).toEqual(light)
  expect(light.hue).toEqual(getMakaiClassicTheme().light.hue)
  expect(dark.text).toEqual(getMakaiClassicTheme().base.text)
  expect(dark.hue).toEqual(getMakaiClassicTheme().dark.hue)
  expect(selectThemeMode(getMakaiClassicTheme(), "dark")).toEqual({ theme: dark, mode: "dark" })
})

test("selects the available mode when the requested mode is missing", () => {
  const lightOnly = { base: getMakaiClassicTheme().base, light: getMakaiClassicTheme().light } as const
  const darkOnly = { base: getMakaiClassicTheme().base, dark: getMakaiClassicTheme().dark } as const

  expect(themeModes(lightOnly)).toEqual(["light"])
  expect(themeModes(darkOnly)).toEqual(["dark"])
  expect(supportsThemeMode(lightOnly, "light")).toBeTrue()
  expect(supportsThemeMode(lightOnly, "dark")).toBeFalse()
  expect(selectThemeMode(lightOnly, "dark")).toEqual({ theme: selectTheme(getMakaiClassicTheme(), "light"), mode: "light" })
  expect(selectThemeMode(darkOnly, "light")).toEqual({ theme: selectTheme(getMakaiClassicTheme(), "dark"), mode: "dark" })
})
