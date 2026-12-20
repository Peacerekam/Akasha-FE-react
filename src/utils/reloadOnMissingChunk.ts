const LAST_RELOAD_KEY = "lastChunkReload";
const MIN_RELOAD_INTERVAL = 60_000;

// A tab opened before a deploy asks for chunks that no longer exist. Reloading gets the new
// version; the interval prevents a reload loop when the chunk fails for another reason.
export const reloadOnMissingChunk = () => {
  window.addEventListener("vite:preloadError", () => {
    const lastReload = Number(sessionStorage.getItem(LAST_RELOAD_KEY));
    if (Date.now() - lastReload < MIN_RELOAD_INTERVAL) return;

    sessionStorage.setItem(LAST_RELOAD_KEY, `${Date.now()}`);
    window.location.reload();
  });
};
