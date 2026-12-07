export * as SpeechText from "./speech-text.js"

const fence = /```[\s\S]*?```|~~~[\s\S]*?~~~/g
const image = /!\[([^\]]*)\]\([^)]*\)/g
const link = /\[([^\]]+)\]\([^)]*\)/g
const html = /<[^>]+>/g
const rule = /^([-*_])\1{2,}$/
const table = /^\|?[\s:|-]+\|?$/
const heading = /^#{1,6}\s+/
const quote = /^>\s?/
const bullet = /^[-*+]\s+(?:\[[ xX]\]\s+)?/
const numbered = /^\d+[.)]\s+/
const keep = /[^\p{L}\p{N}\s.,;:!?'"()\-–—…$%&@/+=]/gu

/**
 * Turns a formatted message into the plain text a speech synthesizer should read: code blocks are dropped,
 * links keep their label, tables become comma-separated cells and markdown markers disappear, so `**bold**`,
 * `*****` and `---` are never spoken.
 */
export function plainText(input: string) {
  const text = input
    .replace(/\r\n?/g, "\n")
    .replace(fence, "\n")
    .replace(image, "$1")
    .replace(link, "$1")
    .replace(html, " ")
    .split("\n")
    .map((line) => {
      const trimmed = line.trim()
      if (!trimmed) return ""
      if (rule.test(trimmed.replace(/\s/g, ""))) return ""
      if (table.test(trimmed)) return ""
      if (trimmed.includes("|"))
        return trimmed
          .split("|")
          .map((cell) => cell.trim())
          .filter((cell) => cell)
          .join(", ")
      return trimmed
        .replace(heading, "")
        .replace(quote, "")
        .replace(bullet, "")
        .replace(numbered, "")
    })
    .join("\n")
    .replace(/[*_`~]/g, "")
    .replace(keep, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+$/gm, "")
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .replace(/\n{2,}/g, "\n")
    .trim()
  return text
}
