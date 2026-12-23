/** The nearest allowed value, without rounding noise such as 1.4500000001. */
export const clampToStep = (
  value: number,
  min: number,
  max: number,
  step: number
) => {
  const stepped = min + Math.round((value - min) / step) * step;
  return Number(Math.min(max, Math.max(min, stepped)).toFixed(4));
};
