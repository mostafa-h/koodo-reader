export interface FontOption {
  label: string;
  value: string;
}

/** The computer's fonts, in browsers that can list them. */
export const loadFontData = async (): Promise<FontOption[]> => {
  try {
    const fonts: any[] = (await (window as any).queryLocalFonts?.()) || [];
    return fonts.map(({ fullName, postscriptName, family }) => ({
      label: fullName,
      value: `"${fullName}", "${postscriptName}", "${family}"`,
    }));
  } catch (error) {
    console.error("Could not list the fonts", error);
    return [];
  }
};
