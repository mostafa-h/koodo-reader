export default class Bookmark {
  key = String(Date.now());

  constructor(
    public bookKey: string,
    public cfi: string,
    public label: string,
    public percentage: string,
    public chapter: string
  ) {}
}
