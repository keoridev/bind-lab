/** Стабильный оттенок аватарки по имени: у «Маши» он везде одинаковый, у разных имён — разный. */
export function avatarHue(name: string): number {
  let h = 0;
  for (const ch of name.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

/** Первая буква имени для аватарки. */
export function avatarInitial(name: string): string {
  const t = name.trim();
  return t ? [...t][0].toUpperCase() : "?";
}
