import { useEffect, useState } from "react";
import { loadKeptCover } from "../../utils/catalog/keptCovers";
import { BookCover } from "../ui";
import type { BookCoverProps } from "../ui/bookCover/component";
import "./keptCover.css";

/** A cover shown from the copy kept here, or else from its address. */
const KeptCover = ({ src, className = "", ...props }: BookCoverProps) => {
  const isWebAddress = !!src && /^https?:/i.test(src);
  const [found, setFound] = useState<{ src?: string; copy: string }>();
  useEffect(() => {
    if (!isWebAddress) return;
    let isGone = false;
    loadKeptCover(src)
      .catch(() => "")
      .then((copy) => !isGone && setFound({ src, copy }));
    return () => {
      isGone = true;
    };
  }, [src, isWebAddress]);

  if (!isWebAddress) return <BookCover src={src} className={className} {...props} />;
  const isKnown = found?.src === src;
  return (
    <BookCover
      src={isKnown ? found?.copy || src : undefined}
      className={isKnown ? className : `${className} is-looked-for`}
      {...props}
    />
  );
};

export default KeptCover;
