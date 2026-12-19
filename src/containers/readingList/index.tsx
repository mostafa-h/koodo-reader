import React from "react";
import ReadingList from "./component";

export const Wishlist: React.FC = () => <ReadingList status="want" />;
export const ReadBooks: React.FC = () => <ReadingList status="read" />;
export default ReadingList;
