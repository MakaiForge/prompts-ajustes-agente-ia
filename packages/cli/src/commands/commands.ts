import { Argument, Flag, GlobalFlag } from "effect/cli"
import { Schema } from "effect"
import { CliFlag } from "../framework/flag"
import { Spec } from "../framework/spec"
import { parseServerURL } from "../services/service-urls"
import { Updater } from "../services/updater"

export const PrintLogs = GlobalFlag.Setting("print-logs")({
  flag: Flag.Boolean("print-logs").pipe(
    Flag.withDescription("Print logs to stderr (server logs require --standalone)"),
    Flag.withDefault(false),
  ),
})

export const Standalone = GlobalFlag.Setting("standalone")({
  flag: Flag.Boolean("standalone").pipe(
    Flag.withDescription("Run with a private server instead of the background service"),
    Flag.withDefault(false),
  ),
})

export const Server = GlobalFlag.Setting("server")({
  flag: Flag.String("server").pipe(
    Flag.withDescription("Connect to a server URL instead of the background service"),
    Flag.optional,
  ),
})

const ServerFlags = [Standalone, Server] as const

declare const OPENCODE_CLI_NAME: string | undefined

const ServerParams = {
  standalone: Standalone.flag,
  server: Server.flag,
}

const serverURLFlag = (description: string) =>
  Flag.String("url").pipe(
    Flag.withDescription(description),
    Flag.mapTryCatch(
      parseServerURL,
      () => "Expected an HTTP(S) server URL without credentials, query parameters, or a fragment",
    ),
    Flag.optional,
  )

const PermissionParams = {
  auto: Flag.Boolean("auto").pipe(
    Flag.withDescription("Auto-approve permissions that are not explicitly denied"),
    Flag.withDefault(false),
  ),
  yolo: Flag.Boolean("yolo").pipe(Flag.withDefault(false), Flag.withHidden),
  dangerouslySkipPermissions: Flag.Boolean("dangerously-skip-permissions").pipe(
    Flag.withDefault(false),
    Flag.withHidden,
  ),
}

const LoginParams = {
  target: Argument.String("target").pipe(
    Argument.withDescription("Integration ID, name, or well-known provider URL"),
    Argument.optional,
  ),
  method: Flag.String("method").pipe(Flag.withDescription("Authentication method ID"), Flag.optional),
  answer: Flag.String("answer").pipe(
    Flag.withDescription("Provider form answer (key=value; repeat for multiple fields)"),
    Flag.atMost(100),
  ),
}

const Root = Spec.make(typeof OPENCODE_CLI_NAME === "string" ? OPENCODE_CLI_NAME : "makai", {
  description: "Makai command line interface",
  params: {
    ...ServerParams,
    ...PermissionParams,
    directory: Argument.String("directory").pipe(
      Argument.withDescription("Directory to start Makai in"),
      Argument.optional,
    ),
    continue: Flag.Boolean("continue").pipe(
      Flag.withAlias("c"),
      Flag.withDescription("Continue the last session"),
      Flag.withDefault(false),
    ),
    session: Flag.String("session").pipe(
      Flag.withAlias("s"),
      Flag.withDescription("Session ID to continue, or to create if it does not exist"),
      Flag.optional,
    ),
    prompt: Flag.String("prompt").pipe(Flag.withDescription("Prompt to use"), Flag.optional),
  },
  commands: [
    Spec.make("upgrade", {
      description: "Upgrade Makai to the latest or a specific version",
      aliases: ["update"],
      params: {
        target: Argument.String("target").pipe(
          Argument.withDescription("Version to upgrade to (with or without a leading v)"),
          Argument.optional,
        ),
        method: Flag.Literals("method", Updater.methods).pipe(
          Flag.withAlias("m"),
          Flag.withDescription("Installation method to use"),
          Flag.optional,
        ),
      },
    }),
    Spec.make("uninstall", {
      description: "Uninstall Makai, keeping session data, configuration, and state",
      params: {
        dryRun: Flag.Boolean("dry-run").pipe(
          Flag.withDescription("Show what would be removed without removing"),
          Flag.withDefault(false),
        ),
        force: Flag.Boolean("force").pipe(
          Flag.withAlias("f"),
          Flag.withDescription("Skip confirmation prompts"),
          Flag.withDefault(false),
        ),
      },
    }),
    Spec.make("doctor", {
      description: "Check Makai installation, components, MCP, opencode2api and audio health",
      params: {
        json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
      },
    }),
    Spec.make("bootstrap", {
      description: "Install or repair Makai managed components",
      commands: [
        Spec.make("run", {
          description: "Run bootstrap installation/repair",
          params: {
            force: Flag.Boolean("force").pipe(Flag.withAlias("f"), Flag.withDescription("Reinstall components even if already ok"), Flag.withDefault(false)),
          },
        }),
        Spec.make("status", {
          description: "Show bootstrap/component state",
          params: {
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("python", {
          description: "Prepare/verify MCP Python 3.10 runtime (uv-managed, no system Python)",
        }),
        Spec.make("external", {
          description: "Plan/validate/install external dependencies (Categoria B) from local manifests/index",
          params: {
            action: Flag.Literals("action", ["plan", "validate", "install"] as const).pipe(Flag.withDescription("Action"), Flag.withDefault("plan")),
            dryRun: Flag.Boolean("dry-run").pipe(Flag.withDescription("Do not download/install, only show plan"), Flag.withDefault(true)),
            force: Flag.Boolean("force").pipe(Flag.withAlias("f"), Flag.withDescription("Force reinstall selected deps"), Flag.withDefault(false)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
            ids: Flag.String("ids").pipe(Flag.withDescription("Comma-separated dependency ids"), Flag.optional),
          },
        }),
        Spec.make("release", {
          description: "Plan/select/validate/publish Makai release package by OS+distro+arch",
          params: {
            action: Flag.Literals("action", ["plan", "validate", "install", "publish-plan", "publish"] as const).pipe(Flag.withDescription("Action"), Flag.withDefault("plan")),
            source: Flag.String("source").pipe(Flag.withDescription("Release index source (local path or https URL)"), Flag.optional),
            packageFile: Flag.String("package-file").pipe(Flag.withDescription("Local release ZIP for install/verify (no network)"), Flag.optional),
            signatureFile: Flag.String("signature-file").pipe(Flag.withDescription("Local signature file for verification"), Flag.optional),
            publicKeyFile: Flag.String("public-key-file").pipe(Flag.withDescription("Local public key file for signature verification"), Flag.optional),
            repo: Flag.String("repo").pipe(Flag.withDescription("GitHub repo owner/name for publish (default from release index)"), Flag.optional),
            tag: Flag.String("tag").pipe(Flag.withDescription("Release tag for publish"), Flag.optional),
            allowPublish: Flag.Boolean("allow-publish").pipe(Flag.withDescription("Actually publish via authenticated gh (default: blocked dry-run)"), Flag.withDefault(false)),
            dryRun: Flag.Boolean("dry-run").pipe(Flag.withDescription("Do not extract/install, only verify/plan"), Flag.withDefault(true)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("fingerprint", {
          description: "List/show/compare bootstrap fingerprints (diagnóstico local, sem segredos)",
          params: {
            id: Flag.String("id").pipe(Flag.withDescription("Fingerprint id"), Flag.optional),
            compare: Flag.String("compare").pipe(Flag.withDescription("Compare with another fingerprint id"), Flag.optional),
            limit: Flag.String("limit").pipe(Flag.withDescription("Max items"), Flag.optional),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
            summary: Flag.Boolean("summary").pipe(Flag.withDescription("Show summary only"), Flag.withDefault(false)),
          },
        }),
        Spec.make("ui", {
          description: "Show Bootstrap TUI status/dashboard (real local state)",
          params: {
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
      ],
    }),
    Spec.make("agent-lab", {
      description: "Inspect/manage local Agent Lab repository state (safe, local-first)",
      commands: [
        Spec.make("status", {
          description: "Show local git/config knowledge status (read-only)",
          params: {
            cwd: Flag.String("cwd").pipe(Flag.withDescription("Repository path (default: current working directory)"), Flag.optional),
            log: Flag.Boolean("log").pipe(Flag.withDescription("Include recent git log (read-only)"), Flag.withDefault(false)),
            diff: Flag.Boolean("diff").pipe(Flag.withDescription("Include git diff --stat (read-only)"), Flag.withDefault(false)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("branch-create", {
          description: "Create a local git branch (requires --confirm; no push)",
          params: {
            name: Argument.String("name").pipe(Argument.withDescription("New branch name")),
            cwd: Flag.String("cwd").pipe(Flag.withDescription("Repository path (default: current working directory)"), Flag.optional),
            confirm: Flag.Boolean("confirm").pipe(Flag.withDescription("Confirm local write operation"), Flag.withDefault(false)),
            checkout: Flag.Boolean("checkout").pipe(Flag.withDescription("Checkout the new branch after creation"), Flag.withDefault(false)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("commit", {
          description: "Create a local git commit (requires --confirm; no push; no amend)",
          params: {
            message: Argument.String("message").pipe(Argument.withDescription("Commit message")),
            cwd: Flag.String("cwd").pipe(Flag.withDescription("Repository path (default: current working directory)"), Flag.optional),
            confirm: Flag.Boolean("confirm").pipe(Flag.withDescription("Confirm local write operation"), Flag.withDefault(false)),
            all: Flag.Boolean("all").pipe(Flag.withDescription("Stage tracked modified/deleted files (-a); explicit opt-in"), Flag.withDefault(false)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("init", {
          description: "Initialize a local git repository (requires --confirm; no remote)",
          params: {
            cwd: Flag.String("cwd").pipe(Flag.withDescription("Repository path (default: current working directory)"), Flag.optional),
            confirm: Flag.Boolean("confirm").pipe(Flag.withDescription("Confirm local write operation"), Flag.withDefault(false)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("remote-add", {
          description: "Add a git remote (requires --confirm; no push)",
          params: {
            name: Argument.String("name").pipe(Argument.withDescription("Remote name (ex: origin)")),
            url: Argument.String("url").pipe(Argument.withDescription("Remote URL (https://, git@github.com:, ssh://, file://)")),
            cwd: Flag.String("cwd").pipe(Flag.withDescription("Repository path (default: current working directory)"), Flag.optional),
            confirm: Flag.Boolean("confirm").pipe(Flag.withDescription("Confirm local write operation"), Flag.withDefault(false)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("remote-set-url", {
          description: "Set a git remote URL (requires --confirm)",
          params: {
            name: Argument.String("name").pipe(Argument.withDescription("Remote name (ex: origin)")),
            url: Argument.String("url").pipe(Argument.withDescription("Remote URL (https://, git@github.com:, ssh://, file://)")),
            cwd: Flag.String("cwd").pipe(Flag.withDescription("Repository path (default: current working directory)"), Flag.optional),
            confirm: Flag.Boolean("confirm").pipe(Flag.withDescription("Confirm local write operation"), Flag.withDefault(false)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("fetch", {
          description: "Fetch remote (requires --confirm)",
          params: {
            remote: Argument.String("remote").pipe(Argument.withDescription("Remote name"), Argument.optional),
            cwd: Flag.String("cwd").pipe(Flag.withDescription("Repository path (default: current working directory)"), Flag.optional),
            confirm: Flag.Boolean("confirm").pipe(Flag.withDescription("Confirm network operation"), Flag.withDefault(false)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("pull", {
          description: "Pull ff-only (requires --confirm; blocks on dirty/conflicts)",
          params: {
            remote: Argument.String("remote").pipe(Argument.withDescription("Remote name"), Argument.optional),
            cwd: Flag.String("cwd").pipe(Flag.withDescription("Repository path (default: current working directory)"), Flag.optional),
            confirm: Flag.Boolean("confirm").pipe(Flag.withDescription("Confirm network/write operation"), Flag.withDefault(false)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("push", {
          description: "Push current branch (requires --confirm; no force)",
          params: {
            remote: Argument.String("remote").pipe(Argument.withDescription("Remote name"), Argument.optional),
            cwd: Flag.String("cwd").pipe(Flag.withDescription("Repository path (default: current working directory)"), Flag.optional),
            confirm: Flag.Boolean("confirm").pipe(Flag.withDescription("Confirm network operation"), Flag.withDefault(false)),
            setUpstream: Flag.Boolean("set-upstream").pipe(Flag.withDescription("Set upstream (-u)"), Flag.withDefault(false)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
      ],
    }),
    Spec.make("update-center", {
      description: "Check/download/apply updates from a manifest (apply requires --confirm)",
      commands: [
        Spec.make("validate-manifest", {
          description: "Validate a local release manifest file",
          params: {
            file: Argument.String("file").pipe(Argument.withDescription("Path to manifest JSON")),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("check", {
          description: "Check manifest against current version/os/arch (read-only; no install)",
          params: {
            file: Argument.String("file").pipe(Argument.withDescription("Path to manifest JSON"), Argument.optional),
            url: Flag.String("url").pipe(Flag.withDescription("Manifest URL (https/file). If omitted, uses config/env/default"), Flag.optional),
            current: Flag.String("current").pipe(Flag.withDescription("Current version (default: OPENCODE_VERSION)"), Flag.optional),
            os: Flag.Literals("os", ["linux", "windows", "macos"] as const).pipe(Flag.withDescription("Target OS"), Flag.optional),
            arch: Flag.Literals("arch", ["x64", "arm64"] as const).pipe(Flag.withDescription("Target arch"), Flag.optional),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("status", {
          description: "Show last applied update state (read-only)",
          params: {
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("download", {
          description: "Download and verify artifact (sha256/size) without applying",
          params: {
            file: Argument.String("file").pipe(Argument.withDescription("Path to manifest JSON"), Argument.optional),
            url: Flag.String("url").pipe(Flag.withDescription("Manifest URL (https/file). If omitted, uses MAKAI_UPDATE_MANIFEST_URL when set"), Flag.optional),
            os: Flag.Literals("os", ["linux", "windows", "macos"] as const).pipe(Flag.withDescription("Target OS"), Flag.optional),
            arch: Flag.Literals("arch", ["x64", "arm64"] as const).pipe(Flag.withDescription("Target arch"), Flag.optional),
            artifact: Flag.String("artifact").pipe(Flag.withDescription("Artifact id"), Flag.optional),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("apply", {
          description: "Download, verify, backup and apply update (requires --confirm)",
          params: {
            file: Argument.String("file").pipe(Argument.withDescription("Path to manifest JSON"), Argument.optional),
            url: Flag.String("url").pipe(Flag.withDescription("Manifest URL (https/file). If omitted, uses MAKAI_UPDATE_MANIFEST_URL when set"), Flag.optional),
            os: Flag.Literals("os", ["linux", "windows", "macos"] as const).pipe(Flag.withDescription("Target OS"), Flag.optional),
            arch: Flag.Literals("arch", ["x64", "arm64"] as const).pipe(Flag.withDescription("Target arch"), Flag.optional),
            artifact: Flag.String("artifact").pipe(Flag.withDescription("Artifact id"), Flag.optional),
            target: Flag.String("target").pipe(Flag.withDescription("Target dir/file to apply"), Flag.optional),
            confirm: Flag.Boolean("confirm").pipe(Flag.withDescription("Confirm apply (required)"), Flag.withDefault(false)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("rollback", {
          description: "Rollback last applied update (requires --confirm)",
          params: {
            confirm: Flag.Boolean("confirm").pipe(Flag.withDescription("Confirm rollback (required)"), Flag.withDefault(false)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("sync", {
          description: "Check/apply update using configured manifest URL/target (apply requires --confirm)",
          params: {
            url: Flag.String("url").pipe(Flag.withDescription("Manifest URL/file (overrides config/env)"), Flag.optional),
            target: Flag.String("target").pipe(Flag.withDescription("Target dir/file (overrides config/env)"), Flag.optional),
            confirm: Flag.Boolean("confirm").pipe(Flag.withDescription("Apply if update available (required for apply)"), Flag.withDefault(false)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("apply-pack", {
          description: "Download and apply prompts/agents/knowledge pack selectively into config dir (backup; requires --confirm)",
          params: {
            url: Flag.String("url").pipe(Flag.withDescription("Manifest URL/file (overrides config/env)"), Flag.optional),
            target: Flag.String("target").pipe(Flag.withDescription("Config target dir (default: ~/.config/makai)"), Flag.optional),
            artifact: Flag.String("artifact").pipe(Flag.withDescription("Artifact id"), Flag.optional),
            os: Flag.Literals("os", ["linux", "windows", "macos"] as const).pipe(Flag.withDescription("Target OS"), Flag.optional),
            arch: Flag.Literals("arch", ["x64", "arm64"] as const).pipe(Flag.withDescription("Target arch"), Flag.optional),
            confirm: Flag.Boolean("confirm").pipe(Flag.withDescription("Confirm apply (required)"), Flag.withDefault(false)),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("config", {
          description: "Show/set update-center config (manifestUrl/target/channel/autoSync)",
          params: {
            manifestUrl: Flag.String("manifest-url").pipe(Flag.withDescription("Manifest URL/file"), Flag.optional),
            target: Flag.String("target").pipe(Flag.withDescription("Default apply target"), Flag.optional),
            channel: Flag.Literals("channel", ["stable","beta","dev"] as const).pipe(Flag.withDescription("Channel"), Flag.optional),
            autoSync: Flag.Literals("auto-sync", ["manual","startup"] as const).pipe(Flag.withDescription("Auto sync policy"), Flag.optional),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Output JSON"), Flag.withDefault(false)),
          },
        }),
      ],
    }),
    Spec.make("opencode2api", {
      description: "Manage the local OpenCode2API gateway",
      aliases: ["2api"],
      commands: [
        Spec.make("start", {
          description: "Start the gateway under the auto-restart supervisor",
        }),
        Spec.make("stop", {
          description: "Stop the supervisor and the gateway",
        }),
        Spec.make("restart", {
          description: "Restart the gateway under the supervisor",
        }),
        Spec.make("status", {
          description: "Show supervisor, gateway and listening state",
        }),
        Spec.make("diagnose", {
          description: "Diagnose OpenCode2API (ports, auth, models, keys/anon status)",
          aliases: ["diagnostics"],
        }),
        Spec.make("recover", {
          description: "Check health and auto-restart OpenCode2API if unhealthy",
        }),
        Spec.make("version", {
          description: "Show the OpenCode2API binary version and service paths",
        }),
        Spec.make("logs", {
          description: "Show recent OpenCode2API gateway logs",
          params: {
            lines: Flag.String("lines").pipe(Flag.withAlias("n"), Flag.withDescription("Number of lines"), Flag.optional),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Print raw JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("idle-time", {
          description: "Get or set the per-conversation idle timer (default 3m; off disables)",
          params: {
            value: Argument.String("value").pipe(
              Argument.withDescription("Value: status | off | <ms|s|m|h> (e.g. 3m)"),
              Argument.optional,
            ),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Print raw JSON"), Flag.withDefault(false)),
          },
        }),
        Spec.make("setup", {
          description: "Configuração interativa do 2API (chave OpenCode + senha WebUI + config Makai)",
          params: {
            force: Flag.Boolean("force").pipe(
              Flag.withAlias("f"),
              Flag.withDescription("Refazer configuração mesmo se já estiver pronta"),
              Flag.withDefault(false),
            ),
          },
        }),
        Spec.make("setup-key", {
          description: "Configure Zen/Go API key for OpenCode2API (reduces anonymous 429 limits)",
          params: {
            provider: Flag.String("provider").pipe(
              Flag.withDescription("Upstream provider: zen or go"),
              Flag.withDefault("zen"),
            ),
            key: Flag.String("key").pipe(
              Flag.withDescription("API key (if omitted, prompts interactively with hidden input)"),
              Flag.optional,
            ),
            open: Flag.Boolean("open").pipe(
              Flag.withDescription("Open provider key page in browser before prompting"),
              Flag.withDefault(true),
            ),
            restart: Flag.Boolean("restart").pipe(
              Flag.withDescription("Restart gateway after saving key"),
              Flag.withDefault(false),
            ),
          },
        }),
        Spec.make("password", {
          description: "Show or set the WebUI administrator password",
          params: {
            set: Flag.String("set").pipe(
              Flag.withDescription("New WebUI password (at least 10 characters); restarts the gateway"),
              Flag.optional,
            ),
          },
        }),
        Spec.make("admin", {
          description: "Query and manage the running gateway through its admin API (session stays in the CLI)",
          params: {
            verb: Argument.String("verb").pipe(
              Argument.withDescription(
                "snapshot | login | logout | session | config | config-set | reveal | account | monitor | logs | quotas | rotation | rotation-set | rotation-select | keys | keys-create | keys-update | keys-delete | models | models-probe | models-restore | models-manual | debug-models | debug-inference | oauth-status | oauth-start | oauth-poll | oauth-cancel | oauth-disconnect | reload | proxy-check",
              ),
              Argument.optional,
            ),
            password: Flag.String("password").pipe(
              Flag.withDescription("WebUI password (only needed to open a session; never shown in the UI)"),
              Flag.optional,
            ),
            username: Flag.String("username").pipe(Flag.withDescription("WebUI username"), Flag.optional),
            json: Flag.Boolean("json").pipe(Flag.withDescription("Print raw JSON"), Flag.withDefault(false)),
            after: Flag.String("after").pipe(Flag.withDescription("Logs: return events after this sequence"), Flag.optional),
            limit: Flag.String("limit").pipe(Flag.withDescription("Logs: maximum events"), Flag.optional),
            url: Flag.String("url").pipe(Flag.withDescription("proxy-check: proxy URL to test"), Flag.optional),
            file: Flag.String("file").pipe(
              Flag.withDescription("config-set | rotation-set | account: path to a JSON request body (or - for stdin)"),
              Flag.optional,
            ),
            id: Flag.String("id").pipe(Flag.withDescription("keys-update | keys-delete | oauth-poll: target id"), Flag.optional),
            name: Flag.String("name").pipe(Flag.withDescription("keys-create | keys-update: key name"), Flag.optional),
            value: Flag.String("value").pipe(Flag.withDescription("keys-create: explicit key value (omit to generate)"), Flag.optional),
            enabled: Flag.String("enabled").pipe(Flag.withDescription("keys-update: true|false"), Flag.optional),
            group: Flag.String("group").pipe(Flag.withDescription("rotation-select: group (sota|sweet)"), Flag.optional),
            model: Flag.String("model").pipe(
              Flag.withDescription("rotation-select | models-restore | models-manual: model id"),
              Flag.optional,
            ),
            plan: Flag.String("plan").pipe(Flag.withDescription("oauth-*: zen|go"), Flag.optional),
            manual: Flag.String("manual").pipe(Flag.withDescription("models-manual: true|false"), Flag.optional),
            acknowledgePayg: Flag.Boolean("acknowledge-payg").pipe(
              Flag.withDescription("oauth-start zen: acknowledge pay-as-you-go billing"),
              Flag.withDefault(false),
            ),
            organizationID: Flag.String("organization-id").pipe(
              Flag.withDescription("oauth-poll: organization id when the provider asks"),
              Flag.optional,
            ),
            revealPassword: Flag.String("reveal-password").pipe(
              Flag.withDescription("reveal: current WebUI password (secrets print once, never stored)"),
              Flag.optional,
            ),
            currentPassword: Flag.String("current-password").pipe(
              Flag.withDescription("account: current WebUI password"),
              Flag.optional,
            ),
            newPassword: Flag.String("new-password").pipe(
              Flag.withDescription("account: new WebUI password"),
              Flag.optional,
            ),
          },
        }),
      ],
    }),
    Spec.make("audio", {
      description: "Audio/voice diagnostics and components",
      commands: [
        Spec.make("doctor", {
          description: "Check audio playback/capture/runtime availability",
        }),
        Spec.make("install", {
          description: "Install offline audio engines (Piper TTS + whisper.cpp STT)",
          params: {
            mic: Flag.String("mic").pipe(Flag.withDescription("Default microphone device number"), Flag.optional),
          },
        }),
      ],
    }),
    Spec.make("acp", {
      description: "Start an Agent Client Protocol server",
      params: {
        login: Flag.Boolean("login").pipe(
          Flag.withDescription("Run auth login instead of starting the server"),
          Flag.withDefault(false),
        ),
      },
    }),
    Spec.make("api", {
      description: "Make a request to the running server",
      globalFlags: ServerFlags,
      params: {
        request: Argument.String("operation | method path").pipe(
          Argument.withDescription("OpenAPI operation ID, or an HTTP method followed by a path"),
          Argument.variadic({ min: 1, max: 2 }),
        ),
        data: Flag.String("data").pipe(Flag.withAlias("d"), Flag.withDescription("Request body"), Flag.optional),
        header: Flag.String("header").pipe(
          Flag.withAlias("H"),
          Flag.withDescription("Request header in name:value form"),
          Flag.atMost(100),
        ),
        param: Flag.KeyValuePair("param").pipe(Flag.withDescription("OpenAPI path or query parameter"), Flag.optional),
      },
    }),
    Spec.make("debug", {
      description: "Debugging and troubleshooting tools",
      commands: [
        Spec.make("agents", { description: "List all agents", globalFlags: ServerFlags }),
        Spec.make("config", { description: "List configuration sources", globalFlags: ServerFlags }),
        Spec.make("heap-dump", {
          description: "Write a heap snapshot of the running server and print its path",
          globalFlags: [Server],
          params: {
            directory: Flag.String("directory").pipe(
              Flag.withDescription("Directory to write the snapshot into instead of the server's log directory"),
              Flag.optional,
            ),
          },
        }),
        Spec.make("paths", {
          description: "Show global paths (data, config, cache, state)",
          params: {
            name: Argument.Literals("name", [
              "db",
              "home",
              "data",
              "config",
              "cache",
              "state",
              "tmp",
              "bin",
              "log",
              "repos",
            ]).pipe(
              Argument.withDescription(
                "Print only one path: db, home, data, config, cache, state, tmp, bin, log, repos",
              ),
              Argument.optional,
            ),
          },
        }),
      ],
    }),
    Spec.make("auth", {
      description: "manage integrations and credentials",
      globalFlags: ServerFlags,
      commands: [
        Spec.make("list", {
          description: "list integrations and credentials",
          params: {
            format: Flag.Literals("format", ["default", "json"]).pipe(
              Flag.withDescription("Output format"),
              Flag.withDefault("default"),
            ),
          },
        }),
        Spec.make("login", {
          description: "connect an integration",
          params: LoginParams,
        }),
        Spec.make("logout", {
          description: "log out of a saved account",
          params: {
            target: Argument.String("target").pipe(
              Argument.withDescription("Integration ID or name"),
              Argument.optional,
            ),
            credential: Argument.String("credential").pipe(
              Argument.withDescription("Credential ID or label (opens an account picker when omitted)"),
              Argument.optional,
            ),
          },
        }),
        Spec.make("export", {
          description: "print stored credentials, including secrets, as JSON",
          params: {
            target: Argument.String("target").pipe(
              Argument.withDescription("Integration ID or name (exports every integration when omitted)"),
              Argument.optional,
            ),
          },
        }),
        Spec.make("import", {
          description: "import credentials exported by auth export",
          params: {
            file: Argument.String("file").pipe(
              Argument.withDescription("JSON file to import (reads stdin when omitted)"),
              Argument.optional,
            ),
          },
        }),
        Spec.make("switch", {
          description: "switch the active account for an integration",
          params: {
            target: Argument.String("target").pipe(
              Argument.withDescription("Integration ID or name"),
              Argument.optional,
            ),
            credential: Argument.String("credential").pipe(
              Argument.withDescription("Credential ID or label (opens an account picker when omitted)"),
              Argument.optional,
            ),
          },
        }),
      ],
    }),
    Spec.make("login", {
      description: "Connect an integration (alias for auth login)",
      hidden: true,
      globalFlags: ServerFlags,
      params: LoginParams,
    }),
    Spec.make("mcp", {
      description: "Manage MCP (Model Context Protocol) servers",
      commands: [
        Spec.make("list", {
          description: "List configured MCP servers and their status",
          globalFlags: ServerFlags,
        }),
        Spec.make("status", {
          description: "Show MCP server status (alias for list)",
          globalFlags: ServerFlags,
        }),
        Spec.make("add", {
          description: "Add an MCP server to your configuration",
          params: {
            name: Argument.String("name").pipe(Argument.withDescription("Name of the MCP server")),
            command: Argument.String("command").pipe(
              Argument.withDescription("Command and arguments for a local server, passed after --"),
              Argument.variadic({ min: 0 }),
            ),
            url: Flag.String("url").pipe(Flag.withDescription("URL for a remote MCP server"), Flag.optional),
            header: Flag.KeyValuePair("header").pipe(
              Flag.withDescription("HTTP header for a remote server, as name=value"),
              Flag.optional,
            ),
            env: Flag.KeyValuePair("env").pipe(
              Flag.withDescription("Environment variable for a local server, as name=value"),
              Flag.optional,
            ),
            global: Flag.Boolean("global").pipe(
              Flag.withDescription("Write to the global config instead of the project config"),
              Flag.withDefault(false),
            ),
          },
        }),
        Spec.make("auth", {
          description: "Authenticate with an OAuth-capable remote MCP server",
          globalFlags: ServerFlags,
          params: {
            name: Argument.String("name").pipe(Argument.withDescription("Name of the MCP server"), Argument.optional),
          },
        }),
        Spec.make("logout", {
          description: "Remove stored OAuth credentials for an MCP server",
          globalFlags: ServerFlags,
          params: { name: Argument.String("name").pipe(Argument.withDescription("Name of the MCP server")) },
        }),
        Spec.make("doctor", {
          description: "Check MCP/catalog/bootstrap component health",
          globalFlags: ServerFlags,
        }),
        Spec.make("logs", {
          description: "Show logs for a managed MCP/service",
          params: { name: Argument.String("name").pipe(Argument.withDescription("Component/service name (e.g. opencode2api)")) },
        }),
      ],
    }),
    Spec.make("plugin", {
      description: "Manage plugins",
      commands: [
        Spec.make("list", {
          description: "List plugins",
          globalFlags: ServerFlags,
          params: {
            builtin: Flag.Boolean("builtin").pipe(
              Flag.withDescription("Include built-in server plugins"),
              Flag.withDefault(false),
            ),
          },
        }),
        Spec.make("add", {
          description: "Install a plugin and add it to the global configuration",
          params: {
            package: Argument.String("package").pipe(Argument.withDescription("npm registry or Git package specifier")),
          },
        }),
        Spec.make("check", {
          description: "Check package plugins for updates",
          globalFlags: ServerFlags,
          params: {
            target: Argument.String("target").pipe(
              Argument.withDescription("Configured package target"),
              Argument.optional,
            ),
          },
        }),
        Spec.make("update", {
          description: "Update package plugins",
          globalFlags: ServerFlags,
          params: {
            target: Argument.String("target").pipe(
              Argument.withDescription("Configured package target; omit to update all outdated plugins"),
              Argument.optional,
            ),
          },
        }),
        Spec.make("remove", {
          description: "Remove a plugin from global configuration",
          params: {
            package: Argument.String("package").pipe(Argument.withDescription("configured package specifier")),
          },
        }),
      ],
    }),
    Spec.make("models", {
      description: "List all available models",
      globalFlags: ServerFlags,
    }),
    Spec.make("stats", {
      description: "Show shareable usage statistics",
      globalFlags: ServerFlags,
      params: {
        days: Flag.Int("days").pipe(
          Flag.withSchema(Schema.Int.check(Schema.isGreaterThanOrEqualTo(0))),
          Flag.withDescription("Show the last N days; 0 means today"),
          Flag.optional,
        ),
        year: Flag.Int("year").pipe(
          Flag.withSchema(Schema.Int.check(Schema.isBetween({ minimum: 1970, maximum: 9_999 }))),
          Flag.withDescription("Show a calendar year"),
          Flag.optional,
        ),
        all: Flag.Boolean("all").pipe(Flag.withDescription("Show lifetime statistics"), Flag.withDefault(false)),
        project: Flag.String("project").pipe(
          Flag.withDescription('Filter by project ID, or use "." for the current project'),
          Flag.optional,
        ),
        models: Flag.Boolean("models").pipe(Flag.withDescription("Show model usage"), Flag.withDefault(false)),
        tools: Flag.Boolean("tools").pipe(Flag.withDescription("Show tool reliability"), Flag.withDefault(false)),
        cost: Flag.Boolean("cost").pipe(Flag.withDescription("Show cost and token details"), Flag.withDefault(false)),
        full: Flag.Boolean("full").pipe(Flag.withDescription("Show every detailed section"), Flag.withDefault(false)),
        limit: Flag.Int("limit").pipe(
          Flag.withSchema(Schema.Int.check(Schema.isGreaterThanOrEqualTo(1))),
          Flag.withDescription("Number of rows in detailed sections"),
          Flag.withDefault(5),
        ),
        json: Flag.Boolean("json").pipe(Flag.withDescription("Output statistics as JSON"), Flag.withDefault(false)),
      },
    }),
    Spec.make("thema", {
      description: "Escolher tema extra dos painéis (marinho, meia-noite, cyberpunk, vaporwave)",
      params: {
        tema: Argument.String("tema").pipe(
          Argument.withDescription("ID do tema: marinho, meia-noite, cyberpunk ou vaporwave"),
          Argument.optional,
        ),
      },
    }),
    Spec.make("mini", {
      description: "Start the minimal interactive interface",
      globalFlags: ServerFlags,
      params: {
        continue: Flag.Boolean("continue").pipe(
          Flag.withAlias("c"),
          Flag.withDescription("Continue the last session"),
          Flag.withDefault(false),
        ),
        session: Flag.String("session").pipe(
          Flag.withAlias("s"),
          Flag.withDescription("Session ID to continue, or to create if it does not exist"),
          Flag.optional,
        ),
        fork: Flag.Boolean("fork").pipe(
          Flag.withDescription("Fork the session when continuing"),
          Flag.withDefault(false),
        ),
        replay: Flag.Boolean("replay").pipe(
          Flag.withDescription("Restore session history on resume and resize (disable with --no-replay)"),
          Flag.optional,
        ),
        replayLimit: Flag.Int("replay-limit").pipe(
          Flag.withDescription("Limit replay to the newest N messages (default: 200)"),
          Flag.optional,
        ),
        model: Flag.String("model").pipe(
          Flag.withAlias("m"),
          Flag.withDescription("Model to use in the format provider/model"),
          Flag.optional,
        ),
        agent: Flag.String("agent").pipe(Flag.withDescription("Agent to use"), Flag.optional),
        prompt: Flag.String("prompt").pipe(Flag.withDescription("Prompt to use"), Flag.optional),
        demo: Flag.Boolean("demo").pipe(Flag.withDefault(false), Flag.withHidden),
      },
    }),
    Spec.make("run", {
      description: "Run Makai with a message",
      globalFlags: ServerFlags,
      params: {
        message: Argument.String("message").pipe(
          Argument.withDescription("Message to send"),
          Argument.variadic({ min: 0 }),
        ),
        continue: Flag.Boolean("continue").pipe(
          Flag.withAlias("c"),
          Flag.withDescription("Continue the last session"),
          Flag.withDefault(false),
        ),
        session: Flag.String("session").pipe(
          Flag.withAlias("s"),
          Flag.withDescription("Session ID to continue, or to create if it does not exist"),
          Flag.optional,
        ),
        fork: Flag.Boolean("fork").pipe(
          Flag.withDescription("Fork the session before continuing"),
          Flag.withDefault(false),
        ),
        worktree: CliFlag.optionalValue("worktree", "name").pipe(
          Flag.withAlias("w"),
          Flag.withDescription("Start a new session in a new git worktree, optionally with this name"),
        ),
        model: Flag.String("model").pipe(
          Flag.withAlias("m"),
          Flag.withDescription("Model to use in the format provider/model#variant"),
          Flag.optional,
        ),
        agent: Flag.String("agent").pipe(Flag.withDescription("Agent to use"), Flag.optional),
        format: Flag.Literals("format", ["default", "json"]).pipe(
          Flag.withDescription("Output format"),
          Flag.withDefault("default"),
        ),
        file: Flag.String("file").pipe(
          Flag.withAlias("f"),
          Flag.withDescription("File to attach to the message"),
          Flag.atMost(100),
        ),
        title: Flag.String("title").pipe(Flag.withDescription("Session title"), Flag.optional),
        archived: Flag.Boolean("archived").pipe(
          Flag.withDescription(
            "Create the session archived so it stays out of session lists (useful for scripted or CI runs)",
          ),
          Flag.withDefault(false),
        ),
        thinking: Flag.Boolean("thinking").pipe(Flag.withDescription("Show thinking blocks"), Flag.withDefault(false)),
        ...PermissionParams,
      },
    }),
    Spec.make("session", {
      description: "Manage sessions",
      globalFlags: ServerFlags,
      commands: [
        Spec.make("list", {
          description: "List top-level sessions in the current project, newest first",
          params: {
            maxCount: Flag.Int("max-count").pipe(
              Flag.withAlias("n"),
              Flag.withSchema(Schema.Int.check(Schema.isGreaterThanOrEqualTo(1))),
              Flag.withDescription("Limit to N most recent sessions (default: 100)"),
              Flag.optional,
            ),
            format: Flag.Literals("format", ["table", "json"]).pipe(
              Flag.withDescription("Output format"),
              Flag.withDefault("table"),
            ),
          },
        }),
        Spec.make("delete", {
          description: "Delete a session and its child sessions",
          params: {
            sessionID: Argument.String("sessionID").pipe(Argument.withDescription("Session ID to delete")),
          },
        }),
        Spec.make("export", {
          description: "Export session data as JSON",
          params: {
            session: Argument.String("session").pipe(
              Argument.withDescription("Session ID to export"),
              Argument.optional,
            ),
            sanitize: Flag.Boolean("sanitize").pipe(
              Flag.withDescription("Redact sensitive transcript and file data"),
              Flag.withDefault(false),
            ),
          },
        }),
        Spec.make("import", {
          description: "Import session data from a JSON file or URL",
          params: {
            file: Argument.String("file").pipe(Argument.withDescription("JSON file or URL to import")),
            directory: Flag.String("directory").pipe(
              Flag.withDescription("Directory in which to import the session"),
              Flag.optional,
            ),
          },
        }),
      ],
    }),
    Spec.make("service", {
      description: "Manage the background server",
      commands: [
        Spec.make("start", { description: "Start the background server" }),
        Spec.make("restart", { description: "Restart the background server" }),
        Spec.make("status", { description: "Show background server status" }),
        Spec.make("stop", { description: "Stop the background server" }),
        Spec.make("get", {
          description: "Get service configuration",
          params: {
            key: Argument.String("key").pipe(Argument.withDescription("Service setting or env"), Argument.optional),
            name: Argument.String("name").pipe(
              Argument.withDescription("Environment variable name"),
              Argument.optional,
            ),
          },
        }),
        Spec.make("set", {
          description: "Set service configuration",
          params: {
            key: Argument.String("key").pipe(Argument.withDescription("Service setting or env")),
            value: Argument.String("value").pipe(
              Argument.withDescription("Setting value or environment variable name"),
            ),
            nestedValue: Argument.String("env-value").pipe(
              Argument.withDescription("Environment variable value"),
              Argument.optional,
            ),
          },
        }),
        Spec.make("unset", {
          description: "Unset service configuration",
          params: {
            key: Argument.String("key").pipe(Argument.withDescription("Service setting or env")),
            name: Argument.String("name").pipe(
              Argument.withDescription("Environment variable name"),
              Argument.optional,
            ),
          },
        }),
      ],
    }),
    Spec.make("reload", {
      description: "Reload configuration",
      globalFlags: ServerFlags,
    }),
    Spec.make("machine", {
      description: "Manage remote machines",
      globalFlags: ServerFlags,
      commands: [
        Spec.make("add", {
          description: "Add a machine and print a one-time join string",
          params: {
            name: Argument.String("name").pipe(Argument.withDescription("Name of the machine")),
            url: serverURLFlag("Use an external HTTP(S) server URL in the join string"),
            replace: Flag.Boolean("replace").pipe(
              Flag.withDescription("Replace the key of an already-paired machine"),
              Flag.withDefault(false),
            ),
          },
        }),
        Spec.make("list", {
          description: "List machines",
        }),
        Spec.make("remove", {
          description: "Remove a machine",
          params: {
            name: Argument.String("name").pipe(Argument.withDescription("Name of the machine")),
          },
        }),
      ],
    }),
    Spec.make("pair", {
      description: "Print one-time links to connect a browser or app",
      params: {
        url: serverURLFlag("Use an external HTTP(S) server URL in pairing links"),
        remote: Flag.Boolean("remote").pipe(
          Flag.withDescription(
            "Pair through the OpenTunnel remote address, enabling remote access if needed (exposes the server to the internet)",
          ),
          Flag.withDefault(false),
        ),
        yes: Flag.Boolean("yes").pipe(
          Flag.withAlias("y"),
          Flag.withDescription(
            "Accept exposing the server to the internet when --remote enables remote access for the first time (required without an interactive terminal)",
          ),
          Flag.withDefault(false),
        ),
      },
    }),
    Spec.make("serve", {
      description: "Start the v2 API and web server",
      params: {
        hostname: Flag.String("hostname").pipe(Flag.optional),
        port: Flag.Int("port").pipe(Flag.optional),
        cors: Flag.String("cors").pipe(
          Flag.withSchema(Schema.NonEmptyString),
          Flag.withDescription("Additional allowed CORS origin (repeat for multiple origins)"),
          Flag.atLeast(0),
        ),
        service: Flag.Boolean("service").pipe(Flag.withDefault(false)),
        stdio: Flag.Boolean("stdio").pipe(Flag.withDefault(false)),
      },
    }),
  ],
})

export const Commands = Root
