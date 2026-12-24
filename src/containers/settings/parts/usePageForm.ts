import { useEffect, useRef, useState } from "react";

/**
 * A form at the top of a page: null while it is closed. Opening it scrolls
 * the page there; `count` changes with every form that is opened.
 */
export const usePageForm = <T>() => {
  const [form, setForm] = useState<{ value: T; count: number } | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!form) return;
    topRef.current?.closest(".setting-dialog-info")?.scrollTo({ top: 0 });
    topRef.current
      ?.querySelector<HTMLElement>("input, select, textarea")
      ?.focus({ preventScroll: true });
  }, [form]);

  return {
    form,
    topRef,
    open: (value: T) =>
      setForm((old) => ({ value, count: (old?.count ?? 0) + 1 })),
    close: () => setForm(null),
  };
};
