// Asks the browser to keep a copy of the site, so it opens without the internet. See
// scripts/offline/. After the page is there, so it never waits for this. Where a browser
// doesn't allow it, the site works as it does without.
export function keepCopy() {
  if (!import.meta.env.WORKS_OFFLINE || !navigator.serviceWorker) return;
  const ask = async () => {
    try {
      const copy = await navigator.serviceWorker.register('/sw.js', {
        updateViaCache: 'none',
      });
      // Looks for a new version, which the next page that is loaded gets.
      if (copy.active) await copy.update();
    } catch {
      // Such as a private window, or no internet right now.
    }
  };
  if (document.readyState === 'complete') ask();
  else window.addEventListener('load', ask, { once: true });
}
