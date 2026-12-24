/** Finding a picture's main colour, and a text colour to go with it. */

/** Pixels that show less than this of their colour don't count (of 255). */
const MIN_ALPHA = 32;

/** The colour of the largest group of similar pixels (RGBA values), or null. */
export const findMainColor = (pixels: ArrayLike<number>): number[] | null => {
  const groups = new Map<number, number[]>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < MIN_ALPHA) continue;
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    // Similar: the same eighth of each of red, green and blue.
    const id = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const color = (r << 16) | (g << 8) | b;
    const group = groups.get(id);
    if (group) group.push(color);
    else groups.set(id, [color]);
  }
  let largest: number[] = [];
  for (const group of groups.values())
    if (group.length > largest.length) largest = group;
  if (!largest.length) return null;

  const split = (color: number) => [color >> 16, (color >> 8) & 255, color & 255];
  const counts = new Map<number, number>();
  for (const color of largest) counts.set(color, (counts.get(color) || 0) + 1);
  const [common, count] = [...counts].reduce((a, b) => (b[1] > a[1] ? b : a));
  // A flat colour is taken as it is, a photo's shades are averaged.
  if (count * 2 > largest.length) return split(common);
  const sums = [0, 0, 0];
  for (const color of largest)
    split(color).forEach((value, i) => (sums[i] += value));
  return sums.map((sum) => Math.round(sum / largest.length));
};

/** Black or white, whichever has the higher contrast (as WCAG measures it). */
export const readableTextColor = (color: number[]): string => {
  const [r, g, b] = color.map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const withBlack = (light + 0.05) / 0.05;
  const withWhite = 1.05 / (light + 0.05);
  return withBlack >= withWhite ? "#000000" : "#ffffff";
};

/** Large enough for a main colour, and quick for any photo. */
const SIZE = 64;

/** The picture's pixels, drawn small. Fails when it can't be read. */
export const readSmall = async (url: string): Promise<Uint8ClampedArray> => {
  const image = new Image();
  image.src = url;
  await image.decode();
  // Some SVG pictures have no size of their own.
  const width = image.naturalWidth || SIZE;
  const height = image.naturalHeight || SIZE;
  const scale = Math.min(1, SIZE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height).data;
};
