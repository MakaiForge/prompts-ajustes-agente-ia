import { Schema } from "effect"
import { Rpc, RpcGroup } from "effect/rpc"
import { Transferable } from "effect/workers"

const ServerReadyData = Schema.Struct({
  url: Schema.String,
})

// The local OpenCode2API WebUI login, as saved by the CLI in connection.json.
const OpenCode2ApiCredentials = Schema.Struct({
  webui: Schema.String,
  username: Schema.String,
  password: Schema.optional(Schema.String),
})

// What the first-launch boot screen reports: bootstrap components and the files the gateway needs.
// Local wallpaper rotation: a folder of images, the interval and the bytes of one chosen image.
const WallpaperSettings = Schema.Struct({
  folder: Schema.optional(Schema.String),
  intervalMinutes: Schema.optional(Schema.Number),
})

const WallpaperImage = Schema.Struct({
  name: Schema.String,
  data: Transferable.Uint8Array,
})

const BootstrapStatus = Schema.Struct({
  dataHome: Schema.String,
  components: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      ok: Schema.Boolean,
      detail: Schema.optional(Schema.String),
    }),
  ),
  files: Schema.Struct({
    opencode2apiBin: Schema.Boolean,
    opencode2apiConfig: Schema.Boolean,
    opencode2apiConnection: Schema.Boolean,
  }),
  gatewayRunning: Schema.Boolean,
  allOk: Schema.Boolean,
})

export const AppAwaitInitialization = Rpc.make("AppAwaitInitialization", { success: ServerReadyData })

export const AppReconnectService = Rpc.make("AppReconnectService", { success: ServerReadyData })

// The renderer listens for DeepLinksOpened before it reports ready, and acknowledges each delivery once handled.
export const AppReadyDeepLinks = Rpc.make("AppReadyDeepLinks")

export const AppAcknowledgeDeepLinks = Rpc.make("AppAcknowledgeDeepLinks", {
  payload: { attempt: Schema.Number },
})

export const AppIsFirstLaunchOnboardingPending = Rpc.make("AppIsFirstLaunchOnboardingPending", {
  success: Schema.Boolean,
})

export const AppFinishFirstLaunchOnboarding = Rpc.make("AppFinishFirstLaunchOnboarding", {
  payload: { createDefaultProject: Schema.Boolean },
  success: Schema.NullOr(Schema.String),
})

export const AppCheckAppExists = Rpc.make("AppCheckAppExists", {
  payload: { appName: Schema.String },
  success: Schema.Boolean,
})

export const AppResolveAppPath = Rpc.make("AppResolveAppPath", {
  payload: { appName: Schema.String },
  success: Schema.NullOr(Schema.String),
})

export const AppSetBackgroundColor = Rpc.make("AppSetBackgroundColor", {
  payload: { color: Schema.String },
})

export const AppExportDebugLogs = Rpc.make("AppExportDebugLogs", { success: Schema.String })

export const AppSetForceFocus = Rpc.make("AppSetForceFocus", {
  payload: { enabled: Schema.Boolean },
})

export const AppRecordFatalRendererError = Rpc.make("AppRecordFatalRendererError", {
  payload: {
    error: Schema.Struct({
      error: Schema.String,
      url: Schema.String,
      version: Schema.optionalKey(Schema.String),
      platform: Schema.String,
      os: Schema.optionalKey(Schema.String),
    }),
  },
})

export const AppGetSpellcheckEnabled = Rpc.make("AppGetSpellcheckEnabled", { success: Schema.Boolean })

export const AppSetSpellcheckEnabled = Rpc.make("AppSetSpellcheckEnabled", {
  payload: { enabled: Schema.Boolean },
})

export const AppGetSmoothScrollingEnabled = Rpc.make("AppGetSmoothScrollingEnabled", { success: Schema.Boolean })

export const AppSetSmoothScrollingEnabled = Rpc.make("AppSetSmoothScrollingEnabled", {
  payload: { enabled: Schema.Boolean },
})

export const AppSetNativeTranslations = Rpc.make("AppSetNativeTranslations", {
  payload: { value: Schema.Unknown },
})

export const AppOpenCode2ApiCredentials = Rpc.make("AppOpenCode2ApiCredentials", {
  success: Schema.NullOr(OpenCode2ApiCredentials),
})

export const AppBootstrapStatus = Rpc.make("AppBootstrapStatus", { success: BootstrapStatus })

export const AppSetOpenCode2ApiPassword = Rpc.make("AppSetOpenCode2ApiPassword", {
  payload: { password: Schema.String },
})

export const AppWallpaperSettings = Rpc.make("AppWallpaperSettings", { success: WallpaperSettings })

export const AppSetWallpaperSettings = Rpc.make("AppSetWallpaperSettings", {
  payload: { folder: Schema.optional(Schema.String), intervalMinutes: Schema.optional(Schema.Number) },
})

export const AppNextWallpaper = Rpc.make("AppNextWallpaper", { success: Schema.NullOr(WallpaperImage) })

export const AppTranscribeAudio = Rpc.make("AppTranscribeAudio", {
  payload: { data: Transferable.Uint8Array, mime: Schema.String },
  success: Schema.NullOr(Schema.String),
})

export const AppSpeak = Rpc.make("AppSpeak", {
  payload: { text: Schema.String, voice: Schema.optional(Schema.String) },
  success: Schema.NullOr(Schema.String),
})

export const AppVoiceOptions = Rpc.make("AppVoiceOptions", {
  success: Schema.Struct({
    voices: Schema.Array(Schema.Struct({ id: Schema.String, label: Schema.String })),
    selected: Schema.String,
  }),
})

export const AppRelaunch = Rpc.make("AppRelaunch")

export const AppRpcs = RpcGroup.make(
  AppAwaitInitialization,
  AppReconnectService,
  AppReadyDeepLinks,
  AppAcknowledgeDeepLinks,
  AppIsFirstLaunchOnboardingPending,
  AppFinishFirstLaunchOnboarding,
  AppCheckAppExists,
  AppResolveAppPath,
  AppSetBackgroundColor,
  AppExportDebugLogs,
  AppSetForceFocus,
  AppGetSpellcheckEnabled,
  AppSetSpellcheckEnabled,
  AppGetSmoothScrollingEnabled,
  AppSetSmoothScrollingEnabled,
  AppRecordFatalRendererError,
  AppSetNativeTranslations,
  AppOpenCode2ApiCredentials,
  AppBootstrapStatus,
  AppSetOpenCode2ApiPassword,
  AppWallpaperSettings,
  AppSetWallpaperSettings,
  AppNextWallpaper,
  AppTranscribeAudio,
  AppSpeak,
  AppVoiceOptions,
  AppRelaunch,
)
