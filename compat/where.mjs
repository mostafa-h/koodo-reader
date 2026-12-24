/**
 * Where the tested code lives. When something moves, change it here only.
 * `common` is a list: its functions may be spread over several files.
 */
export const WHERE = {
  database: "/src/utils/storage/databaseService.ts",
  token: "/src/utils/storage/tokenService.ts",
  book: "/src/utils/file/bookUtil.ts",
  cover: "/src/utils/file/coverUtil.ts",
  config: "/src/utils/file/configUtil.ts",
  background: "/src/utils/file/backgroundUtil.ts",
  font: "/src/utils/file/fontUtil.ts",
  local: "/src/utils/file/localFile.ts",
  backup: "/src/utils/file/backup.ts",
  restore: "/src/utils/file/restore.ts",
  exports: "/src/utils/file/export.ts",
  imports: "/src/utils/file/import.ts",
  upgrade: "/src/utils/file/common.ts",
  common: ["/src/utils/common.ts"],
};
