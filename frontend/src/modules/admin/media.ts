// Keep only the R2 object path in the editor, including for legacy absolute URLs.
export function editorPath(value: string | null) {
  if (!value) return null;
  const path = new URL(value, "https://local.invalid").pathname;
  return /^\/(covers|previews)\//.test(path) ? path : null;
}

export function editorPreviewPaths(value: string | null) {
  if (!value) return [];
  let paths: string[];
  if (value.trimStart().startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(value);
      if (!Array.isArray(parsed) || parsed.some(path => typeof path !== "string")) return [];
      paths = parsed.slice(0, 5);
    } catch {
      return [];
    }
  } else {
    paths = [value];
  }
  return paths.map(editorPath).filter((path): path is string => path !== null);
}
