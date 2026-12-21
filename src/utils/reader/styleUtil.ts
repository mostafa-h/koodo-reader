import { ConfigService } from "../core";
import { applyThemeColor, removeThemeColor } from "./themeUtil";

class styleUtil {
  /** Applies the app's accent colour chosen in Settings. */
  static applyTheme() {
    const themeColor = ConfigService.getReaderConfig("themeColor");
    if (themeColor && themeColor !== "default") {
      applyThemeColor(themeColor);
    } else {
      removeThemeColor();
    }
  }
}

export default styleUtil;
