import { Mark } from "@opencode/ui/logo"
import { Wordmark } from "@opencode/ui/wordmark"
import "./brand.css"

/**
 * The Makai brand on Home: the mark and wordmark with the brand glow, over the ascii
 * banner the terminal prints, so the desktop opens on the same identity as the CLI.
 */
export function HomeBrand() {
  return (
    <div data-component="home-brand" class="flex flex-col items-center gap-4 pb-3 pt-4 text-center">
      <svg width="0" height="0" class="absolute" aria-hidden="true">
        <defs>
          <linearGradient id="makai-brand-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#c084fc" />
            <stop offset="0.55" stop-color="#7c6cff" />
            <stop offset="1" stop-color="#22d3ee" />
          </linearGradient>
        </defs>
      </svg>

      <div class="makai-home-logo-wrap relative flex items-center justify-center">
        <div class="makai-home-logo-glow absolute inset-0 rounded-full" />
        <img
          src="/makai-logo.gif"
          alt="Makai"
          width="132"
          height="132"
          class="makai-home-logo relative z-[1] h-[132px] w-[132px] select-none object-contain"
          loading="eager"
          decoding="async"
        />
      </div>

      <div class="home-brand-glow flex items-center gap-3 text-v2-text-text-strong">
        <Mark class="home-brand-mark h-10 w-auto" />
        <Wordmark class="home-brand-word h-7 w-auto" />
      </div>

      <div class="makai-home-subtitle text-[12px] tracking-[0.18em] uppercase text-v2-text-text-muted/80">
        Glass UI · Agente Local · Electron + Terminal
      </div>

      <pre
        aria-hidden="true"
        class="home-brand-ascii hidden select-none font-mono text-11 leading-[1.2] text-v2-text-text-weaker/70 sm:block"
      >{`█   █ ▄███▄ █  █ ▄███▄ ████
██ ██ █   █ █ █  █   █  ██
█ █ █ █████ ██   █████  ██
█   █ █   █ █ █  █   █  ██
█   █ █   █ █  █ █   █ ████`}</pre>
    </div>
  )
}
