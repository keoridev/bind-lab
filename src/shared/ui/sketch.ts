/** Штриховка фломастером: зигзаг снизу вверх. Рука чуть дрожит, но каждый раз одинаково. */
export function scribble(
  part: number,
  box: { left: number; right: number; top: number; bottom: number },
  step = 10,
): string {
  if (part <= 0) return "";
  const top =
    box.bottom - (box.bottom - box.top) * Math.min(1, Math.max(0.12, part));
  const shake = (n: number) => Math.sin(n * 12.9898) * 3.4;
  const points: string[] = [];
  for (let y = box.bottom + 14, i = 0; y > top; y -= step, i += 1) {
    points.push(
      `${(box.left + shake(i)).toFixed(1)} ${(y + shake(i + 7)).toFixed(1)}`,
    );
    points.push(
      `${(box.right + shake(i + 3)).toFixed(1)} ${(y - 24 + shake(i + 11)).toFixed(1)}`,
    );
  }
  return `M${points.join(" L")}`;
}
