import path from "node:path"

// Makai is a single-user app, so keep every channel on one database. Scoping
// the DB filename by channel let a rebuild/restart (channel change) start a new
// service against an empty `makai-<channel>.db`, which stranded the persisted
// session tabs: their IDs lived in the previous channel's DB and could not be
// opened. An explicit OPENCODE_DB still wins for testing/isolated stores.
export function databasePath(data: string) {
  const filename = process.env.OPENCODE_DB ?? "makai.db"
  return filename === ":memory:" ? filename : path.resolve(data, filename)
}
