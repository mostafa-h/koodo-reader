import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import React, { useEffect, useRef, useState } from "react";
import "./importLocal.css";
import BookModel from "../../models/Book";
import { Trans } from "react-i18next";
import Dropzone from "react-dropzone";
import BookUtil from "../../utils/file/bookUtil";
import toast from "react-hot-toast";
import DOMPurify from "dompurify";
import { CommonTool, ConfigService } from "../../utils/core";
import CoverUtil from "../../utils/file/coverUtil";
import { Readability } from "@mozilla/readability";
import {
  calculateFileMD5,
  supportedFormats,
  throttle,
  vexPromptAsync,
} from "../../utils/common";
import DatabaseService from "../../utils/storage/databaseService";
import { useAppStore } from "../../store/useAppStore";
import { readImportRecord } from "../../engine/importRecord";

export interface ImportLocalProps {
  handleDrag: (isDrag: boolean) => void;
}

export interface ImportLocalState {
  isOpenFile: boolean;
  isMoreOptionsVisible: boolean;
  width: number;
}

// Convert supportedFormats to react-dropzone v14+ accept format
// Key is MIME type, value is array of file extensions
const supportedFormatsAccept = supportedFormats.reduce<
  Record<string, string[]>
>((obj, ext) => {
  const extension = ext.replace(".", "");
  const mimeType = CommonTool.getMimeType(extension);
  if (mimeType) {
    if (!obj[mimeType]) obj[mimeType] = [];
    obj[mimeType].push(ext);
  }
  return obj;
}, {});
declare var window: any;

const ImportLocal = (props: ImportLocalProps) => {
  const books = useAppStore((s) => s.manager.books);
  const isCollapsed = useAppStore((s) => s.sidebar.isCollapsed);
  const deletedBooks = useAppStore((s) => s.manager.deletedBooks);
  const mode = useAppStore((s) => s.sidebar.mode);
  const shelfTitle = useAppStore((s) => s.sidebar.shelfTitle);
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const handleReadingBook = useAppStore((s) => s.handleReadingBook);
  const handleImportBookFunc = useAppStore((s) => s.handleImportBookFunc);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const handleMode = useAppStore((s) => s.handleMode);
  const [state, setStateObj] = useState<ImportLocalState>(() => ({
    isOpenFile: false,
    width: document.body.clientWidth,
    isMoreOptionsVisible: false,
  }));
  const stateRef = useRef<ImportLocalState>(state);
  const setState = (
    patch:
      | Partial<ImportLocalState>
      | ((prev: ImportLocalState) => Partial<ImportLocalState>)
  ) => {
    const prev = stateRef.current;
    const partial =
      typeof patch === "function"
        ? (patch as (prev: ImportLocalState) => Partial<ImportLocalState>)(
            prev
          )
        : patch;
    const next = { ...prev, ...partial };
    stateRef.current = next;
    setStateObj(next);
  };
  const resizeHandlerRef = useRef<(() => void) | null>(null);
  const getMd5WithBrowserRef = useRef<((file: File) => Promise<void>) | null>(
    null
  );
  const handleURLImportRef = useRef<
    ((e?: React.MouseEvent, externalUrl?: string) => Promise<void>) | null
  >(null);

  useEffect(() => {
    resizeHandlerRef.current = throttle(() => {
      setState({ width: document.body.clientWidth });
    });
    const resizeHandler = resizeHandlerRef.current;
    window.addEventListener("resize", resizeHandler);
    handleImportBookFunc((file: File) =>
      getMd5WithBrowserRef.current!(file)
    );

    return () => {
      if (resizeHandlerRef.current) {
        window.removeEventListener("resize", resizeHandlerRef.current);
        resizeHandlerRef.current = null;
      }
    };
  }, []);
  const handleJump = (book: BookModel) => {
    ConfigService.setItem("tempBook", JSON.stringify(book));
    BookUtil.redirectBook(book);
    navigate("/manager/home");
  };
  const handleAddBook = (
    book: BookModel,
    buffer: ArrayBuffer
  ) => {
    return new Promise<void>(async (resolve) => {
      toast.loading(
        t("Importing") + ": " + book.name.substring(0, 50),
        {
          id: "add-book",
        }
      );
      let isImportPath =
        ConfigService.getReaderConfig("isImportPath") === "yes";
      const isPreventAdd =
        ConfigService.getReaderConfig("isPreventAdd") === "yes";
      if (stateRef.current.isOpenFile) {
        if (isPreventAdd) {
          //ignore
        } else if (isImportPath) {
          await CoverUtil.addCover(book);
          //ignore
        } else {
          await BookUtil.addBook(
            book.key,
            book.format.toLowerCase(),
            buffer
          );
          await CoverUtil.addCover(book);
        }
        if (isPreventAdd) {
          handleJump(book);
          setState({ isOpenFile: false });
          toast.dismiss("add-book");
          return resolve();
        }
      } else {
        if (!isImportPath) {
          await BookUtil.addBook(
            book.key,
            book.format.toLowerCase(),
            buffer
          );
        }

        await CoverUtil.addCover(book);
      }

      handleReadingBook(book);
      ConfigService.setListConfig(book.key, "recentBooks");
      DatabaseService.saveRecord(book, "books")
        .then(() => {
          handleFetchBooks();
          if (mode === "shelf") {
            ConfigService.setMapConfig(
              shelfTitle,
              book.key,
              "shelfList"
            );
          }
          toast.success(
            t("Addition successful") +
              ": " +
              book.name.substring(0, 50),
            {
              id: "add-book",
            }
          );
          setTimeout(() => {
            stateRef.current.isOpenFile && handleJump(book);
            if (
              ConfigService.getReaderConfig("isOpenInMain") === "yes" &&
              stateRef.current.isOpenFile
            ) {
              setState({ isOpenFile: false });
              return;
            }
            setState({ isOpenFile: false });
            // Books added from Discover stay on Discover, so browsing can go on.
            if (!window.location.hash.startsWith("#/manager/discover")) {
              navigate("/manager/home");
            }
          }, 100);
          return resolve();
        })
        .catch((error) => {
          console.error(error, book.name);
          toast.error(
            t("Import failed") + ": " + book.name.substring(0, 50),
            {
              duration: 4000,
              id: "add-book",
            }
          );
          return resolve();
        });
    });
  };

  const getMd5WithBrowser = async (file: File) => {
    return new Promise<void>(async (resolve) => {
      let md5 = "";
      try {
        md5 = await calculateFileMD5(file);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        console.error(error);
        toast.error(
          t("Import failed") + ": " + file.name + " - " + errorMessage,
          { duration: 4000 }
        );
        setState({ isOpenFile: false });
        return resolve();
      }
      if (!md5) {
        console.error("md5 error", file.name);
        toast.error(t("Import failed") + ": " + file.name, {
          duration: 4000,
        });
        setState({ isOpenFile: false });
        return resolve();
      } else {
        try {
          await handleBook(file, md5);
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          toast.error(errorMessage);
          console.error(error);
        }

        return resolve();
      }
    });
  };

  getMd5WithBrowserRef.current = getMd5WithBrowser;

  const handleBook = (file: File, md5: string) => {
    let extension = (file.name as string)
      .split(".")
      .reverse()[0]
      .toLocaleLowerCase();
    let bookName = file.name.substr(0, file.name.length - extension.length - 1);
    return new Promise<void>(async (resolve) => {
      let isRepeat = false;
      let repeatBook: BookModel | null = await BookUtil.getBookByMd5(md5);
      if (repeatBook) {
        isRepeat = true;
        if (books && books.length > 0) {
          books.forEach((item) => {
            if (item.key === repeatBook!.key) {
              toast.error(t("Duplicate book"));
              return resolve();
            }
          });
        }
        if (deletedBooks && deletedBooks.length > 0) {
          deletedBooks.forEach((item) => {
            if (item.key === repeatBook!.key) {
              toast.error(t("Duplicate book in trash bin"));
              return resolve();
            }
          });
        }
        return resolve();
      }
      if (!isRepeat) {
        // The database record keeps the original path or URL when there is
        // one, else the file name.
        const recordPath = file.path || file.name;
        let reader = new FileReader();
        reader.onload = async (event) => {
          if (!event.target) {
            console.error("e.target error", bookName);
            toast.error(t("Import failed") + ": " + bookName, {
              duration: 4000,
            });
            return resolve();
          }
          const file_content = event.target.result as ArrayBuffer;
          await processBookContent(
            bookName,
            extension,
            md5,
            file_content,
            file.size,
            recordPath,
            resolve
          );
        };
        reader.onerror = () => {
          console.error("reader error", bookName);
          toast.error(t("Import failed") + ": " + bookName, {
            duration: 4000,
          });
          return resolve();
        };
        reader.readAsArrayBuffer(file);
      }
    });
  };

  const processBookContent = async (
    bookName: string,
    extension: string,
    md5: string,
    file_content: ArrayBuffer,
    fileSize: number,
    recordPath: string,
    resolve: (value: void) => void
  ) => {
    await importBookSource(
      bookName,
      extension,
      md5,
      file_content,
      fileSize,
      recordPath
    );
    return resolve();
  };

  const askPdfPassword = async (incorrect: boolean) => {
    const answer = await vexPromptAsync(
      incorrect
        ? t("Incorrect password, please try again")
        : t("This PDF needs a password"),
      "",
      ""
    );
    return typeof answer === "string" ? answer : "";
  };

  // 从文件内容生成书籍元数据并入库（原 processBookContent 的核心逻辑）
  const importBookSource = async (
    bookName: string,
    extension: string,
    md5: string,
    file_content: ArrayBuffer,
    fileSize: number,
    recordPath: string
  ): Promise<BookModel | null> => {
    let result: BookModel;
    try {
      const record = await readImportRecord({
        fileTitle: bookName,
        extension,
        md5,
        size: fileSize,
        path: recordPath,
        data: file_content,
        askPassword: askPdfPassword,
      });
      result = record.book as BookModel;

    } catch (error) {
      console.error(error, bookName);
      toast.error(t("Import failed") + ": " + bookName, {
        duration: 4000,
      });
      return null;
    }

    // get metadata failed
    if (!result || !result.key) {
      console.error("get metadata failed", bookName);
      toast.error(t("Import failed") + ": " + bookName, {
        duration: 4000,
      });
      return null;
    }
    await handleAddBook(
      result as BookModel,
      file_content as ArrayBuffer
    );

    return result as BookModel;
  };

  const decodeHtmlEntities = (value: string) => {
    if (!value) return "";
    const doc = new DOMParser().parseFromString(value, "text/html");
    return doc.documentElement.textContent || value;
  };

  const escapeHtmlValue = (value: string) => {
    return (value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  };

  const makeUrlsAbsolute = (rootDoc: Document, baseUrl: string) => {
    const toAbs = (value: string | null) => {
      if (!value) return value;
      if (value.startsWith("data:")) return value;
      try {
        return new URL(value, baseUrl).toString();
      } catch {
        return value;
      }
    };

    rootDoc.querySelectorAll("a[href]").forEach((a) => {
      const href = a.getAttribute("href");
      const next = toAbs(href);
      if (next) a.setAttribute("href", next);
    });
    rootDoc.querySelectorAll("img[src]").forEach((img) => {
      const src = img.getAttribute("src");
      const next = toAbs(src);
      if (next) img.setAttribute("src", next);
    });
    ["data-src", "data-original", "data-lazy-src"].forEach((attr) => {
      rootDoc.querySelectorAll(`img[${attr}]`).forEach((img) => {
        const value = img.getAttribute(attr);
        const next = toAbs(value);
        if (next) img.setAttribute(attr, next);
      });
    });
    rootDoc.querySelectorAll("link[href]").forEach((l) => {
      const href = l.getAttribute("href");
      const next = toAbs(href);
      if (next) l.setAttribute("href", next);
    });
  };

  const fetchImageAsDataUrl = async (imageUrl: string): Promise<string | null> => {
    if (!imageUrl || imageUrl.startsWith("data:")) {
      return imageUrl || null;
    }
    if (imageUrl.startsWith("blob:")) {
      return null;
    }
    try {
      const response = await fetch(imageUrl);
      if (!response.ok) return null;
      const blob = await response.blob();
      const contentType = (
        response.headers.get("content-type") ||
        blob.type ||
        ""
      ).toLowerCase();
      if (contentType && !contentType.startsWith("image/")) {
        return null;
      }
      return await CoverUtil.blobToBase64(blob);
    } catch {
      return null;
    }
  };

  const resolveImageUrl = (img: Element): string | null => {
    const candidates = [
      img.getAttribute("src"),
      img.getAttribute("data-src"),
      img.getAttribute("data-original"),
      img.getAttribute("data-lazy-src"),
    ].filter(Boolean) as string[];

    for (const value of candidates) {
      if (value.startsWith("data:")) {
        if (value.length > 200) return value;
        continue;
      }
      if (!value.startsWith("blob:")) return value;
    }
    return null;
  };

  const embedImagesAsBase64 = async (rootDoc: Document, toastId: string) => {
    const images = Array.from(rootDoc.querySelectorAll("img"));
    const total = images.length;
    if (total === 0) return;

    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      const imageUrl = resolveImageUrl(img);
      if (!imageUrl) continue;

      if (imageUrl.startsWith("data:")) {
        img.setAttribute("src", imageUrl);
        continue;
      }

      const dataUrl = await fetchImageAsDataUrl(imageUrl);
      if (dataUrl) {
        img.setAttribute("src", dataUrl);
        img.removeAttribute("data-src");
        img.removeAttribute("data-original");
        img.removeAttribute("data-lazy-src");
        img.removeAttribute("srcset");
      }

      const pct = Math.round(((i + 1) / total) * 100);
      toast.loading(t("Downloading") + ": " + pct + "%", {
        id: toastId,
        position: "bottom-center",
      });
    }
  };

  const importHtmlFromURL = async (
    url: string,
    urlFileName: string,
    toastId: string
  ) => {
    toast.loading(t("Downloading") + ": 0%", {
      id: toastId,
      position: "bottom-center",
    });
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const contentType = (
      response.headers.get("content-type") || ""
    ).toLowerCase();
    const looksLikeHtml =
      contentType.includes("text/html") ||
      contentType.includes("application/xhtml+xml") ||
      contentType.includes("text/plain") ||
      contentType.includes("application/xml") ||
      contentType.includes("text/xml") ||
      !contentType;

    if (!looksLikeHtml) {
      throw new Error(
        t("Unsupported file format") +
          ": " +
          (contentType || "unknown")
      );
    }

    const htmlText = await response.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlText, "text/html");

    // 1) Try better main-content extraction (more aggressive clipping).
    let extracted: any = null;
    try {
      const reader = new Readability(doc);
      extracted = reader.parse();
    } catch (e) {
      extracted = null;
    }

    const rawTitle =
      extracted?.title ||
      doc.title ||
      (urlFileName || "book").replace(/\.[^/.]+$/, "") ||
      "book";
    const decodedTitle = decodeHtmlEntities(rawTitle).trim() || "book";

    // 2) Prefer extracted content; fallback to body html.
    const extractedContent = extracted?.content || doc.body?.innerHTML || "";

    // 3) Resolve relative links/images to absolute using the original URL.
    const contentDoc = parser.parseFromString(extractedContent, "text/html");
    if (contentDoc?.body) {
      makeUrlsAbsolute(contentDoc, url);
      await embedImagesAsBase64(contentDoc, toastId);
    }

    // 4) Sanitize & rebuild as a standalone html "book" file.
    const sanitizedBody = DOMPurify.sanitize(
      contentDoc.body?.innerHTML || extractedContent,
      {
        USE_PROFILES: { html: true },
      }
    );

    const safeTitle = escapeHtmlValue(decodedTitle);
    const finalHtmlFileName = `${decodedTitle.replace(/[/\\?%*:|"<>]/g, "-")}.html`;
    const finalHtml = `<!doctype html><html><head><meta charset="utf-8"/><title>${safeTitle}</title></head><body>${sanitizedBody}</body></html>`;

    const blob = new Blob([new TextEncoder().encode(finalHtml)], {
      type: "text/html",
    });
    const file = new File([blob], finalHtmlFileName);
    file.path = url; // Kept in the book's record.

    toast.dismiss(toastId);
    await getMd5WithBrowser(file);
  };
  const toggleMoreOptions = () => {
    setState((prevState) => ({
      isMoreOptionsVisible: !prevState.isMoreOptionsVisible,
    }));
  };

  // Handle OPDS import
  const handleOPDSImport = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent triggering the Dropzone
    setState({ isMoreOptionsVisible: false });
    handleMode("discover");
    navigate("/manager/discover");
  };

  // Handle URL import
  const handleURLImport = async (e?: React.MouseEvent, externalUrl?: string) => {
    e?.stopPropagation();
    setState({ isMoreOptionsVisible: false });
    const url =
      typeof externalUrl === "string"
        ? externalUrl
        : await vexPromptAsync(
            t("Enter book download URL or article URL"),
            "https://"
          );
    if (!url || typeof url !== "string") return;
    const trimmedUrl = url.trim();
    if (
      !trimmedUrl.startsWith("http://") &&
      !trimmedUrl.startsWith("https://")
    ) {
      toast.error(t("Please enter a valid http or https URL"));
      return;
    }
    let fileName = decodeURIComponent(
      trimmedUrl.split("?")[0].split("/").pop() || "book"
    );
    const ext = "." + fileName.split(".").pop()?.toLowerCase();
    const toastId = "url-download";
    if (
      !supportedFormats
        .filter((item) => item !== ".html" && item !== ".htm")
        .includes(ext)
    ) {
      try {
        await importHtmlFromURL(trimmedUrl, fileName, toastId);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        toast.error(t("Import failed") + ": " + errorMessage, {
          id: toastId,
        });
        console.error("URL import error:", error);
      }
      return;
    }

    toast.loading(t("Downloading") + ": 0%", {
      id: toastId,
      position: "bottom-center",
    });
    try {
      const response = await fetch(trimmedUrl);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const contentLength = response.headers.get("content-length");
      const total = contentLength ? parseInt(contentLength, 10) : 0;
      const reader = response.body!.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        if (total > 0) {
          const percent = Math.round((received / total) * 100);
          toast.loading(t("Downloading") + ": " + percent + "%", {
            id: toastId,
            position: "bottom-center",
          });
        } else {
          toast.loading(
            t("Downloading") +
              ": " +
              (received / 1024).toFixed(1) +
              " KB",
            { id: toastId, position: "bottom-center" }
          );
        }
      }
      toast.dismiss(toastId);
      const arrayBuffer = new Uint8Array(received);
      let offset = 0;
      for (const chunk of chunks) {
        arrayBuffer.set(chunk, offset);
        offset += chunk.length;
      }
      const blob = new Blob([arrayBuffer.buffer]);
      const file = new File([blob], fileName);
      await getMd5WithBrowser(file);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      toast.error(t("Import failed") + ": " + errorMessage, {
        id: toastId,
      });
      console.error("URL import error:", error);
    }
  };
  handleURLImportRef.current = handleURLImport;
  const render = () => {
    return (
      <Dropzone
        onDrop={async (acceptedFiles) => {
          props.handleDrag(false);
          for (let item of acceptedFiles) {
            await getMd5WithBrowser(item);
          }
        }}
        accept={supportedFormatsAccept}
        multiple={true}
      >
        {({ getRootProps, getInputProps }) => (
          <div
            className="import-from-local"
            {...getRootProps()}
            style={
              isCollapsed && document.body.clientWidth < 950
                ? { width: "42px" }
                : {}
            }
          >
            {isCollapsed && stateRef.current.width < 950 ? null : (
              <div
                className="more-import-option"
                onClick={(e) => {
                  e.stopPropagation(); // Prevent triggering the Dropzone
                  toggleMoreOptions();
                }}
              >
                <span className="dropdown-triangle"></span>
                {stateRef.current.isMoreOptionsVisible && (
                  <div
                    className="more-options-dropdown"
                    onMouseLeave={toggleMoreOptions}
                    style={
                      stateRef.current.width < 950
                        ? {
                            bottom: "calc(100% + 5px)",
                            top: "unset",
                            right: "unset",
                            left: "-110px",
                          }
                        : {}
                    }
                  >
                    <div
                      className="more-option-item"
                      onClick={async (event) => {
                        event.stopPropagation();
                      }}
                    >
                      <span className="more-option-text">
                        <Trans>Import folder</Trans>
                      </span>
                      <input
                          type="file"
                          {...({
                            webkitdirectory: "",
                            mozdirectory: "",
                            directory: "",
                          } as React.InputHTMLAttributes<HTMLInputElement>)}
                          multiple
                          style={{
                            position: "absolute",
                            width: "100%",
                            height: "45px",
                            opacity: 0,
                            marginLeft: "-20px",
                            cursor: "pointer",
                          }}
                          onChange={async (e) => {
                            const files = e.target.files;
                            if (!files || files.length === 0) {
                              return;
                            }
                            for (let item of files) {
                              if (
                                !supportedFormats.find((format) =>
                                  item.name.toLowerCase().endsWith(format)
                                )
                              ) {
                                continue;
                              }
                              await getMd5WithBrowser(item);
                            }
                            toggleMoreOptions();
                          }}
                        ></input>
                    </div>
                    <div
                      className="more-option-item"
                      onClick={handleOPDSImport}
                    >
                      <span className="more-option-text">
                        <Trans>From OPDS</Trans>
                      </span>
                    </div>
                    <div
                      className="more-option-item"
                      onClick={handleURLImport}
                    >
                      <span className="more-option-text">
                        <Trans>From URL</Trans>
                      </span>
                    </div>

                  </div>
                )}
              </div>
            )}
            <div className="animation-mask-local"></div>
            {isCollapsed && stateRef.current.width < 950 ? (
              <span
                className="icon-folder"
                style={{ fontSize: "15px", fontWeight: 500 }}
              ></span>
            ) : (
              <span>
                <Trans>Import</Trans>
              </span>
            )}

            <input
                type="file"
                id="import-book-box"
                className="import-book-box"
                name="file"
                {...getInputProps()}
              />
          </div>
        )}
      </Dropzone>
    );
  };

  return render();
};

export default ImportLocal;
