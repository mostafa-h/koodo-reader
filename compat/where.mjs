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
  upgrade: "/src/utils/storage/upgradeConfig.ts",
  common: [
    "/src/constants/textColors.ts",
    "/src/utils/desktop/links.ts",
    "/src/utils/desktop/systemFonts.ts",
    "/src/utils/file/formats.ts",
    "/src/utils/file/md5.ts",
    "/src/utils/format.ts",
    "/src/utils/reader/bookKind.ts",
    "/src/utils/reader/textRules.ts",
    "/src/utils/storage/libraryData.ts",
    "/src/utils/storage/upgradeConfig.ts",
    "/src/utils/throttle.ts",
    "/src/utils/ui/dialogs.ts",
    "/src/utils/ui/menuPosition.ts",
    "/src/utils/ui/sanitize.ts",
  ],
};
