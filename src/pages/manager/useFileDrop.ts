import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../store/useAppStore";
import { fileEnding, isSupportedFile } from "../../utils/file/formats";
import { useLatest } from "../../utils/hooks/useLatest";
import { isExternalFileDragEvent } from "../../utils/reader/bookDrag";

const readFolder = async (
  folder: FileSystemDirectoryEntry
): Promise<FileSystemEntry[]> => {
  const reader = folder.createReader();
  const entries: FileSystemEntry[] = [];
  // It gives them in portions, and an empty one at the end.
  for (;;) {
    const some = await new Promise<FileSystemEntry[]>((resolve, reject) =>
      reader.readEntries(resolve, reject)
    );
    if (!some.length) return entries;
    entries.push(...some);
  }
};

const getFiles = async (entry: FileSystemEntry): Promise<File[]> => {
  try {
    if (entry.isFile)
      return [
        await new Promise<File>((resolve, reject) =>
          (entry as FileSystemFileEntry).file(resolve, reject)
        ),
      ];
    const inside = await readFolder(entry as FileSystemDirectoryEntry);
    return (await Promise.all(inside.map(getFiles))).flat();
  } catch (error) {
    console.error("Something that was dropped can't be read", error);
    return [];
  }
};

/** Dropped files, with everything in dropped folders. */
const readDrop = (data: DataTransfer): Promise<File[]> => {
  // The data is gone after the event: everything is asked for at once.
  const parts = [...data.items]
    .filter((item) => item.kind === "file")
    .map((item) => {
      const entry = item.webkitGetAsEntry?.();
      const file = item.getAsFile();
      return entry ? getFiles(entry) : Promise.resolve(file ? [file] : []);
    });
  return Promise.all(parts).then((files) => files.flat());
};

/** Books that are dragged into the window. True while they are over it. */
export const useFileDrop = () => {
  const { t } = useTranslation();
  const [isDragging, setIsDragging] = useState(false);
  const latestIsDragging = useLatest(isDragging);

  useEffect(() => {
    const importFiles = async (files: File[]) => {
      const books = files.filter((file) => isSupportedFile(file.name));
      const endings = files
        .filter((file) => !books.includes(file))
        .map((file) => fileEnding(file.name) || file.name);
      for (const ending of new Set(endings))
        toast.error(`${t("Unsupported file format")}: ${ending}`);
      for (const file of books) {
        try {
          await useAppStore.getState().book.importBookFunc(file);
        } catch (error) {
          console.error("A dropped file could not be imported", error);
        }
      }
      if (books.length) await useAppStore.getState().book.cloudSyncFunc?.();
    };

    const handleEnter = (event: DragEvent) => {
      if (!isExternalFileDragEvent(event)) return;
      event.preventDefault();
      setIsDragging(true);
    };
    const handleOver = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    const handleLeave = (event: DragEvent) => {
      // Nothing next to it: the files have left the window.
      if (!event.relatedTarget) setIsDragging(false);
    };
    const handleDrop = (event: DragEvent) => {
      setIsDragging(false);
      if (!event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      // Dialogs keep the message away, and the import button takes its own.
      // (defaultPrevented says nothing: the button prevents every drop.)
      const isForPage =
        latestIsDragging.current &&
        !(event.target as Element).closest?.(".import-from-local");
      if (isForPage) readDrop(event.dataTransfer).then(importFiles);
    };
    window.addEventListener("dragenter", handleEnter);
    window.addEventListener("dragover", handleOver);
    window.addEventListener("dragleave", handleLeave);
    window.addEventListener("drop", handleDrop);
    return () => {
      window.removeEventListener("dragenter", handleEnter);
      window.removeEventListener("dragover", handleOver);
      window.removeEventListener("dragleave", handleLeave);
      window.removeEventListener("drop", handleDrop);
    };
  }, [t]);

  return [isDragging, setIsDragging] as const;
};
