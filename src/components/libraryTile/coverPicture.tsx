import { useEffect, useState } from "react";
import { ConfigService } from "../../utils/core";
import BookCover from "../ui/bookCover";

interface Props {
  /** "" draws one from title and author, null shows nothing yet. */
  cover: string | null;
  title: string;
  author: string;
}

/** The inside of a cover box: a picture that fits it, or a drawn cover. */
const CoverPicture = ({ cover, title, author }: Props) => {
  const [isBroken, setIsBroken] = useState(false);
  useEffect(() => setIsBroken(false), [cover]);
  if (cover === null) return null;
  if (!cover || isBroken) return <BookCover title={title} author={author} />;
  return (
    <span
      className={
        "tile-picture" +
        (ConfigService.getReaderConfig("isDisableCrop") === "yes"
          ? " is-whole"
          : "") +
        (ConfigService.getReaderConfig("isEnableBookSpine") === "yes"
          ? " has-spine"
          : "")
      }
    >
      <img
        src={cover}
        alt=""
        draggable={false}
        decoding="async"
        onError={() => setIsBroken(true)}
      />
    </span>
  );
};

export default CoverPicture;
