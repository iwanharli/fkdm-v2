/** Saved outside the `fkdm:` keys, so the choice survives signing out (which clears those). */
export const THEME_KEY = "fkdm-theme";

/**
 * Runs in <head> before the first paint: the saved choice, else the device setting. Kept as a
 * string so the layout can inline it; it must not depend on anything else.
 */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

/**
 * Runs first thing in <body>: on the signed-in panels (pelapor and petugas) the body gets
 * `app-theme` before anything is painted. The dark palette hangs off that class; added only by
 * React (useAppThemeScope) it came after the first paint, so a dark-theme reload flashed light.
 */
export const PANEL_SCRIPT = `if(/^\\/(admin|dashboard|reports|chat|notifications|profile)(\\/|$)/.test(location.pathname))document.body.classList.add("app-theme")`;
