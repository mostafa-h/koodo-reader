import BookList from "../containers/lists/bookList";
import DeletedBookList from "../containers/lists/deletedBookList";
import NoteList from "../containers/lists/noteList";
import EmptyPage from "../containers/emptyPage";
import Home from "../containers/home";
import Journal from "../containers/journal";
import Discover from "../containers/discover";
import Stats from "../pages/stats";
import { ReadBooks, Wishlist } from "../containers/readingList";

export const routes = [
  { path: "dashboard", component: Home },
  { path: "journal", component: Journal },
  { path: "stats", component: Stats },
  { path: "discover", component: Discover },
  { path: "empty", component: EmptyPage },
  { path: "note", component: NoteList },
  { path: "highlight", component: NoteList },
  { path: "home", component: BookList },
  { path: "shelf", component: BookList },
  { path: "favorite", component: BookList },
  { path: "wishlist", component: Wishlist },
  { path: "read", component: ReadBooks },
  { path: "trash", component: DeletedBookList },
];

