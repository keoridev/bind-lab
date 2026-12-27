/** Кто пропал со связи посреди партии. */
export function AwayNote({ names }: { names: readonly string[] }) {
  if (names.length === 0) return null;
  return (
    <p role="status" className="text-center text-base text-text-secondary">
      Нет связи: <strong className="text-text-primary">{names.join(", ")}</strong>. Вернётся — продолжит игру.
    </p>
  );
}
