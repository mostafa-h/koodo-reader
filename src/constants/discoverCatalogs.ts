import { OPDSCatalog } from "../utils/opds/opdsClient";

export interface SuggestedCatalog extends OPDSCatalog {
  description: string;
  /** Shown when the catalog needs an account, e.g. a membership email. */
  signInHint?: string;
}

/** Always listed on Discover; free and need no account. */
export const BUILT_IN_CATALOGS: SuggestedCatalog[] = [
  {
    id: "builtin-gutenberg",
    title: "Project Gutenberg",
    url: "https://www.gutenberg.org/ebooks/search.opds/",
    description: "Over 70,000 free public-domain ebooks.",
    isBuiltIn: true,
  },
];

/** Offered to add; these need an account. */
export const SUGGESTED_CATALOGS: SuggestedCatalog[] = [
  {
    id: "suggested-standard-ebooks",
    title: "Standard Ebooks",
    url: "https://standardebooks.org/feeds/opds",
    description:
      "Carefully produced public-domain ebooks. The full catalog is for Patrons Circle members.",
    signInHint:
      "Use your Patrons Circle email as the username and leave the password empty.",
  },
];
