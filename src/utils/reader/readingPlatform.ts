/** How the reading timer learns that a reader is closing. */
export const createReadingPlatform = () => ({
  registerUnloadHandler(callback: () => void): () => void {
    window.addEventListener("beforeunload", callback);
    return () => window.removeEventListener("beforeunload", callback);
  },
});
