import {
  browserName,
  browserVersion,
  isElectron,
  osName,
  osVersion,
} from "react-device-detect";
import { UserRequest } from "../../assets/lib/kookit-extra-browser.min";
import { ConfigService } from "../core";
import toast from "react-hot-toast";
import i18n from "../../i18n";
import { handleExitApp } from "./common";
import { getServerRegion } from "../common";
import TokenService from "../storage/tokenService";
declare var window: any;
let userRequest: UserRequest | undefined;

const checkCloudUrlViaElectron = async (
  url: string
): Promise<string | null> => {
  try {
    const ipcRenderer = window.electronAPI;
    const result = await ipcRenderer.invoke("check-cloud-url", { url });
    if (result.ok) return null;
    const reasonMap: Record<string, string> = {
      dns_failed: i18n.t(
        "DNS resolution failed, please check your network or DNS settings"
      ),
      connection_refused: i18n.t(
        "Connection refused, the server may be down or blocked by a firewall"
      ),
      connection_reset: i18n.t(
        "Connection was reset, possibly due to a firewall or proxy"
      ),
      timeout: i18n.t(
        "Connection timed out, please check your network connection"
      ),
      ssl_error: i18n.t(
        "SSL certificate error, please check your system time and certificates"
      ),
      invalid_url: i18n.t("Invalid server URL"),
    };
    const readable = reasonMap[result.reason] || result.reason;
    return `${readable} (${result.code || result.reason}: ${result.detail})`;
  } catch (e) {
    return null;
  }
};

export const getDeviceName = async (): Promise<string> => {
  if (isElectron) {
    try {
      const ipcRenderer = window.electronAPI;
      const name = await ipcRenderer.invoke("get-device-name");
      return name?.trim() || "Desktop";
    } catch (e) {
      return "Desktop";
    }
  }
  return detectBrowser();
};

export const getTempToken = async () => {
  let userRequest = await getUserRequest();
  let response = await userRequest.getTempToken();
  if (response.code === 200) {
    return response;
  } else if (response.code === 401) {
    handleExitApp();
    return response;
  } else {
    toast.error(i18n.t("Fetch failed, error code") + ": " + response.msg);
    return response;
  }
};
export const fetchUserInfo = async () => {
  let userRequest = await getUserRequest();
  let response = await userRequest.getUserInfo();
  if (response.code === 401 || response.code === 10002) {
    handleExitApp();
  }
  return response;
};
export const updateUserConfig = async (config: any) => {
  let userRequest = await getUserRequest();
  let response = await userRequest.updateUserConfig(config);
  if (response.code === 200) {
  } else if (response.code === 401) {
    handleExitApp();
  } else {
    toast.error(i18n.t("Setup failed, error code") + ": " + response.msg);
  }
};
export const getUserRequest = async () => {
  if (userRequest) {
    return userRequest;
  }
  userRequest = new UserRequest(TokenService, ConfigService, getServerRegion());
  return userRequest;
};
export const resetUserRequest = () => {
  userRequest = undefined;
};
export const getOSName = () => {
  return isElectron ? osName : browserName;
};
export const detectBrowser = () => {
  var userAgent = navigator.userAgent;
  if (userAgent.indexOf("Edg") > -1) {
    return "Microsoft Edge";
  } else if (userAgent.indexOf("Chrome") > -1) {
    return "Chrome";
  } else if (userAgent.indexOf("Firefox") > -1) {
    return "Firefox";
  } else if (userAgent.indexOf("Safari") > -1) {
    return "Safari";
  } else if (userAgent.indexOf("Opera") > -1) {
    return "Opera";
  } else if (
    userAgent.indexOf("Trident") > -1 ||
    userAgent.indexOf("MSIE") > -1
  ) {
    return "Internet Explorer";
  }

  return "Unknown";
};
export const getOsVersionNumber = (): string => {
  return isElectron ? osVersion : browserVersion;
};
