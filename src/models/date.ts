export interface RecordDate {
  year: number;
  /** From 1. */
  month: number;
  day: number;
}

export const toRecordDate = (date = new Date()): RecordDate => ({
  year: date.getFullYear(),
  month: date.getMonth() + 1,
  day: date.getDate(),
});
