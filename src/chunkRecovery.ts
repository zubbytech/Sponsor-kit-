// Recovery from stale-chunk failures after a deploy: a tab opened before
// an update may request hashed JS chunks that no longer exist on the server.
// Reload once (guarded) to fetch the fresh index.html + chunk names.
const KEY = 'sponsorkit.chunkReloadAt';

export function isChunkLoadError(error: unknown): boolean {
  const msg =
    error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk [\w-]+ failed/i.test(
    msg
  );
}

/** Reload once if this looks like a stale chunk. Returns true if reloading. */
export function recoverFromChunkError(error: unknown): boolean {
  if (!isChunkLoadError(error)) return false;
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < 30_000) return false; // avoid reload loop
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // sessionStorage unavailable; still try one reload via boundary button
    return false;
  }
  window.location.reload();
  return true;
}

export function installChunkRecovery() {
  window.addEventListener('vite:preloadError', (event) => {
    if (recoverFromChunkError(new Error('Failed to fetch dynamically imported module'))) {
      event.preventDefault();
    }
  });
  window.addEventListener('unhandledrejection', (event) => {
    recoverFromChunkError(event.reason);
  });
  window.addEventListener('error', (event) => {
    recoverFromChunkError(event.error || event.message);
  });
}
