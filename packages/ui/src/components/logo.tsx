import { type ComponentProps } from "solid-js"

export const Mark = (props: { class?: string }) => {
  return (
    <svg
      data-component="logo-mark"
      classList={{ [props.class ?? ""]: !!props.class }}
      viewBox="0 0 16 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        data-slot="logo-logo-mark-m"
        d="M3 17V5L8 11L13 5V17"
        stroke="var(--icon-strong-base)"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
        fill="none"
      />
      <path data-slot="logo-logo-mark-spark" d="M8 1L8.7 2.6L10.3 3.3L8.7 4L8 5.6L7.3 4L5.7 3.3L7.3 2.6Z" fill="var(--icon-weak-base)" />
    </svg>
  )
}

export const Splash = (props: Pick<ComponentProps<"svg">, "ref" | "class">) => {
  return (
    <svg
      ref={props.ref}
      data-component="logo-splash"
      classList={{ [props.class ?? ""]: !!props.class }}
      viewBox="0 0 80 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M16 80V28L40 56L64 28V80"
        stroke="var(--icon-strong-base)"
        stroke-width="11"
        stroke-linecap="round"
        stroke-linejoin="round"
        fill="none"
      />
      <path d="M40 6L43.5 14L51.5 17.5L43.5 21L40 29L36.5 21L28.5 17.5L36.5 14Z" fill="var(--icon-base)" />
    </svg>
  )
}

export const Logo = (props: { class?: string }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 234 42"
      fill="none"
      classList={{ [props.class ?? ""]: !!props.class }}
      role="img"
      aria-label="Makai"
    >
      <text
        x="0"
        y="33"
        font-size="34"
        fill="currentColor"
        style={{ "font-family": "var(--v2-font-family-sans)", "font-weight": 600, "letter-spacing": "4px" }}
      >
        MAKAI
      </text>
    </svg>
  )
}
