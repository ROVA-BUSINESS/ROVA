const CHUNK_RELOAD_KEY = 'rova_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

let reloadingInThisPage = false;

export function isChunkLoadError(error: unknown): boolean {
  const msg = String((error as Error)?.message || error || '');
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('Loading chunk') ||
    msg.includes('Loading CSS chunk') ||
    msg.includes('Unable to preload CSS') ||
    msg.includes('Failed to load page module') ||
    msg.includes("reading 'default'")
  );
}

/**
 * Clears cached HTML shells from the Service Worker so a reload always fetches
 * the latest index.html and matching hashed asset chunks from the network.
 */
async function clearStaleShellCaches(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const keys = await window.caches.keys();
    await Promise.all(
      keys
        .filter((k) => k.includes('shell') || k.includes('rova-pwa'))
        .map((k) => window.caches.delete(k))
    );
  } catch {
    // Ignore cache API errors (e.g. private browsing restrictions)
  }
}

/**
 * Attempts a single automatic reload when a hashed lazy chunk fails to load
 * (typically right after a new deployment replaces old chunk filenames).
 * Returns true if a reload is already in progress or was just scheduled,
 * or false if we already reloaded within the cooldown window.
 */
export function triggerChunkReload(): boolean {
  if (reloadingInThisPage) return true;

  try {
    const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0');
    if (Date.now() - last <= CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
  } catch {
    // If sessionStorage is unavailable, avoid reload loops
    return false;
  }

  reloadingInThisPage = true;
  clearStaleShellCaches().finally(() => {
    window.location.reload();
  });
  return true;
}

/**
 * Manual reload triggered by the user (e.g. "Reload App" button on ErrorBoundary).
 * Resets the cooldown and clears stale SW shell caches before reloading.
 */
export function hardReloadApp(): void {
  reloadingInThisPage = true;
  try {
    sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    // ignore
  }
  clearStaleShellCaches().finally(() => {
    window.location.reload();
  });
}
