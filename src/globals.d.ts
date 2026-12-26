/** What the browser and the scripts of index.html add to the known types. */
import "react";

declare module "react" {
  interface InputHTMLAttributes<T> {
    /** Lets the user choose a folder. */
    webkitdirectory?: string;
  }
}

declare global {
  interface File {
    /** Where the file is, when the app knows. */
    path?: string;
  }

  /** Small windows that ask something (utils/ui/dialogs). */
  const vex: any;
}
