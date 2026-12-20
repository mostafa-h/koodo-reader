/**
 * Read aloud for the open reader, on foliate-js's tts.js: it reads the page
 * sentence by sentence, highlights the sentence and turns pages to follow.
 *
 * System voices (speechSynthesis) work everywhere. Voice plugins make audio
 * through the Electron app (TTSUtil.getAudioPath), so they work there only.
 * The voice and speed are the old reader's settings (voiceName, voiceEngine,
 * voiceSpeed), so both readers use the same choice.
 */
import { Howl } from "howler";
import { isElectron } from "react-device-detect";
import { Overlayer } from "../../engine/foliate/overlayer.js";
import { textWalker } from "../../engine/foliate/text-walker.js";
import {
  speechRate,
  ssmlSegments,
  type SpeechSegment,
} from "../../engine/reader/speech";
import TTSUtil from "../../utils/reader/ttsUtil";
import { getAllVoices, getFormatFromAudioPath } from "../../utils/common";
import { ConfigService } from "../../utils/core";
import type PluginModel from "../../models/Plugin";

declare var window: any;

export type ReadAloudState = "idle" | "loading" | "playing" | "paused";

/** A voice the reader can use. `engine` is "system" or a plugin's key. */
export interface VoiceOption {
  name: string;
  engine: string;
  label: string;
  lang: string;
}

const HIGHLIGHT_KEY = "ebuck-read-aloud";
const HIGHLIGHT_COLOR = "rgba(96, 165, 250, 0.45)";

/** The system's voices; some browsers list them only after a moment. */
export const systemVoices = async (): Promise<SpeechSynthesisVoice[]> => {
  const synth = window.speechSynthesis as SpeechSynthesis | undefined;
  if (!synth) return [];
  const now = synth.getVoices();
  if (now.length) return now;
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener?.("voiceschanged", done);
      resolve(synth.getVoices());
    };
    synth.addEventListener?.("voiceschanged", done);
    setTimeout(done, 1500);
  });
};

/** System voices, then plugin voices (Electron only). */
export const voiceOptions = async (
  plugins: PluginModel[] | null
): Promise<VoiceOption[]> => {
  const list: VoiceOption[] = (await systemVoices()).map((v) => ({
    name: v.name,
    engine: "system",
    label: v.name,
    lang: v.lang,
  }));
  if (isElectron && plugins?.length) {
    for (const v of getAllVoices(plugins) as any[]) {
      list.push({
        name: v.name,
        engine: v.plugin,
        label: String(v.displayName || v.name),
        lang: String(v.locale || v.language || ""),
      });
    }
  }
  return list;
};

/** The stored voice, if it is still there; else one in the book's language. */
export const chosenVoice = (voices: VoiceOption[], language = "") => {
  const name = ConfigService.getReaderConfig("voiceName");
  const engine = ConfigService.getReaderConfig("voiceEngine") || "system";
  const stored = voices.find((v) => v.name === name && v.engine === engine);
  if (stored) return stored;
  const lang = (language || navigator.language || "").toLowerCase();
  const base = lang.split("-")[0];
  const system = voices.filter((v) => v.engine === "system");
  return (
    system.find((v) => v.lang.toLowerCase() === lang) ||
    system.find((v) => v.lang.toLowerCase().split(/[-_]/)[0] === base) ||
    system.find((v) => (v as any).default) ||
    system[0] ||
    voices[0] ||
    null
  );
};

type SpeakResult = "end" | "stopped" | "error";

interface Speaker {
  speak(text: string, isFirst: boolean): Promise<SpeakResult>;
  /** Starts making the audio for a sentence that comes next, if it helps. */
  prepare?(text: string): void;
  stop(): void;
}

class SystemSpeaker implements Speaker {
  private utterance: SpeechSynthesisUtterance | null = null;
  constructor(
    private voice: SpeechSynthesisVoice | undefined,
    private rate: number
  ) {}
  speak(text: string) {
    const synth = window.speechSynthesis as SpeechSynthesis | undefined;
    if (!synth) return Promise.resolve<SpeakResult>("error");
    return new Promise<SpeakResult>((resolve) => {
      const u = new SpeechSynthesisUtterance(TTSUtil.applyTextRules(text));
      if (this.voice) {
        u.voice = this.voice;
        u.lang = this.voice.lang;
      }
      u.rate = this.rate;
      u.onend = () => resolve("end");
      u.onerror = (event) =>
        resolve(
          event.error === "interrupted" || event.error === "canceled"
            ? "stopped"
            : "error"
        );
      // Kept so it is not collected before it ends (Chrome stops firing
      // "end" for collected utterances).
      this.utterance = u;
      synth.cancel();
      synth.speak(u);
    });
  }
  stop() {
    this.utterance = null;
    window.speechSynthesis?.cancel();
  }
}

class PluginSpeaker implements Speaker {
  private player: Howl | null = null;
  private finish: ((r: SpeakResult) => void) | null = null;
  private audio = new Map<string, Promise<string | null>>();
  constructor(
    private plugin: PluginModel,
    private voice: any,
    private rate: number
  ) {}
  private audioFor(text: string, isFirst: boolean) {
    let path = this.audio.get(text);
    if (!path) {
      path = TTSUtil.getAudioPath(
        text,
        this.rate * 100 - 100,
        this.plugin.key,
        this.plugin,
        this.voice,
        isFirst
      ).catch((err: unknown) => {
        console.error(err);
        return null;
      });
      this.audio.set(text, path);
      // Only the next few sentences are kept.
      if (this.audio.size > 8) {
        this.audio.delete(this.audio.keys().next().value as string);
      }
    }
    return path;
  }
  prepare(text: string) {
    this.audioFor(text, false);
  }
  async speak(text: string, isFirst: boolean) {
    const path = await this.audioFor(text, isFirst);
    if (!path || typeof path !== "string") return "error";
    return new Promise<SpeakResult>((resolve) => {
      this.finish = resolve;
      const player = new Howl({
        src: [path],
        format: [getFormatFromAudioPath(path)],
        onend: () => resolve("end"),
        onloaderror: () => resolve("error"),
        onplayerror: () => resolve("error"),
      });
      this.player = player;
      player.play();
    });
  }
  stop() {
    this.player?.stop();
    this.player?.unload();
    this.player = null;
    this.finish?.("stopped");
    this.finish = null;
  }
}

/** Waits until a PDF page's text layer has been drawn, or a while.
 * Comic pages have no text layer, so there is nothing to wait for. */
const pageTextReady = async (doc: Document) => {
  if (!doc.querySelector(".textLayer")) return;
  for (let i = 0; i < 30; i++) {
    if (doc.querySelector(".textLayer span")) return;
    await new Promise((r) => setTimeout(r, 100));
  }
};

/** Pages in a row without text before reading stops (scans, comics). */
const MAX_EMPTY_PAGES = 5;

export class ReadAloud {
  state: ReadAloudState = "idle";
  private run = 0;
  private tts: any = null;
  private segments: SpeechSegment[] = [];
  private pos = 0;
  private speaker: Speaker | null = null;
  private spoken = 0;

  constructor(
    private view: any,
    private plugins: () => PluginModel[] | null,
    private onState: (state: ReadAloudState) => void,
    private onError: (reason: "voice" | "audio" | "text") => void
  ) {}

  private set(state: ReadAloudState) {
    this.state = state;
    this.onState(state);
  }

  private async makeSpeaker(voice: VoiceOption | null): Promise<Speaker> {
    const rate = speechRate(ConfigService.getReaderConfig("voiceSpeed"));
    if (voice && voice.engine !== "system") {
      const plugin = this.plugins()?.find((p) => p.key === voice.engine);
      const pluginVoice = (plugin?.voiceList as any[] | undefined)?.find(
        (v) => v.name === voice.name
      );
      if (plugin && pluginVoice && isElectron) {
        return new PluginSpeaker(plugin, pluginVoice, rate);
      }
    }
    const system = (await systemVoices()).find((v) => v.name === voice?.name);
    return new SystemSpeaker(system, rate);
  }

  /** The documents on screen, in reading order. */
  private contents(): { doc: Document; index?: number; overlayer?: any }[] {
    return (this.view?.renderer?.getContents?.() ?? []).filter(
      (c: any) => c?.doc
    );
  }

  private async makeTTS(doc: Document) {
    if (this.view?.isFixedLayout) await pageTextReady(doc);
    const { TTS } = await import("../../engine/foliate/tts.js");
    this.tts = new TTS(
      doc,
      textWalker,
      (range: Range) => this.highlight(range),
      "sentence"
    );
  }

  /** Starts reading where the page is, or at `from` (a selection). */
  async start(voice: VoiceOption | null, from?: Range) {
    this.stop();
    const run = ++this.run;
    this.set("loading");
    this.speaker = await this.makeSpeaker(voice);
    this.spoken = 0;
    const docs = this.contents();
    const fromDoc = from?.startContainer?.ownerDocument;
    const doc =
      (fromDoc && docs.find((c) => c.doc === fromDoc)?.doc) || docs[0]?.doc;
    if (!doc) {
      this.set("idle");
      return;
    }
    await this.makeTTS(doc);
    if (run !== this.run) return;
    const range: Range | undefined =
      from ??
      (this.view.isFixedLayout ? undefined : this.view.lastLocation?.range);
    let ssml: string | undefined;
    if (range && range.startContainer?.ownerDocument === doc) {
      try {
        ssml = this.tts.from(range);
      } catch {
        ssml = undefined;
      }
    }
    if (!ssml) ssml = this.tts.start();
    this.segments = ssmlSegments(ssml);
    this.pos = 0;
    // A page of a fixed-layout book with no text (a scan or a comic page):
    // say so rather than turning pages in silence.
    if (!this.segments.length && this.view.isFixedLayout) {
      this.onError("text");
      this.stop();
      return;
    }
    this.loop(run);
  }

  /** Uses a new voice or speed from the current sentence on. */
  async changeVoice(voice: VoiceOption | null) {
    if (this.state === "idle") return;
    const wasPaused = this.state === "paused";
    const run = ++this.run;
    this.speaker?.stop();
    const speaker = await this.makeSpeaker(voice);
    if (run !== this.run) return;
    this.speaker = speaker;
    this.spoken = 0;
    if (!wasPaused) this.loop(run);
  }

  pause() {
    if (this.state !== "playing" && this.state !== "loading") return;
    this.run++;
    this.speaker?.stop();
    this.set("paused");
  }

  resume() {
    if (this.state !== "paused" || !this.tts) return;
    const run = ++this.run;
    this.loop(run);
  }

  /** Skips to the next or previous sentence. */
  skip(step: 1 | -1) {
    if (!this.tts || this.state === "idle") return;
    const run = ++this.run;
    this.speaker?.stop();
    const target = this.pos + step;
    if (target >= 0 && target < this.segments.length) {
      this.pos = target;
    } else if (step < 0) {
      const ssml = this.tts.prev();
      const prev = ssmlSegments(ssml);
      if (prev.length) {
        this.segments = prev;
        this.pos = prev.length - 1;
      } else {
        this.pos = 0;
      }
    } else {
      this.pos = this.segments.length;
    }
    if (this.state === "paused") {
      const seg = this.segments[this.pos];
      if (seg?.mark) this.tts.setMark(seg.mark);
      return;
    }
    this.loop(run);
  }

  stop() {
    this.run++;
    this.speaker?.stop();
    this.speaker = null;
    this.tts = null;
    this.segments = [];
    this.pos = 0;
    this.clearHighlight();
    if (this.state !== "idle") this.set("idle");
  }

  private async loop(run: number) {
    while (run === this.run) {
      while (this.pos < this.segments.length) {
        const seg = this.segments[this.pos];
        if (seg.mark) this.tts.setMark(seg.mark);
        if (this.state !== "playing") this.set("playing");
        const next = this.segments[this.pos + 1];
        if (next) this.speaker?.prepare?.(next.text);
        const result = await this.speaker!.speak(seg.text, this.spoken === 0);
        if (run !== this.run) return;
        if (result === "error") {
          this.onError(this.spoken === 0 ? "voice" : "audio");
          this.stop();
          return;
        }
        this.spoken++;
        this.pos++;
      }
      let ssml: string | undefined = this.tts?.next();
      if (!ssml) ssml = await this.nextPage(run);
      if (run !== this.run) return;
      if (ssml === undefined) {
        this.stop();
        return;
      }
      this.segments = ssmlSegments(ssml);
      this.pos = 0;
    }
  }

  /**
   * Moves on to the next document with text: the next page of a spread,
   * the next page of a PDF or comic, or the next chapter. Undefined at the
   * end of the book.
   */
  private async nextPage(run: number): Promise<string | undefined> {
    for (let empty = 0; empty <= MAX_EMPTY_PAGES; empty++) {
      const current: Document | undefined = this.tts?.doc;
      const docs = this.contents();
      const at = docs.findIndex((c) => c.doc === current);
      let doc: Document | undefined =
        at >= 0 && at < docs.length - 1 ? docs[at + 1].doc : undefined;
      if (!doc) {
        const before = docs.map((c) => c.doc);
        const renderer = this.view.renderer;
        for (let tries = 0; tries < 2 && !doc; tries++) {
          if (this.view.isFixedLayout) await renderer.next();
          else await renderer.nextSection();
          if (run !== this.run) return undefined;
          const after = this.contents().map((c) => c.doc);
          doc = after.find((d) => !before.includes(d));
        }
        if (!doc) return undefined;
      }
      this.clearHighlight();
      await this.makeTTS(doc);
      if (run !== this.run) return undefined;
      const ssml = this.tts.start();
      if (ssmlSegments(ssml).length) return ssml;
    }
    this.onError("text");
    return undefined;
  }

  private highlight(range: Range) {
    const doc = range.startContainer?.ownerDocument;
    if (!doc) return;
    this.clearHighlight();
    const content = this.contents().find((c) => c.doc === doc);
    if (content?.overlayer) {
      content.overlayer.add(HIGHLIGHT_KEY, range, Overlayer.highlight, {
        color: HIGHLIGHT_COLOR,
      });
    } else {
      const win: any = doc.defaultView;
      if (win?.CSS?.highlights && win.Highlight) {
        if (!doc.getElementById(HIGHLIGHT_KEY)) {
          const style = doc.createElement("style");
          style.id = HIGHLIGHT_KEY;
          style.textContent = `::highlight(${HIGHLIGHT_KEY}) { background-color: ${HIGHLIGHT_COLOR}; }`;
          doc.head?.append(style);
        }
        win.CSS.highlights.set(HIGHLIGHT_KEY, new win.Highlight(range));
      }
    }
    this.follow(range);
  }

  /** Turns or scrolls the page so the sentence is on screen. */
  private follow(range: Range) {
    const renderer = this.view?.renderer;
    if (!renderer?.scrollToAnchor || this.view.isFixedLayout) return;
    if (renderer.scrolled) {
      const frame = (
        range.startContainer.ownerDocument?.defaultView
          ?.frameElement as HTMLElement | null
      )?.getBoundingClientRect();
      const rect = range.getBoundingClientRect();
      const box = (renderer as HTMLElement).getBoundingClientRect();
      const top = (frame?.top ?? 0) + rect.top;
      const bottom = (frame?.top ?? 0) + rect.bottom;
      if (top >= box.top && bottom <= box.bottom) return;
    }
    renderer.scrollToAnchor(range);
  }

  private clearHighlight() {
    for (const c of this.contents()) {
      c.overlayer?.remove?.(HIGHLIGHT_KEY);
      (c.doc.defaultView as any)?.CSS?.highlights?.delete?.(HIGHLIGHT_KEY);
    }
  }
}
