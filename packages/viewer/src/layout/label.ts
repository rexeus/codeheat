const CHARACTER_WIDTH = 6.2;
const ELLIPSIS = "…";

export const fitLabel = (text: string, width: number): string | null => {
  const capacity = Math.floor(width / CHARACTER_WIDTH);
  if (text.length <= capacity) {
    return text;
  }
  return capacity < 4 ? null : `${text.slice(0, capacity - 1)}${ELLIPSIS}`;
};
