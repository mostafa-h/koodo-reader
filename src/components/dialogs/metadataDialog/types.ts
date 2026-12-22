export interface MetadataDialogProps {
  currentBookName: string;
  currentBookAuthor: string;
  handleMetadataDialog: (isShow: boolean) => void;
  handleApplyMetadata: (metadata: MetadataResult) => void;
}

/** Only what was found. Anything left out keeps its present value. */
export interface MetadataResult {
  name?: string;
  author?: string;
  publisher?: string;
  cover?: string;
  published?: string;
  subject?: string;
  isbn?: string;
}

export interface BookResultItem {
  key: string;
  name: string;
  author: string;
  publisher?: string;
  cover?: string;
  isbn?: string;
  categories?: string;
  pub_date?: string;
}
