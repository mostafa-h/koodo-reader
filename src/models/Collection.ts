/** Several books shown as one, like the volumes of a series. */
export default class Collection {
  constructor(
    public key: string,
    public name: string,
    /** Keys of books, or of other collections. */
    public books: string[]
  ) {}
}
