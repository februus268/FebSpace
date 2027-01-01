// Keep only the R2 object path in the editor, including for legacy absolute URLs.
export function editorPath(value: string | null) {
  if (!value) return null;
  const path = new URL(value, "https://local.invalid").pathname;
  return /^\/(covers|previews)\//.test(path) ? path : null;
}
