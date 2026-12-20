import toast from "react-hot-toast";
import {
  ThirdpartyRequest,
} from "../../assets/lib/kookit-extra-browser.min";
import { ConfigService } from "../core";
import i18n from "../../i18n";
import { handleExitApp } from "./common";
import { getServerRegion } from "../common";
import TokenService from "../storage/tokenService";
let thirdpartyRequest: ThirdpartyRequest | undefined;
export const getThirdpartyRequest = async () => {
  if (thirdpartyRequest) {
    return thirdpartyRequest;
  }
  thirdpartyRequest = new ThirdpartyRequest(
    TokenService,
    ConfigService,
    getServerRegion()
  );
  return thirdpartyRequest;
};
export const resetThirdpartyRequest = () => {
  thirdpartyRequest = undefined;
};
export const encryptToken = async (service: string, config: any) => {
  let syncToken = JSON.stringify(config);
  let thirdpartyRequest = await getThirdpartyRequest();
  let response = await thirdpartyRequest.encryptToken({
    token: syncToken,
  });
  if (response.code === 200) {
    await TokenService.setToken(
      service + "_token",
      response.data.encrypted_token
    );
    return response;
  } else if (response.code === 401) {
    handleExitApp();
    return response;
  } else {
    toast.error(i18n.t("Encryption failed, error code") + ": " + response.msg);
    if (response.code === 20004) {
      toast(
        i18n.t("Please login again to update your membership on this device")
      );
    }
    return response;
  }
};
export const decryptToken = async (service: string) => {
  let thirdpartyRequest = await getThirdpartyRequest();
  let encryptedToken = await TokenService.getToken(service + "_token");
  if (!encryptedToken || encryptedToken === "{}") {
    return {};
  }
  let response = await thirdpartyRequest.decryptToken({
    encrypted_token: encryptedToken,
  });
  if (response.code === 200) {
    return response;
  } else if (response.code === 401) {
    handleExitApp();
    return response;
  } else {
    toast.error(i18n.t("Decryption failed, error code") + ": " + response.msg);
    if (response.code === 20004) {
      toast(
        i18n.t("Please login again to update your membership on this device")
      );
    }
    return response;
  }
};
export const getCloudSyncToken = async () => {
  let thirdpartyRequest = await getThirdpartyRequest();
  let response = await thirdpartyRequest.getSyncToken();
  if (response.code === 200) {
    return response;
  } else if (response.code === 401) {
    handleExitApp();
    return {};
  } else if (response.code === 20004) {
    return {};
  } else {
    toast.error(i18n.t("Fetch failed, error code") + ": " + response.msg);
    return {};
  }
};
export const authThirdToken = async (
  provider: string,
  code: string,
  redirectUri: string
) => {
  if (provider === "microsoft_exp") {
    provider = "microsoft";
  }
  let thirdpartyRequest = await getThirdpartyRequest();
  let response = await thirdpartyRequest.authThirdToken({
    provider: provider,
    redirect_uri: redirectUri,
    code,
  });
  if (response.code === 200) {
    return response;
  } else if (response.code === 401) {
    handleExitApp();
    return response;
  } else {
    toast.error(
      i18n.t("Authorization failed, error code") + ": " + response.msg
    );
    return response;
  }
};
export const refreshThirdToken = async (
  provider: string,
  refresh_token: string
) => {
  if (provider === "microsoft_exp") {
    provider = "microsoft";
  }
  let thirdpartyRequest = await getThirdpartyRequest();
  let response = await thirdpartyRequest.refreshThirdToken({
    provider,
    refresh_token,
  });
  if (response.code === 200) {
    return response;
  } else if (response.code === 401) {
    handleExitApp();
    return response;
  } else {
    toast.error(
      i18n.t("Authorization failed, error code") + ": " + response.msg
    );
    return response;
  }
};
