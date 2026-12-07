import { Mark } from "@opencode/ui/logo"
import { Wordmark } from "@opencode/ui/wordmark"
import "./brand.css"

/**
 * The Makai brand shown at the top of Home: the mark, the wordmark and the
 * ascii logo the terminal prints, so the desktop opens on the same identity
 * as the CLI.
 */
export function HomeBrand() {
  return (
    <div data-component="home-brand" class="flex flex-col items-center gap-3 pb-2 pt-1 text-center">
      <div class="flex items-center gap-2 text-v2-text-text-strong">
        <svg width="0" height="0" class="absolute" aria-hidden="true">
          <defs>
            <linearGradient id="makai-brand-gradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stop-color="#a855f7" />
              <stop offset="1" stop-color="#22d3ee" />
            </linearGradient>
          </defs>
        </svg>
        <Mark class="h-6 w-auto" />
        <Wordmark class="h-5 w-auto" />
      </div>
      <pre
        aria-hidden="true"
        class="hidden select-none font-mono text-11 leading-[1.15] text-v2-text-text-weaker sm:block"
      >{`█   █ ▄███▄ █  █ ▄███▄ ████
██ ██ █   █ █ █  █   █  ██
█ █ █ █████ ██   █████  ██
█   █ █   █ █ █  █   █  ██
█   █ █   █ █  █ █   █ ████`}</pre>
    </div>
  )
}
