export const themeStorageKey = "alune-theme";

export function bindThemeControls(): void {
  const root = document.documentElement;
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const buttons = document.querySelectorAll<HTMLButtonElement>(
    "[data-theme-toggle]",
  );
  let preference = root.dataset.theme;
  function applyTheme(): void {
    const theme = preference ?? (media.matches ? "dark" : "light");
    root.dataset.theme = theme;
    const label = theme === "dark" ? "切换到浅色主题" : "切换到深色主题";
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(theme === "dark"));
      button.setAttribute("aria-label", label);
      button.title = label;
    }
  }

  function restorePreference(source?: Storage | null): void {
    try {
      const storage = window.localStorage;
      if (source !== undefined && source !== storage) return;
      const saved = storage.getItem(themeStorageKey);
      preference = saved === "dark" || saved === "light" ? saved : undefined;
    } catch {
      // 无法读取存储时，保留首帧或本页手动选定的偏好。
    }
    applyTheme();
  }

  // 加载交互脚本期间，其他标签页可能已经改写或清除偏好。
  restorePreference();
  for (const button of buttons) {
    button.addEventListener("click", () => {
      preference = root.dataset.theme === "dark" ? "light" : "dark";
      applyTheme();
      try {
        window.localStorage.setItem(themeStorageKey, preference);
      } catch {
        // 存储受限时，本页仍保留手动选择。
      }
    });
  }

  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", applyTheme);
  } else {
    media.addListener(applyTheme);
  }

  window.addEventListener("storage", (event) => {
    if (event.key === themeStorageKey || event.key === null) {
      restorePreference(event.storageArea);
    }
  });
}
