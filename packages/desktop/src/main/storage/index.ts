export * as DesktopStorage from "./index"

import { app, BrowserWindow } from "electron"
import { Context, Effect, Layer, Path } from "effect"
import { marks } from "../lifecycle/marks"
import { openDatabase, type Database } from "./database"
import { setStorageSnapshotProvider } from "./snapshot"
import { createDraftStore } from "./drafts"
import { importLegacyStores } from "./legacy"
import { createStateStore } from "./state"
import { readEnableState } from "../plugin/enable-state"

export type Interface = ReturnType<typeof make>

export class Service extends Context.Service<Service, Interface>()("opencode/desktop/DesktopStorage") {}

export const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const path = yield* Path.Path
    const runFork = Effect.runForkWith(yield* Effect.context())
    const userData = app.getPath("userData")

    const storage = make(path.join(userData, "drafts.sqlite"), (error) =>
      runFork(Effect.logError("storage flush failed", { error })),
    )

    if (storage.moved)
      yield* Effect.logWarning("drafts.sqlite was the OpenCode CLI database; moved it aside", { to: storage.moved })

    yield* importLegacyStores(storage.db, userData).pipe(
      Effect.tap((result) =>
        result.removed.length === 0
          ? Effect.void
          : Effect.logInfo("imported legacy store files", { imported: result.imported, files: result.removed }),
      ),
      Effect.catch((error) => Effect.logWarning("failed to import legacy store files", { error })),
    )
    const wire = (_event: Electron.Event | undefined, win: BrowserWindow) => win.on("session-end", storage.flush)
    app.on("before-quit", storage.flush)
    app.on("browser-window-created", wire)
    BrowserWindow.getAllWindows().forEach((win) => wire(undefined, win))
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => {
        app.off("before-quit", storage.flush)
        app.off("browser-window-created", wire)
        BrowserWindow.getAllWindows().forEach((win) => win.off("session-end", storage.flush))
        storage.close()
      }),
    )
    setStorageSnapshotProvider((names) => ({
      storage: Object.fromEntries(names.map((name) => [name, storage.state.items(name)])),
      plugins: readEnableState(storage.db.$client),
    }))
    marks.storage = Date.now()

    return Service.of(storage)
  }),
)

// Renderer namespaces persisted under the pre-rename `opencode.` prefix. Their rows are copied to
// the `makai.` names once, so a user keeps tabs, drafts, layout and language across the rename.
const LEGACY_NAMESPACE = /^opencode\.(.*)$/

const renamed = (name: string) => name.replace(LEGACY_NAMESPACE, "makai.$1")

function importLegacyNamespaces(db: Database) {
  // SAFETY: the query selects exactly these four columns of the `state` table, all NOT NULL text or integer.
  const stateRows = db.$client
    .prepare("SELECT name, key, value, updated_at FROM state WHERE name LIKE 'opencode.%'")
    .all() as { name: string; key: string; value: string; updated_at: number }[]

  // SAFETY: the query selects the two NOT NULL text columns of the `document` table.
  const documentRows = db.$client
    .prepare("SELECT key, value FROM document WHERE key LIKE 'opencode.%'")
    .all() as { key: string; value: string }[]

  if (stateRows.length === 0 && documentRows.length === 0) return

  const copyState = db.$client.prepare(
    "INSERT OR IGNORE INTO state (name, key, value, updated_at) VALUES (?, ?, ?, ?)",
  )

  const removeState = db.$client.prepare("DELETE FROM state WHERE name = ? AND key = ?")
  const copyDocument = db.$client.prepare("INSERT OR IGNORE INTO document (key, value) VALUES (?, ?)")
  const removeDocument = db.$client.prepare("DELETE FROM document WHERE key = ?")

  db.$client.exec("BEGIN")

  try {
    for (const row of stateRows) {
      copyState.run(renamed(row.name), row.key, row.value, row.updated_at)
      removeState.run(row.name, row.key)
    }

    for (const row of documentRows) {
      copyDocument.run(renamed(row.key), row.value)
      removeDocument.run(row.key)
    }

    db.$client.exec("COMMIT")
    // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a caught database error is rethrown unchanged
  } catch (error) {
    db.$client.exec("ROLLBACK")

    throw error
  }
}

// SAFETY: this observer only reports caught write failures; it never interprets them as stored values.
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- see SAFETY above
export function make(filename: string, onError?: (error: unknown) => void) {
  const database = openDatabase(filename)
  importLegacyNamespaces(database.db)
  const state = createStateStore(database.db, { onError })
  const drafts = createDraftStore(database.db, { onError })

  return {
    db: database.db,
    moved: database.moved,
    state,
    drafts,
    flush() {
      state.flush()
      drafts.flush()
    },
    close() {
      state.close()
      drafts.close()
      database.close()
    },
  }
}
