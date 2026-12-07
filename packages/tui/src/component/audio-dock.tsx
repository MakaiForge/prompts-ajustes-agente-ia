import { Show, createMemo } from "solid-js"
import { useData } from "../context/data"
import { useTheme } from "../context/theme"
import { useToast } from "../ui/toast"
import { errorMessage } from "../util/error"
import { getPlayback, stopPlayback } from "../speech"
import { finishRecording, getActiveRecordingSession, getRecording } from "../transcribe"

/**
 * Barra fixa de áudio. Vive no rodapé do app (fora do transcript), então o
 * controle de parar continua acessível mesmo rolando o chat, trocando de aba
 * ou minimizando a janela.
 */
export function AudioDock() {
  const theme = useTheme()
  const toast = useToast()
  const data = useData()
  const playback = createMemo(() => getPlayback())
  const recordingSession = createMemo(() => getActiveRecordingSession())
  const recordingState = createMemo(() => {
    const sessionID = recordingSession()
    return sessionID ? getRecording(sessionID) : undefined
  })
  const recordingTitle = createMemo(() => {
    const sessionID = recordingSession()
    if (!sessionID) return undefined
    return data.session.get(sessionID)?.title ?? sessionID
  })
  const stopRecording = () => {
    const sessionID = recordingSession()
    if (!sessionID || recordingState()?.state !== "recording") return
    void finishRecording(sessionID).catch((error) =>
      toast.show({ message: errorMessage(error), variant: "error" }),
    )
  }
  return (
    <Show when={playback() || recordingSession()}>
      <box
        flexShrink={0}
        flexDirection="row"
        gap={2}
        paddingLeft={1}
        paddingRight={1}
        backgroundColor={theme.background.raised.base}
      >
        <Show when={playback()}>
          <box
            paddingLeft={1}
            paddingRight={1}
            backgroundColor={theme.background.raised.high}
            onMouseUp={() => stopPlayback()}
          >
            <text fg={theme.text.feedback.warning.base}>⏹ Parar áudio</text>
          </box>
        </Show>
        <Show when={recordingSession()}>
          <box
            paddingLeft={1}
            paddingRight={1}
            backgroundColor={theme.background.raised.high}
            onMouseUp={stopRecording}
          >
            <text
              fg={
                recordingState()?.state === "recording"
                  ? theme.text.feedback.warning.base
                  : theme.text.feedback.info.base
              }
            >
              {recordingState()?.state === "recording" ? "⏹ Parar gravação" : "… transcrevendo"}
              {recordingTitle() ? ` — ${recordingTitle()}` : ""}
            </text>
          </box>
        </Show>
      </box>
    </Show>
  )
}
