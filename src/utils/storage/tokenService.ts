/**
 * Secrets of earlier versions: one object in the settings, signed so that
 * changes from outside are noticed. (A JSON Web Token; it isn't encrypted.)
 */
import { v4 as uuid } from "uuid";
import { CommonTool, ConfigService } from "../core";

const STORE = "encryptedToken";
const FINGERPRINT = "fingerPrint";
const HEADER = '{"alg":"HS256","typ":"JWT"}';

type Secrets = Record<string, string>;

const encoder = new TextEncoder();

const toBase64Url = (data: ArrayBuffer) =>
  CommonTool.arrayBufferToBase64(data)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const fromBase64Url = (text: string) =>
  CommonTool.base64ToArrayBuffer(text.replace(/-/g, "+").replace(/_/g, "/"));
const encodeText = (text: string) =>
  toBase64Url(encoder.encode(text).buffer as ArrayBuffer);

const getFingerprint = () => {
  let value = ConfigService.getItem(FINGERPRINT);
  if (!value) {
    value = uuid().replace(/-/g, "");
    ConfigService.setItem(FINGERPRINT, value);
  }
  return value;
};

/** Pages served over plain http have no crypto.subtle. */
const hasCrypto = () => typeof crypto !== "undefined" && !!crypto.subtle;

const getSecret = async () => {
  const bytes = encoder.encode(getFingerprint());
  return CommonTool.arrayBufferToBase64(
    hasCrypto()
      ? await crypto.subtle.digest("SHA-256", bytes)
      : CommonTool.jsDigestSHA256(bytes)
  );
};

const signingKey = async () =>
  crypto.subtle.importKey(
    "raw",
    encoder.encode(await getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );

const pack = async (text: string): Promise<string> => {
  if (!hasCrypto()) return CommonTool.simpleEncrypt(text, await getSecret());
  const content = `${encodeText(HEADER)}.${encodeText(JSON.stringify(text))}`;
  const signature = await crypto.subtle.sign(
    "HMAC",
    await signingKey(),
    encoder.encode(content)
  );
  return `${content}.${toBase64Url(signature)}`;
};

/** Throws when the token was changed. */
const unpack = async (token: string): Promise<string> => {
  if (!hasCrypto()) return CommonTool.simpleDecrypt(token, await getSecret());
  const [header, payload, signature] = token.split(".");
  const isValid = await crypto.subtle.verify(
    "HMAC",
    await signingKey(),
    fromBase64Url(signature),
    encoder.encode(`${header}.${payload}`)
  );
  if (!isValid) throw new Error("Wrong signature");
  return JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
};

const load = async (): Promise<Secrets> => {
  const stored = ConfigService.getItem(STORE);
  if (!stored) return {};
  try {
    return JSON.parse(await unpack(stored)) || {};
  } catch {
    return {};
  }
};

const save = async (secrets: Secrets) =>
  ConfigService.setItem(STORE, await pack(JSON.stringify(secrets)));

class TokenService {
  static async getToken(key: string): Promise<string | null> {
    return (await load())[key] ?? null;
  }

  static async setToken(key: string, value: string): Promise<void> {
    await save({ ...(await load()), [key]: value });
  }

  static async deleteToken(key: string): Promise<void> {
    const { [key]: removed, ...rest } = await load();
    if (removed !== undefined) await save(rest);
  }
}

export default TokenService;
