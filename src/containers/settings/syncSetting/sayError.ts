import toast from "react-hot-toast";
import i18n from "../../../i18n";

/** The error's own text, translated if it is one of the app's. */
export const sayError = (error: unknown) => {
  console.error("Sync failed", error);
  const text = error instanceof Error ? error.message : String(error);
  toast.error(String(i18n.t(text, { nsSeparator: false })));
};
