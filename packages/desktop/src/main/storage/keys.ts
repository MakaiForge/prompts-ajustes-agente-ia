export const SETTINGS_STORE = "makai.settings"

// The settings file before the Makai rename. getStore renames it once, so onboarding, the window
// list and appearance survive the switch.
export const LEGACY_SETTINGS_STORE = "opencode.settings"

export const FIRST_LAUNCH_ONBOARDING_COMPLETE_KEY = "firstLaunchOnboardingComplete"

export const PINCH_ZOOM_ENABLED_KEY = "pinchZoomEnabled"

export const ZOOM_LEVEL_KEY = "zoomLevel"

export const SPELLCHECK_ENABLED_KEY = "spellcheckEnabled"

export const SPELLCHECK_LANGUAGES_KEY = "spellcheckLanguages"

export const SMOOTH_SCROLLING_ENABLED_KEY = "smoothScrollingEnabled"

export const BACKGROUND_COLOR_KEY = "backgroundColor"

// Window opacity 0..100. Below 100 the window is created transparent; see storedWindowOpacity().
export const WINDOW_OPACITY_KEY = "windowOpacity"

export const WINDOW_IDS_KEY = "windowIds"

export const BUNDLED_CLI_VERSION_KEY = "bundledCliVersion"
