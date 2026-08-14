const GRADIENT_SETS: Array<[string, string]> = [
  ["var(--color-neutral-800)", "var(--color-neutral-900)"],
  ["var(--color-accent-900)", "var(--color-neutral-900)"],
  ["var(--color-neutral-900)", "var(--color-accent-900)"],
];

/** Gradiente determinístico por id — placeholder de capa até ter thumbnails reais. */
export function gradientForId(id: string): string {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  const [from, to] = GRADIENT_SETS[sum % GRADIENT_SETS.length];
  return `linear-gradient(155deg, ${from}, ${to})`;
}
