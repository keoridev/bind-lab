# Детская светлая тема — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Светлая детская тема по умолчанию, мягкая тёмная тема и переключатель между ними.

**Architecture:** Токены Tailwind в `@theme` ссылаются на CSS-переменные; значения задаются в `:root` (светлая) и `[data-theme="dark"]`. Тема — атрибут `data-theme` на `<html>`, ставится inline-скриптом до отрисовки и хуком `useTheme`.

**Tech Stack:** React 19, Tailwind CSS 4, Vitest, sonner.

**Spec:** `docs/superpowers/specs/2026-12-13-kids-light-theme-design.md`

## Global Constraints

- Ключ хранения выбора: `bindlab-theme`, значения `light` | `dark`; без выбора — `prefers-color-scheme`.
- Цвета модулей: Печать — синий, Блокнот — жёлтый, Windows — голубой, Браузер — зелёный, Мышь — оранжевый, Тачпад — фиолетовый.
- Ошибка — мягкий коралловый, не насыщенный красный.
- Контраст WCAG AA ≥ 4.5:1 для `text-primary` и `text-secondary` на `bg-primary` и `bg-card` в обеих темах.
- Имена существующих токенов не меняются.

## Review Focus

- В светлой теме остался светлый текст (`text-*-100/200/300` из палитры Tailwind) на светлом фоне — после миграции таких классов в `src` быть не должно (проверка grep в Task 3).
- Повреждённое значение в `localStorage["bindlab-theme"]` (например `"blue"`) — тема должна откатиться на системную, без ошибки (тест в Task 2).
- Нет доступа к `localStorage` (приватный режим, исключение) — приложение загружается в системной теме (тест в Task 2).
- Inline-стили с захардкоженным rgba (градиенты, тени) выглядят чужеродно в светлой теме — в Task 4 переводятся на переменные.
- Мигание тёмного фона при загрузке у пользователя светлой темы — inline-скрипт в `<head>` (Task 2).

---

### Task 1: Токены тем и проверка контраста

**Files:**
- Modify: `src/app/styles/index.css`
- Test: `src/app/styles/theme.test.ts`

**Interfaces:**
- Produces: CSS-переменные `--bl-*` и Tailwind-токены: существующие + `warning`, `topic-{typing,notepad,windows,browser,mouse,touchpad}`, `finger-{lp,lr,lm,li,thumb,ri,rm,rr,rp}`; классы `shadow-card`.

- [ ] **Step 1: Тест** `theme.test.ts`: читает `index.css`, извлекает значения `--bl-*` из блока `:root` и из `[data-theme="dark"]`, считает контраст по WCAG; `expect(contrast(textPrimary, bgPrimary)).toBeGreaterThanOrEqual(4.5)` для пар text-primary/text-secondary × bg-primary/bg-card в обеих темах; проверяет, что в обеих темах заданы одинаковые имена переменных.
- [ ] **Step 2:** `npx vitest run src/app/styles` — FAIL (блоков тем нет).
- [ ] **Step 3:** В `index.css` вынести значения в `:root { --bl-…: … }` (светлая: кремовый фон, белые карточки, синий акцент, коралловая ошибка) и `[data-theme="dark"]` (мягкая тёмная), `@theme inline` ссылается на `var(--bl-…)`. Скроллбары и `body` — через переменные. `color-scheme` по теме.
- [ ] **Step 4:** тест PASS, `npx tsc -b` ок.
- [ ] **Step 5:** commit «feat(theme): light/dark tokens with contrast test».

### Task 2: Выбор темы и переключатель

**Files:**
- Create: `src/shared/lib/theme.ts`, `src/shared/lib/theme.test.ts`
- Modify: `index.html`, `src/shared/lib/index.ts`, `src/widgets/trainer-header/ui/TrainerHeader.tsx`, `src/app/providers/AppProviders.tsx`

**Interfaces:**
- Produces: `type Theme = "light" | "dark"`; `THEME_STORAGE_KEY = "bindlab-theme"`; `readStoredTheme(): Theme | null`; `getInitialTheme(): Theme`; `applyTheme(theme: Theme): void` (ставит `data-theme` и сохраняет); `useTheme(): { theme: Theme; toggleTheme: () => void }`.

- [ ] **Step 1: Тесты** `theme.test.ts`: `readStoredTheme` возвращает `null` для `"blue"` и при исключении `localStorage.getItem`; `getInitialTheme` → `"dark"` при `matchMedia('(prefers-color-scheme: dark)').matches === true` и отсутствии выбора, иначе `"light"`; сохранённый выбор важнее системы; `applyTheme("dark")` ставит `document.documentElement.dataset.theme === "dark"` и пишет в `localStorage`.
- [ ] **Step 2:** тесты FAIL.
- [ ] **Step 3:** реализовать `theme.ts`; `useTheme` через `useSyncExternalStore` или `useState` + `applyTheme`.
- [ ] **Step 4:** inline-скрипт в `<head>` `index.html` с той же логикой (try/catch), убрать `class="dark"` и захардкоженные классы фона у `body`.
- [ ] **Step 5:** кнопка Sun/Moon в шапке рядом со звуком, `aria-label="Тема"`, `aria-pressed={theme === "dark"}`; `Toaster theme={theme}` и стили тостов через переменные.
- [ ] **Step 6:** тесты PASS, `tsc`, `eslint` без ошибок. Commit «feat(theme): theme toggle with saved choice».

### Task 3: Палитра Tailwind → токены, цвета модулей и пальцев

**Files:**
- Modify: `src/widgets/typing-simulator/model/typingData.ts` (`FINGER_META`), `src/widgets/trainer-header/ui/TrainerHeader.tsx`, `src/widgets/task-banner/ui/TaskBanner.tsx`, все файлы `src` с классами `(bg|text|border|ring|from|to|fill|stroke)-(amber|emerald|sky|rose|indigo|violet|zinc)-NNN`
- Create: `src/entities/level/model/topicColors.ts`

**Interfaces:**
- Produces: `TOPIC_COLOR_CLASSES: Record<TopicKey, { text: string; bg: string; border: string }>` из токенов `topic-*`; `FINGER_META[*].zoneClass/dotClass` на токенах `finger-*`.

- [ ] **Step 1:** amber → `warning`, emerald → `success`, rose → `error`, indigo/violet → `accent`, zinc → `text-muted`/`border-strong`; плитки браузера и иные декоративные цвета — на `topic-*`/`finger-*`. Светлые оттенки текста (`-100…-300`) заменить на `text-primary`/цвет токена.
- [ ] **Step 2:** активная вкладка модуля в шапке и бейдж в баннере задания окрашены цветом модуля.
- [ ] **Step 3:** проверка: `grep -rE "-(amber|emerald|sky|rose|indigo|violet|zinc)-[0-9]" src` — пусто; `tsc`, тесты, `eslint`.
- [ ] **Step 4:** commit «feat(theme): topic and finger colors via tokens».

### Task 4: Inline-цвета → переменные

**Files:**
- Modify: файлы `src/**/*.tsx` с `rgba(` / `#xxxxxx` в `style` и произвольных значениях (`bg-[#…]`, `shadow-[…#…]`)

- [ ] **Step 1:** заменить на `var(--bl-…)` или `color-mix(in oklab, var(--bl-accent) 12%, transparent)`.
- [ ] **Step 2:** проверка: `grep -rE "#[0-9a-fA-F]{6}|rgba\(" src --include=*.tsx` — пусто или только осознанные исключения; `tsc`, тесты.
- [ ] **Step 3:** commit «feat(theme): theme-aware inline colors».

### Task 5: Проверка в браузере и выкладка

- [ ] **Step 1:** dev-сервер; пройти все 6 модулей в светлой и тёмной теме, скриншоты; перезагрузка сохраняет тему, нет мигания.
- [ ] **Step 2:** `npm run build`, `npm test`, `npm run lint` — без ошибок.
- [ ] **Step 3:** push в `main` (Vercel задеплоит).
