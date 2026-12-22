interface VexDialogData {
  [key: string]: string;
}

interface VexDialogButton {
  text: string;
  type?: string;
  className?: string;
  click?: () => void;
}

interface VexAPI {
  dialog: {
    buttons: {
      YES: VexDialogButton;
      NO: VexDialogButton;
    };
    open(options: {
      message?: string;
      input?: string;
      buttons?: VexDialogButton[];
      callback: (data: VexDialogData | false) => void;
    }): void;
  };
}

/** Set on dropped files by react-dropzone, and on downloads (their address). */
interface File {
  path?: string;
}

interface Window {
  vex: VexAPI;
  learnMoreUrl?: string;
}

declare module "@mozilla/readability" {
  export class Readability {
    constructor(document: Document);
    parse(): any;
  }
}
