import { EOL } from "node:os"

export function line(label: string, value: string | number | null) {
  return `${label}: ${value ?? "parado"}`
}

export function report(s: { supervisor: number | null; gateway: number | null; address?: string; listening: boolean }) {
  const rows = [line("supervisor", s.supervisor), line("gateway", s.gateway)]
  if (s.address) rows.push(line("endereço", s.address))
  rows.push(line("escutando", s.listening ? "sim" : "não"))
  process.stdout.write(rows.join(EOL) + EOL)
}
