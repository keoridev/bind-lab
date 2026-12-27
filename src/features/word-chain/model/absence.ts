/** Кого нет дольше, тот выбывает, не дожидаясь своего хода. Вернётся — снова в игре. */
export const GONE_MS = 10_000;
/** Осталось двое: выбывание закончило бы партию, поэтому ждём дольше. */
export const LAST_PAIR_MS = 30_000;

export const goneLimit = (alive: number): number => (alive <= 2 ? LAST_PAIR_MS : GONE_MS);

/** Кто из игроков пропал со связи и кто вернулся, и с какого времени. */
export class Absence {
  readonly gone = new Map<string, number>();
  readonly back = new Map<string, number>();

  update(players: readonly { id: string }[], present: readonly { id: string }[], now = Date.now()): void {
    const here = new Set(present.map((p) => p.id));
    for (const { id } of players) {
      if (!here.has(id)) {
        this.back.delete(id);
        if (!this.gone.has(id)) this.gone.set(id, now);
      } else if (this.gone.delete(id)) this.back.set(id, now);
    }
  }

  /** Кого нет хотя бы столько времени. */
  goneFor(ms: number, now = Date.now()): Set<string> {
    return new Set([...this.gone].filter(([, since]) => now - since >= ms).map(([id]) => id));
  }

  backFor(ms: number, now = Date.now()): Set<string> {
    return new Set([...this.back].filter(([, since]) => now - since >= ms).map(([id]) => id));
  }

  clear(): void {
    this.gone.clear();
    this.back.clear();
  }
}
