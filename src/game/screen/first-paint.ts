/** Part of what `index.html` shows before anything has been loaded. */
export function firstPaint(part: string): HTMLElement {
  const node = document.querySelector<HTMLElement>(`#first-paint ${part}`);
  if (!node) throw new Error(`The page came without ${part}`);
  return node;
}
