/**
 * The library folder in the Android app. Android's webview has
 * showDirectoryPicker(), but it needs the app to do the picking and doesn't
 * remember the folder, so src-tauri/android/LocalFolder.kt does both. This
 * gives it the shape of the browser's own folder handles.
 */
interface FolderBridge {
  connect: () => void;
  call: (key: string, id: number, method: string, args: string) => void;
}
type Reply = { value?: any; error?: string; message?: string };

// A multiple of 3, so every part is complete base64 of its own.
const PART = 768 * 1024;

const bridge = (): FolderBridge | undefined =>
  typeof window === "undefined" ? undefined : (window as any).EbuckFolder;

export const hasNativeFolder = () => !!bridge();

let keyPromise: Promise<string> | null = null;
let nextId = 1;
const waiting = new Map<number, (reply: Reply) => void>();

const getKey = (native: FolderBridge) => {
  keyPromise ??= new Promise((resolve) => {
    const page = window as any;
    page.__EBUCK_FOLDER_KEY__ = (key: string) => {
      delete page.__EBUCK_FOLDER_KEY__;
      resolve(key);
    };
    page.__EBUCK_FOLDER_REPLY__ = (id: number, reply: Reply) => {
      const done = waiting.get(id);
      waiting.delete(id);
      done?.(reply);
    };
    native.connect();
  });
  return keyPromise;
};

const call = async (method: string, ...args: (string | number)[]) => {
  const native = bridge();
  if (!native) throw new DOMException("No folder support", "NotSupportedError");
  const key = await getKey(native);
  const id = nextId++;
  const reply = await new Promise<Reply>((resolve) => {
    waiting.set(id, resolve);
    native.call(key, id, method, JSON.stringify(args));
  });
  if (reply.error) throw new DOMException(reply.message, reply.error);
  return reply.value;
};

const toBase64 = (bytes: Uint8Array) => {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};

const fromBase64 = (base64: string) => {
  const text = atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes;
};

const readFile = async (path: string) => {
  const token = await call("openRead", path);
  const parts: Uint8Array<ArrayBuffer>[] = [];
  try {
    for (;;) {
      const part: string = await call("readPart", token);
      if (!part) return parts;
      parts.push(fromBase64(part));
    }
  } catch (error) {
    call("closeRead", token).catch(() => {});
    throw error;
  }
};

/** Sends the content over in parts; [finish] then puts it in its place. */
const send = async (content: Blob, finish: (token: number) => Promise<any>) => {
  const token: number = await call("openWrite");
  try {
    for (let i = 0; i < content.size; i += PART) {
      const part = await content.slice(i, i + PART).arrayBuffer();
      await call("writePart", token, toBase64(new Uint8Array(part)));
    }
    await finish(token);
  } catch (error) {
    call("dropWrite", token).catch(() => {});
    throw error;
  }
};

const writeFile = (path: string, content: Blob) =>
  send(content, (token) => call("finishWrite", token, path));

/** Shows Android's save screen; false when the user goes back. */
export const saveWithAndroid = async (content: Blob, name: string) => {
  const target: number | null = await call(
    "pickTarget",
    name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")
  );
  if (target === null) return false;
  try {
    await send(content, (token) => call("finishTarget", token, target));
  } catch (error) {
    // Leaves no empty file behind.
    call("dropTarget", target).catch(() => {});
    throw error;
  }
  return true;
};

const notFound = (path: string) => new DOMException(path, "NotFoundError");

class NativeFile {
  readonly kind = "file";
  constructor(
    readonly name: string,
    private path: string
  ) {}
  async getFile() {
    return new File(await readFile(this.path), this.name);
  }
  /** Nothing in the folder changes until close(). */
  async createWritable() {
    const content: BlobPart[] = [];
    return {
      write: async (part: string | ArrayBuffer) => {
        content.push(part);
      },
      close: () => writeFile(this.path, new Blob(content)),
    };
  }
}

class NativeFolder {
  readonly kind = "directory";
  constructor(
    readonly name: string,
    private path = ""
  ) {}
  private child(name: string) {
    return this.path ? `${this.path}/${name}` : name;
  }
  async getFileHandle(name: string, options?: { create?: boolean }) {
    const path = this.child(name);
    if (!options?.create && (await call("kind", path)) !== "file")
      throw notFound(path);
    return new NativeFile(name, path);
  }
  async getDirectoryHandle(name: string, options?: { create?: boolean }) {
    const path = this.child(name);
    if (options?.create) await call("makeDir", path);
    else if ((await call("kind", path)) !== "dir") throw notFound(path);
    return new NativeFolder(name, path);
  }
  async removeEntry(name: string) {
    await call("delete", this.child(name));
  }
  async *entries(): AsyncGenerator<[string, NativeFile | NativeFolder]> {
    const list: { name: string; isDir: boolean }[] = await call(
      "list",
      this.path
    );
    for (const { name, isDir } of list) {
      const Handle = isDir ? NativeFolder : NativeFile;
      yield [name, new Handle(name, this.child(name))];
    }
  }
  // Android keeps the permission; getNativeFolder() is null without it.
  async queryPermission() {
    return "granted";
  }
  async requestPermission() {
    return "granted";
  }
}

const toHandle = (name: string | null) =>
  name === null
    ? null
    : (new NativeFolder(name) as unknown as FileSystemDirectoryHandle);

/** The folder picked earlier, if the app may still use it. */
export const getNativeFolder = async () => toHandle(await call("name"));

/** Shows Android's folder chooser; null when the user goes back. */
export const pickNativeFolder = async () => toHandle(await call("pick"));

export const forgetNativeFolder = () => call("forget");
