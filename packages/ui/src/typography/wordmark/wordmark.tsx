import type { ComponentProps } from "solid-js"

export function Wordmark(
  props: Pick<ComponentProps<"svg">, "class"> & { fade?: boolean; muted?: boolean; outline?: boolean },
) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 720 129"
      fill="none"
      classList={{ [props.class ?? ""]: !!props.class }}
      role="img"
      aria-label="Makai"
    >
      <text
        x="0"
        y="104"
        font-size="112"
        fill={props.outline ? "none" : "currentColor"}
        stroke={props.outline ? "currentColor" : undefined}
        stroke-width={props.outline ? 1.5 : undefined}
        style={{
          "font-family": "var(--v2-font-family-sans)",
          "font-weight": 600,
          "letter-spacing": "12px",
        }}
      >
        MAKAI
      </text>
    </svg>
  )
}
