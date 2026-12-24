export default class Book {
  constructor(
    public key: string,
    public name: string,
    public author: string,
    public description: string,
    public md5: string,
    /** A data URL, or "" when there is none or it is a file in the library folder. */
    public cover: string,
    /** In capitals, without a dot: "EPUB". */
    public format: string,
    public publisher: string,
    public size: number,
    public page: number,
    public path: string,
    public charset: string,
    public published = "",
    public modified = "",
    public identifier = "",
    public language = "",
    public subject = "",
    public rights = "",
    public isbn = "",
    public layout = ""
  ) {}
}
