import { createSignal } from "solid-js"
import { usePlatform } from "@/runtime/platform/platform"
import { useSettings } from "@/settings/model"
import { playSoundById } from "@/shell/notifications/sound"

// Dictation: record the microphone, transcribe with the local whisper engine and type the result into the
// editor. The state lives at module scope so the desktop toolbar and the touch bar share one recorder: a
// second MediaRecorder on the same device would fail while the first is still recording.
const [recording, setRecording] = createSignal(false)
const [transcribing, setTranscribing] = createSignal(false)
let recorder: MediaRecorder | undefined

/**
 * The dictation control's behaviour. The editor element is the app's single editable root; the
 * transcription is inserted there through the browser's own command so the composer's input handler
 * sees it as a normal edit (draft, undo and mention parsing all keep working).
 */
export function useDictation() {
  const platform = usePlatform()
  const settings = useSettings()

  const toggle = async () => {
    if (recording()) {
      recorder?.stop()

      return
    }

    if (!platform.transcribeAudio) return
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => undefined)
    if (!stream) return
    const chunks: BlobPart[] = []
    recorder = new MediaRecorder(stream)
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data)
    }
    recorder.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop())
      setRecording(false)
      setTranscribing(true)
      try {
        const blob = new Blob(chunks, { type: recorder?.mimeType || "audio/webm" })
        const text = await platform.transcribeAudio?.(await blob.arrayBuffer(), blob.type).catch(() => null)
        if (!text) return
        const target = document.querySelector<HTMLElement>('[contenteditable="true"]')
        target?.focus()
        document.execCommand("insertText", false, text)
      } finally {
        setTranscribing(false)
      }
    }
    recorder.start()
    setRecording(true)
    if (settings.sounds.dictateEnabled()) void playSoundById(settings.sounds.dictate())
  }

  return { recording, transcribing, toggle }
}
