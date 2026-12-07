#!/usr/bin/env bun
/**
 * Cross-platform helper for installing optional audio/voice tooling.
 * This does not install provider API keys; it only helps with local deps.
 */
import { spawnSync } from "node:child_process"
import { platform } from "node:os"

function run(cmd: string, args: string[]) {
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" })
  if (r.status !== 0) process.exit(r.status ?? 1)
}

const os = platform()
if (os === "linux") {
  console.log("Linux: installing common audio deps via apt (requires sudo)...")
  run("sudo", ["apt-get", "update"])
  run("sudo", ["apt-get", "install", "-y", "ffmpeg", "portaudio19-dev", "pulseaudio-utils", "alsa-utils"])
} else if (os === "darwin") {
  console.log("macOS: installing ffmpeg via Homebrew...")
  run("brew", ["install", "ffmpeg"])
  console.log("Grant microphone access in System Settings > Privacy & Security > Microphone.")
} else if (os === "win32") {
  console.log("Windows: install ffmpeg via winget/choco/scoop and grant mic permission in Settings.")
  console.log("Example: winget install Gyan.FFmpeg")
} else {
  console.log(`Unsupported OS: ${os}. Install ffmpeg and ensure microphone/WebRTC support manually.`)
}
