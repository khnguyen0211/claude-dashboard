// Plain-text helpers shared by several features (pure, no I/O).

/** "Café" -> "Cafe" (the Vietnamese letter d with stroke has no decomposition, handled explicitly). */
export function stripDiacritics(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '') // combining marks left by NFD
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}
