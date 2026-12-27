/** What this browser keeps of somebody's picks until the next visit. Whoever blocks what pages keep still gets to play: nothing is kept then. */
export function kept(name: string): string | null {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}

export function keep(name: string, value: string): void {
  try {
    localStorage.setItem(name, value);
  } catch {
    // It holds for this visit.
  }
}
