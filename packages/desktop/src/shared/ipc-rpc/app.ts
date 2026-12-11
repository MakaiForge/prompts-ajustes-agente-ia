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

const OpenCode2ApiDiagnosis = Schema.Struct({
  running: Schema.Boolean,
  api: Schema.String,
  listen: Schema.String,
  webui: Schema.optional(Schema.String),
  webuiRunning: Schema.Boolean,
  auth: Schema.String,
  models: Schema.Number,
  config: Schema.String,
  anonymous: Schema.Boolean,
  hasZenKey: Schema.Boolean,
  hasGoKey: Schema.Boolean,
  ok: Schema.optional(Schema.Boolean),
  restarted: Schema.optional(Schema.Boolean),
  error: Schema.optional(Schema.String),
})

// What the first-launch boot screen reports: bootstrap components and the files the gateway needs.
// Local wallpaper rotation: a folder of images, the interval and the bytes of one chosen image.
const WallpaperOrder = Schema.Literals(["random", "name", "animated-first"])

const WallpaperSettings = Schema.Struct({
  folder: Schema.optional(Schema.String),
  folders: Schema.optional(Schema.Array(Schema.String)),
  intervalMinutes: Schema.optional(Schema.Number),
  order: Schema.optional(WallpaperOrder),
})

const WallpaperImage = Schema.Struct({
  name: Schema.String,
  data: Transferable.Uint8Array,
})

const BootstrapProgress = Schema.Struct({
  type: Schema.optional(Schema.String),
  phase: Schema.optional(Schema.String),
  component: Schema.optional(Schema.String),
  status: Schema.optional(Schema.String),
  message: Schema.optional(Schema.String),
  current: Schema.optional(Schema.Number),
  total: Schema.optional(Schema.Number),
  percent: Schema.optional(Schema.Number),
  at: Schema.optional(Schema.String),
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
  progress: Schema.optional(BootstrapProgress),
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

export const AppOpenCode2ApiDiagnose = Rpc.make("AppOpenCode2ApiDiagnose", {
  success: Schema.NullOr(OpenCode2ApiDiagnosis),
})

export const AppOpenCode2ApiRecover = Rpc.make("AppOpenCode2ApiRecover", {
  success: Schema.NullOr(OpenCode2ApiDiagnosis),
})

// Runs the admin API through the CLI; secrets stay in the main process and the
// renderer only receives the already-masked snapshot.
export const AppOpenCode2ApiAdmin = Rpc.make("AppOpenCode2ApiAdmin", {
  payload: {
    verb: Schema.optional(Schema.String),
    password: Schema.optional(Schema.String),
    json: Schema.optional(Schema.Boolean),
    after: Schema.optional(Schema.String),
    limit: Schema.optional(Schema.String),
    url: Schema.optional(Schema.String),
    id: Schema.optional(Schema.String),
    name: Schema.optional(Schema.String),
    value: Schema.optional(Schema.String),
    enabled: Schema.optional(Schema.String),
    group: Schema.optional(Schema.String),
    model: Schema.optional(Schema.String),
    plan: Schema.optional(Schema.String),
    manual: Schema.optional(Schema.String),
    acknowledgePayg: Schema.optional(Schema.Boolean),
    organizationID: Schema.optional(Schema.String),
  },
  success: Schema.Unknown,
})

export const AppOpenCode2ApiIdleTime = Rpc.make("AppOpenCode2ApiIdleTime", {
  payload: { ms: Schema.optional(Schema.Number) },
  success: Schema.Unknown,
})

export const AppBootstrapStatus = Rpc.make("AppBootstrapStatus", { success: BootstrapStatus })

export const AppAgentLabStatus = Rpc.make("AppAgentLabStatus", {
  payload: { cwd: Schema.optional(Schema.String) },
  success: Schema.NullOr(Schema.Unknown),
})

export const AppDoctorStatus = Rpc.make("AppDoctorStatus", { success: Schema.NullOr(Schema.Unknown) })

export const AppUpdateCenterStatus = Rpc.make("AppUpdateCenterStatus", { success: Schema.NullOr(Schema.Unknown) })

export const AppUpdateCenterCheck = Rpc.make("AppUpdateCenterCheck", {
  payload: { url: Schema.optional(Schema.String) },
  success: Schema.NullOr(Schema.Unknown),
})

export const AppUpdateCenterApplyPack = Rpc.make("AppUpdateCenterApplyPack", {
  payload: { url: Schema.optional(Schema.String), target: Schema.optional(Schema.String), confirm: Schema.Boolean },
  success: Schema.NullOr(Schema.Unknown),
})

export const AppAgentLabFetch = Rpc.make("AppAgentLabFetch", {
  payload: { cwd: Schema.optional(Schema.String), remote: Schema.optional(Schema.String), confirm: Schema.Boolean },
  success: Schema.NullOr(Schema.Unknown),
})
export const AppAgentLabPull = Rpc.make("AppAgentLabPull", {
  payload: { cwd: Schema.optional(Schema.String), remote: Schema.optional(Schema.String), confirm: Schema.Boolean },
  success: Schema.NullOr(Schema.Unknown),
})
export const AppAgentLabPush = Rpc.make("AppAgentLabPush", {
  payload: { cwd: Schema.optional(Schema.String), remote: Schema.optional(Schema.String), confirm: Schema.Boolean, setUpstream: Schema.optional(Schema.Boolean) },
  success: Schema.NullOr(Schema.Unknown),
})

export const AppSetOpenCode2ApiPassword = Rpc.make("AppSetOpenCode2ApiPassword", {
  payload: { password: Schema.String },
})

// Read-only view of the local gateway: its config.json and the tail of its log, read from disk by main.
export const AppOpenCode2ApiSnapshot = Rpc.make("AppOpenCode2ApiSnapshot", {
  success: Schema.Struct({
    config: Schema.NullOr(Schema.Unknown),
    logs: Schema.Array(Schema.String),
  }),
})

export const AppWallpaperSettings = Rpc.make("AppWallpaperSettings", { success: WallpaperSettings })

export const AppSetWallpaperSettings = Rpc.make("AppSetWallpaperSettings", {
  payload: {
    folder: Schema.optional(Schema.String),
    folders: Schema.optional(Schema.Array(Schema.String)),
    intervalMinutes: Schema.optional(Schema.Number),
    order: Schema.optional(WallpaperOrder),
  },
})

export const AppNextWallpaper = Rpc.make("AppNextWallpaper", { success: Schema.NullOr(WallpaperImage) })

// Window opacity 0..100: below 100 the window is transparent so the desktop shows through
// (X11, Windows, macOS). The window is recreated to apply it, so the UI offers a restart.
export const AppWindowOpacity = Rpc.make("AppWindowOpacity", { success: Schema.Number })

export const AppSetWindowOpacity = Rpc.make("AppSetWindowOpacity", { payload: { value: Schema.Number } })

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
  AppOpenCode2ApiDiagnose,
  AppOpenCode2ApiRecover,
  AppOpenCode2ApiAdmin,
  AppBootstrapStatus,
  AppAgentLabStatus,
  AppDoctorStatus,
  AppUpdateCenterStatus,
  AppUpdateCenterCheck,
  AppUpdateCenterApplyPack,
  AppAgentLabFetch,
  AppAgentLabPull,
  AppAgentLabPush,
  AppSetOpenCode2ApiPassword,
  AppOpenCode2ApiSnapshot,
  AppWallpaperSettings,
  AppSetWallpaperSettings,
  AppNextWallpaper,
  AppWindowOpacity,
  AppSetWindowOpacity,
  AppTranscribeAudio,
  AppSpeak,
  AppVoiceOptions,
  AppRelaunch,
)
