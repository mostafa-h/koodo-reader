/**
 * Keeps the screen on while someone reads. The Android app has its own switch
 * for it (src-tauri/android/MainActivity.kt); browsers and Windows have the
 * Screen Wake Lock API. Without any sign of a reader for a while the device
 * may turn its screen off as usual, so a book left open doesn't use up the
 * battery.
 */
export const AWAKE_MS = 10 * 60 * 1000;

interface NativeScreen {
  keepScreenOn?: (isOn: boolean) => void;
}

export class KeepAwake {
  private isOn = false;
  private isStopped = false;
  private lock: { release: () => Promise<void> } | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    document.addEventListener("visibilitychange", this.onVisible);
    this.stay();
  }

  /** The reader did something: starts the time again. */
  stay() {
    if (this.isStopped) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.set(false), AWAKE_MS);
    if (!this.isOn) this.set(true);
  }

  stop() {
    this.isStopped = true;
    if (this.timer) clearTimeout(this.timer);
    document.removeEventListener("visibilitychange", this.onVisible);
    this.set(false);
  }

  private set(isOn: boolean) {
    this.isOn = isOn;
    const native = (window as any).EbuckSystemBars as NativeScreen | undefined;
    if (native?.keepScreenOn) native.keepScreenOn(isOn);
    else if (isOn) void this.request();
    else this.release();
  }

  private release() {
    this.lock?.release().catch(() => {});
    this.lock = null;
  }

  private async request() {
    try {
      const lock = await (navigator as any).wakeLock?.request("screen");
      if (!lock) return;
      this.release();
      this.lock = lock;
      if (!this.isOn) this.release();
    } catch {
      // Not allowed now, for example with a low battery.
    }
  }

  /** Browsers let go of the lock while the window is hidden. */
  private onVisible = () => {
    if (document.visibilityState === "visible" && this.isOn) this.set(true);
  };
}
