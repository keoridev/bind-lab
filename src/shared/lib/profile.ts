/**
 * Ученики одного компьютера. У каждого свои ключи localStorage: «ключ@id».
 * Прогресс без имени (или аккаунта) живёт под обычными ключами, как и раньше.
 * Ученик вкладки выбирается один раз при загрузке: смена ученика перезагружает страницу,
 * поэтому прогресс одного ребёнка не может записаться другому.
 */
export interface Profile {
  id: string;
  name: string;
  /** Ученик из списка класса: прогресс хранится ещё и в базе. */
  classCode?: string;
  className?: string;
  studentId?: string;
}

interface ProfilesState {
  active: string | null;
  list: Profile[];
}

const PROFILES_KEY = "bindlab-profiles";
const CHOSEN_KEY = "bindlab-profile-chosen";
/** Личные данные ученика. Тема, звук и раскладка — общие для компьютера. */
const PERSONAL_KEYS = [
  "bindlab-progress-v3",
  "bindlab-fixcode-drafts-v1",
  "bindlab-boxmath-solved",
  "bindlab-codelab-bests-v1",
  "bindlab-codelab-last",
  "bindlab-duel-nick",
  "bindlab-chain-nick-1",
] as const;

function read(): ProfilesState {
  try {
    const raw = JSON.parse(localStorage.getItem(PROFILES_KEY) ?? "null") as Partial<ProfilesState> | null;
    const list = Array.isArray(raw?.list)
      ? raw.list.filter((p) => typeof p?.id === "string" && typeof p.name === "string")
      : [];
    return { active: list.some((p) => p.id === raw?.active) ? (raw?.active ?? null) : null, list };
  } catch {
    return { active: null, list: [] };
  }
}

function write(state: ProfilesState): void {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(state));
}

const initial = read();
const current: Profile | null = initial.list.find((p) => p.id === initial.active) ?? null;

/** Кто занимается в этой вкладке; null — без имени. */
export function activeProfile(): Profile | null {
  return current;
}

export function listProfiles(): Profile[] {
  return read().list;
}

const scoped = (key: string, id: string | null) => (id ? `${key}@${id}` : key);

/** Ключ хранилища для текущего ученика. */
export function profileKey(key: string): string {
  return scoped(key, current?.id ?? null);
}

/** Есть ли на компьютере пройденные уроки без имени. */
export function hasUnnamedProgress(): boolean {
  try {
    const raw = JSON.parse(localStorage.getItem(PERSONAL_KEYS[0]) ?? "null") as {
      state?: { completedLevelIds?: unknown[] };
    } | null;
    return (raw?.state?.completedLevelIds?.length ?? 0) > 0;
  } catch {
    return false;
  }
}

/** Добавляет ученика. takeUnnamed — забрать себе уроки, пройденные без имени. */
export function saveProfile(profile: Profile, takeUnnamed = false): void {
  const state = read();
  const known = state.list.some((p) => p.id === profile.id);
  write({
    ...state,
    list: known
      ? state.list.map((p) => (p.id === profile.id ? profile : p))
      : [...state.list, profile],
  });
  if (takeUnnamed && !known) {
    for (const key of PERSONAL_KEYS) {
      const value = localStorage.getItem(key);
      if (value === null) continue;
      localStorage.setItem(scoped(key, profile.id), value);
      localStorage.removeItem(key);
    }
  }
  for (const key of ["bindlab-duel-nick", "bindlab-chain-nick-1"]) {
    localStorage.setItem(scoped(key, profile.id), profile.name);
  }
}

/** Убирает ученика с этого компьютера вместе с его данными. */
export function removeProfile(id: string): void {
  const state = read();
  write({
    active: state.active === id ? null : state.active,
    list: state.list.filter((p) => p.id !== id),
  });
  for (const key of PERSONAL_KEYS) localStorage.removeItem(scoped(key, id));
}

/** Запоминает выбор. Чтобы он подействовал, страницу нужно открыть заново. */
export function chooseProfile(id: string | null): void {
  write({ ...read(), active: id });
  markProfileChosen();
  try {
    // Новый ученик начинает с главной, а не с урока предыдущего
    sessionStorage.removeItem("bindlab-lesson-opened");
  } catch {
    // без sessionStorage откроется как получится
  }
}

export function markProfileChosen(): void {
  try {
    sessionStorage.setItem(CHOSEN_KEY, "1");
  } catch {
    // спросим ещё раз
  }
}

/** Компьютер общий, а в этой вкладке ещё не сказали, кто занимается. */
export function shouldAskProfile(): boolean {
  try {
    const { list } = read();
    const people = list.length + (hasUnnamedProgress() ? 1 : 0);
    return list.length > 0 && people > 1 && sessionStorage.getItem(CHOSEN_KEY) !== "1";
  } catch {
    return false;
  }
}
