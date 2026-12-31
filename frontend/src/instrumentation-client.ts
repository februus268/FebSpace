// Next.js invokes this for links, router.push/replace and history navigation.
export function onRouterTransitionStart(url: string) {
  const target = new URL(url, location.href);
  if (target.origin === location.origin) {
    window.dispatchEvent(new CustomEvent("febspace:navigate", { detail: target }));
  }
}
