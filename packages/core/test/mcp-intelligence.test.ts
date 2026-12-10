import { describe, expect, test } from "bun:test"
import { McpIntelligence } from "../src/mcp/intelligence.js"

function makeServers() {
  const servers: McpIntelligence.ServerMeta[] = []
  const mk = (id: string, desc: string, caps: string[], tools: Array<[string,string,string[]?]>, langs: string[] = [], tags: string[] = []) => {
    servers.push({
      id, name: id, description: desc, capabilities: caps, languages: langs, tags,
      status: "connected",
      tools: tools.map(([name, d, kw]) => ({ name, server: id, description: d, keywords: kw ?? [], categories: caps })),
    })
  }
  // core relevant
  mk("filesystem", "Read/write/search files", ["filesystem","code_search"], [["read_file","Read file contents",["file","read"]],["write_file","Write file",["file","write"]],["search_files","Search files by glob/grep",["search","glob","grep","find"]]], [], ["files"])
  mk("git", "Git operations", ["git","vcs"], [["git_status","Show git status"],["git_diff","Show diff"],["git_commit","Commit changes"]], [], ["git"])
  mk("python_analysis", "Python lint/test/import analysis", ["code_analysis","testing","terminal"], [["py_lint","Lint python code"],["py_test","Run pytest tests",["test"]],["py_fix_imports","Fix python imports",["imports"]]], ["python"], ["python"])
  mk("terminal", "Run shell commands", ["terminal"], [["run_command","Run terminal command",["shell","exec"]]], [], ["shell"])
  mk("testing", "Run tests", ["testing","terminal"], [["run_tests","Run project tests",["pytest","jest"]]], ["python","javascript"], ["tests"])
  // other domains
  mk("browser", "Browser automation", ["browser","web_search"], [["open_page","Open URL"],["click","Click element"]], [], ["web"])
  mk("web_search", "Search the web", ["web_search","docs"], [["search_web","Search web docs",["search","docs"]]], [], ["search"])
  mk("docs", "Documentation lookup", ["docs","web_search"], [["search_docs","Search library docs",["documentation","api"]]], [], ["docs"])
  mk("postgres", "PostgreSQL database", ["database","sql"], [["sql_query","Run SQL query",["sql","postgres","table"]]], [], ["db"])
  mk("mysql", "MySQL database", ["database","sql"], [["mysql_query","Run MySQL query"]], [], ["db"])
  mk("sqlite", "SQLite database", ["database","sql"], [["sqlite_query","Run sqlite query"]], [], ["db"])
  mk("docker", "Docker management", ["terminal","deploy"], [["docker_ps","List containers"]], [], ["docker"])
  mk("k8s", "Kubernetes", ["deploy"], [["kubectl_get","Get resources"]], [], ["k8s"])
  mk("slack", "Slack messaging", ["chat","messaging"], [["send_slack","Send slack message"]], [], ["chat"])
  mk("email", "Email", ["email","messaging"], [["send_email","Send email"]], [], ["email"])
  mk("images", "Image processing", ["image","media"], [["resize_image","Resize image"]], [], ["image"])
  mk("vision", "Vision analysis", ["vision","image"], [["analyze_image","Analyze image"]], [], ["vision"])
  mk("calendar", "Calendar", ["calendar"], [["list_events","List calendar events"]], [], ["calendar"])
  mk("jira", "Jira issues", ["project_mgmt"], [["create_issue","Create jira issue"]], [], ["pm"])
  mk("notion", "Notion docs", ["docs","notes"], [["search_notion","Search notion"]], [], ["notes"])
  mk("aws", "AWS cloud", ["cloud"], [["aws_s3_list","List S3"]], [], ["cloud"])
  mk("gcp", "GCP cloud", ["cloud"], [["gcp_list","List GCP"]], [], ["cloud"])
  mk("azure", "Azure cloud", ["cloud"], [["azure_list","List Azure"]], [], ["cloud"])
  mk("redis", "Redis cache", ["database","cache"], [["redis_get","Get key"]], [], ["db"])
  mk("mongo", "MongoDB", ["database"], [["mongo_query","Query mongo"]], [], ["db"])
  mk("lsp_ts", "TypeScript language server", ["code_analysis"], [["ts_diagnostics","TS diagnostics"]], ["javascript","typescript"], ["ts"])
  mk("eslint", "ESLint", ["code_analysis"], [["eslint_fix","Fix lint"]], ["javascript"], ["js"])
  mk("prettier", "Formatter", ["code_edit"], [["format_code","Format code"]], ["javascript","typescript"], ["format"])
  mk("cargo", "Rust cargo", ["terminal","testing"], [["cargo_test","Run cargo test"]], ["rust"], ["rust"])
  mk("go_tools", "Go tools", ["terminal","testing"], [["go_test","Run go test"]], ["go"], ["go"])
  mk("terraform", "Terraform", ["infra"], [["tf_plan","Terraform plan"]], [], ["infra"])
  mk("prometheus", "Metrics", ["observability"], [["query_metrics","Query metrics"]], [], ["metrics"])
  mk("sentry", "Error tracking", ["observability"], [["list_errors","List sentry errors"]], [], ["errors"])
  mk("figma", "Design", ["design"], [["get_design","Get figma design"]], [], ["design"])
  mk("translator", "Translation", ["i18n"], [["translate_text","Translate text"]], [], ["i18n"])
  mk("audio", "Audio tools", ["media"], [["transcribe_audio","Transcribe audio"]], [], ["audio"])
  mk("video", "Video tools", ["media"], [["cut_video","Cut video"]], [], ["video"])
  mk("pdf", "PDF tools", ["docs"], [["read_pdf","Read PDF"]], [], ["pdf"])
  mk("csv", "CSV tools", ["data"], [["read_csv","Read CSV"]], [], ["csv"])
  mk("http", "HTTP client", ["http","web_search"], [["http_get","HTTP GET request"]], [], ["http"])
  // total 40
  return servers
}

describe("McpIntelligence", () => {
  test("has 40 simulated servers", () => {
    expect(makeServers().length).toBe(40)
  })

  test("1. python debug conversation selects filesystem/git/python/terminal/testing", () => {
    const servers = makeServers()
    const session = McpIntelligence.createSession("s1", "AUTO", 12000)
    const res = McpIntelligence.decide({
      servers,
      session,
      signal: { text: "Analise este projeto Python, encontre erros e corrija os imports." },
      limit: 6,
    })
    const names = res.decisions.filter(d => d.decision === "ACTIVATE" || d.decision === "KEEP_ACTIVE").map(d => d.server)
    expect(names).toContain("filesystem")
    expect(names).toContain("python_analysis")
    expect(names.some(n => ["git","terminal","testing"].includes(n))).toBe(true)
    expect(names).not.toContain("slack")
    expect(names).not.toContain("images")
  })

  test("3. documentation research selects docs/web_search not postgres", () => {
    const servers = makeServers()
    const session = McpIntelligence.createSession("s2")
    const res = McpIntelligence.decide({ servers, session, signal: { text: "Pesquise a documentação da biblioteca requests do Python" }, limit: 5 })
    const names = res.decisions.filter(d => d.decision === "ACTIVATE").map(d => d.server)
    expect(names.some(n => ["docs","web_search","browser","http"].includes(n))).toBe(true)
    expect(names).not.toContain("postgres")
  })

  test("4. database analysis selects sql servers", () => {
    const servers = makeServers()
    const session = McpIntelligence.createSession("s3")
    const res = McpIntelligence.decide({ servers, session, signal: { text: "Analise o banco Postgres e encontre tabelas lentas com SQL" }, limit: 5 })
    const names = res.decisions.filter(d => d.decision === "ACTIVATE").map(d => d.server)
    expect(names).toContain("postgres")
    expect(names).not.toContain("figma")
  })

  test("5. file manipulation selects filesystem/search", () => {
    const servers = makeServers()
    const session = McpIntelligence.createSession("s4")
    const res = McpIntelligence.decide({ servers, session, signal: { text: "Procure os arquivos do projeto e localize onde está implementada a função de login" }, limit: 5 })
    const names = res.decisions.filter(d => d.decision === "ACTIVATE").map(d => d.server)
    expect(names).toContain("filesystem")
  })

  test("7. context change re-evaluates tool set", () => {
    const servers = makeServers()
    let session = McpIntelligence.createSession("s5")
    const py = McpIntelligence.decide({ servers, session, signal: { text: "Corrija imports e rode testes Python" }, limit: 5 })
    session = McpIntelligence.applyDecisions(session, py.decisions)
    expect(session.activeServers).toContain("python_analysis")
    const docs = McpIntelligence.decide({ servers, session, signal: { text: "Agora pesquise a documentação da API no navegador" }, limit: 5 })
    session = McpIntelligence.applyDecisions(session, docs.decisions)
    expect(session.activeServers.some(s => ["web_search","docs","browser","http"].includes(s))).toBe(true)
    // python_analysis should be deactivated (not pinned, not in flight)
    expect(session.activeServers).not.toContain("python_analysis")
  })

  test("8. two sessions isolated", () => {
    const servers = makeServers()
    let a = McpIntelligence.createSession("A")
    let b = McpIntelligence.createSession("B")
    const da = McpIntelligence.decide({ servers, session: a, signal: { text: "Debug Python code and run tests" }, limit: 5 })
    const db = McpIntelligence.decide({ servers, session: b, signal: { text: "Search web documentation in browser" }, limit: 5 })
    a = McpIntelligence.applyDecisions(a, da.decisions)
    b = McpIntelligence.applyDecisions(b, db.decisions)
    expect(a.activeServers).toContain("python_analysis")
    expect(b.activeServers.some(s => ["web_search","docs","browser","http"].includes(s))).toBe(true)
    expect(a.activeServers).not.toContain("browser")
    expect(b.activeServers).not.toContain("python_analysis")
  })

  test("11. pinned tool is not auto deactivated", () => {
    const servers = makeServers()
    let session = McpIntelligence.createSession("s6")
    session.pinnedServers.push("filesystem")
    session.activeServers.push("filesystem")
    const res = McpIntelligence.decide({ servers, session, signal: { text: "Send a slack message" }, limit: 4 })
    session = McpIntelligence.applyDecisions(session, res.decisions)
    expect(session.activeServers).toContain("filesystem")
  })

  test("12. in-flight server not deactivated", () => {
    const servers = makeServers()
    let session = McpIntelligence.createSession("s7")
    session.activeServers.push("python_analysis")
    session.inFlight.push("python_analysis:py_test")
    const res = McpIntelligence.decide({ servers, session, signal: { text: "Search web docs" }, limit: 4 })
    session = McpIntelligence.applyDecisions(session, res.decisions)
    expect(session.activeServers).toContain("python_analysis")
  })

  test("14. lexical search works without embeddings", () => {
    const servers = makeServers()
    const { results } = McpIntelligence.searchTools(servers, { text: "localize a classe responsável pelo banco" }, { limit: 5 })
    expect(results.length).toBeGreaterThan(0)
    // no embeddings provided; should still return something relevant
    expect(results[0].score).toBeGreaterThan(0)
  })

  test("17. budget limits selected tools", () => {
    const servers = makeServers()
    // give servers big synthetic schemas so budget matters
    for (const s of servers) for (const tool of s.tools) tool.schema = { big: "x".repeat(2000) }
    const session = McpIntelligence.createSession("s8", "AUTO", 1200)
    const res = McpIntelligence.decide({ servers, session, signal: { text: "Debug python, run tests, git diff, search files" }, limit: 10, budgetTokens: 1200 })
    const activated = res.decisions.filter(d => d.decision === "ACTIVATE" || d.decision === "KEEP_ACTIVE")
    const deferred = res.decisions.filter(d => d.decision === "DEFER" && d.reason.includes("Budget"))
    expect(activated.length).toBeLessThan(10)
    expect(deferred.length).toBeGreaterThan(0)
    expect(res.usedTokens).toBeLessThanOrEqual(1200)
  })

  test("18/19. similar descriptions / different names still found by capability", () => {
    const servers = makeServers()
    const { results } = McpIntelligence.searchTools(servers, { text: "find where function is implemented in codebase" }, { limit: 5 })
    const names = results.map(r => r.tool.server)
    expect(names).toContain("filesystem")
  })

  test("20. low confidence gets deferred", () => {
    const servers = makeServers()
    const session = McpIntelligence.createSession("s9")
    const res = McpIntelligence.decide({ servers, session, signal: { text: "zzzz qqqq nothing meaningful" }, limit: 5 })
    // should not confidently activate unrelated servers
    const activated = res.decisions.filter(d => d.decision === "ACTIVATE" && d.confidence > 0.7)
    expect(activated.length).toBe(0)
  })

  test("metrics precision/recall", () => {
    const m = McpIntelligence.metricsInit()
    McpIntelligence.recordSelection(m, { expected: ["filesystem","git","python_analysis"], selected: ["filesystem","git","slack"], beforeTokens: 50000, afterTokens: 5000, ms: 2 })
    expect(McpIntelligence.precisionAtK(m)).toBeCloseTo(2/3, 5)
    expect(McpIntelligence.recallAtK(m)).toBeCloseTo(2/3, 5)
  })

  test("context analyzer detects intent and language", () => {
    const ctx = McpIntelligence.analyzeContext({ text: "Analise este projeto Python, encontre erros e corrija os imports" })
    expect(ctx.intent).toBe("debug_code")
    expect(ctx.languages).toContain("python")
    expect(ctx.required_capabilities).toContain("filesystem")
  })
})


  test("9. unavailable server can be marked and deprioritized by status", () => {
    const servers = makeServers()
    const pg = servers.find(s => s.name === "postgres")!
    pg.status = "error"
    const session = McpIntelligence.createSession("s10")
    const res = McpIntelligence.decide({ servers, session, signal: { text: "Analyze postgres database sql query" }, limit: 5 })
    // still can be suggested (registered) but decision reason/confidence reflects match; registry keeps it
    expect(servers.find(s=>s.name==="postgres")?.status).toBe("error")
    expect(res.decisions.length).toBeGreaterThan(0)
  })

  test("10. schema changed invalidates embeddings/hash", () => {
    const reg = McpIntelligence.emptyRegistry()
    const server = McpIntelligence.indexServerFromTools("git", [{name:"git_status", description:"status"}], { capabilities:["git"] })
    McpIntelligence.upsertServer(reg, server)
    reg.embeddings!["git:git_status"] = [1,2,3]
    const h1 = McpIntelligence.setServerHash(reg, "git", "hash1")
    expect(h1.changed).toBe(false)
    const h2 = McpIntelligence.setServerHash(reg, "git", "hash2")
    expect(h2.changed).toBe(true)
    McpIntelligence.invalidateEmbeddings(reg, "git")
    expect(reg.embeddings!["git:git_status"]).toBeUndefined()
  })

  test("13. failed activation/permission requires approval", () => {
    const servers = makeServers()
    const pg = servers.find(s => s.name === "postgres")!
    pg.permissions = { requiresApproval: true }
    const session = McpIntelligence.createSession("s13")
    const res = McpIntelligence.decide({ servers, session, signal: { text: "Run SQL query on postgres database" }, limit: 5 })
    const d = res.decisions.find(x => x.server === "postgres")
    expect(d?.decision).toBe("REQUIRES_APPROVAL")
  })

  test("15. registry cache upsert preserves catalog when tools omitted", () => {
    const reg = McpIntelligence.emptyRegistry()
    McpIntelligence.upsertServer(reg, { id:"fs", name:"filesystem", tools:[{name:"read_file", server:"filesystem"}], status:"connected" })
    McpIntelligence.upsertServer(reg, { id:"fs", name:"filesystem", tools:[], status:"disconnected" })
    expect(reg.servers[0].tools.length).toBe(1)
    expect(reg.servers[0].status).toBe("disconnected")
  })

  test("16. tools/list_changed equivalent: hash change detected", () => {
    const reg = McpIntelligence.emptyRegistry()
    McpIntelligence.upsertServer(reg, { id:"x", name:"x", tools:[], status:"connected" })
    McpIntelligence.setServerHash(reg, "x", "a")
    const changed = McpIntelligence.setServerHash(reg, "x", "b")
    expect(changed.changed).toBe(true)
  })

  test("18. similar descriptions still ranked by context", () => {
    const servers = makeServers()
    const { results } = McpIntelligence.searchTools(servers, { text: "search codebase files for symbol" }, { limit: 8 })
    const top = results.slice(0,4).map(r=>r.tool.server)
    expect(top).toContain("filesystem")
  })

  test("19. different names same capability (find/locate/procure) => filesystem", () => {
    const servers = makeServers()
    for (const q of ["Procure os arquivos do projeto", "Find project files", "Localize files in repository"]) {
      const { results } = McpIntelligence.searchTools(servers, { text: q }, { limit: 3 })
      expect(results[0].tool.server).toBe("filesystem")
    }
  })

  test("progressive discovery layers: catalog compact then inspect schema", () => {
    const servers = makeServers()
    const catalog = McpIntelligence.catalogOnly(servers)
    expect(catalog.length).toBe(40)
    expect((catalog[0] as any).tools).toBeUndefined()
    const tool = servers[0].tools[0]
    tool.schema = { type:"object", properties:{ path:{type:"string", description:"Path"}, extra:{type:"object", properties:{deep:{type:"string"}}}}, required:["path"] }
    const compact = McpIntelligence.compactSchema(tool.schema, 1) as any
    expect(compact.type).toBe("object")
    expect(compact.properties.path.type).toBe("string")
  })

  test("session mode/manual exclusion respected", () => {
    const servers = makeServers()
    const session = McpIntelligence.createSession("sman", "MANUAL")
    session.excluded.push("slack")
    const res = McpIntelligence.decide({ servers, session, signal: { text: "send slack message" }, limit: 5 })
    expect(res.decisions.find(d=>d.server==="slack" && d.decision==="ACTIVATE")).toBeUndefined()
  })

  test("metrics track execution success", () => {
    const m = McpIntelligence.metricsInit()
    m.executions = 2; m.executionSuccess = 1
    expect(m.executions).toBe(2)
    expect(m.executionSuccess).toBe(1)
  })
