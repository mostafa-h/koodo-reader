/** Clears what the removed app lock left behind: its method and secrets. */
import TokenService from "./tokenService";

const LOCK_TOKENS = [
  "protection_method",
  "protection_password",
  "protection_pin",
];

export const clearAppLock = async () => {
  for (const key of LOCK_TOKENS) {
    if (await TokenService.getToken(key)) await TokenService.deleteToken(key);
  }
};
