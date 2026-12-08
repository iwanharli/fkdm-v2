/** "Chrome di macOS" from a user-agent string; good enough to recognise one's own devices. */
export function deviceName(ua: string | null | undefined): string {
  if (!ua) return "Perangkat tidak dikenal";
  if (/okhttp|expo|fkdm-mobile/i.test(ua)) return "Aplikasi FKDM";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Browser";
  const os = /iPhone|iPad/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Mac OS X/.test(ua)
        ? "macOS"
        : /Windows/.test(ua)
          ? "Windows"
          : /Linux/.test(ua)
            ? "Linux"
            : null;
  return os ? `${browser} di ${os}` : browser;
}

/** Phone or computer, for the icon. */
export const isMobileUa = (ua: string | null | undefined) =>
  !!ua && /iPhone|Android|Mobile|okhttp|expo/i.test(ua);
