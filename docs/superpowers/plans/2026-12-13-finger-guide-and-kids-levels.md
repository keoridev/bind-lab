# Показ пальцев и детские уровни — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Наглядный показ пальцев в уроках печати и 14 новых уровней для детей 10–13 лет.

**Architecture:** Чистая функция `getActiveFingers(hint)` решает, какие пальцы подсвечивать; `HandsGuide` рисует руки по её результату; клавиатура красится по `FINGER_META`. Уровни — данные в `levels.ts` / `TYPING_EXERCISES` + ветки проверки в симуляторах.

**Tech Stack:** React 19, Tailwind 4 (токены `finger-*`), zustand, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-13-finger-guide-and-kids-levels-design.md`

## Global Constraints

- Новые уровни добавляются в конец тем, `order` продолжает нумерацию; id: `typ13…typ18`, `np16`, `win11…win14`, `br11…br13`.
- Каждый уровень Windows с Win работает через экранный Win и через Alt + клавиша.
- Подсказки пальцев не показываются в режиме экзамена и в тесте скорости.
- Тексты на русском, для 10–13 лет.

## Review Focus

- Заглавная буква правой руки → Shift левой рукой (левый мизинец) + палец буквы; тест в Task 1.
- Символ, которого нет в раскладке (например, `@` при RU) — подсказка не ломается, рук без подсветки; тест в Task 1.
- Win + S уже открывает поиск — Win + Shift + S должен открыть скриншот, а не поиск; ветка Shift проверяется раньше.
- Ctrl + «+» в реальном браузере зумит страницу — `preventDefault`, иначе ребёнок «ломает» масштаб.
- Обычный клик по ссылке без Ctrl не засчитывает уровень br13.

---

### Task 1: Логика активных пальцев
**Files:** Create `src/widgets/typing-simulator/model/fingers.ts`, `fingers.test.ts`
**Produces:** `getActiveFingers(hint: ExpectedKeyHint | null): FingerId[]`; `FINGER_ZONE_STORAGE_KEY = "bindlab-finger-zones"`.
- [ ] Тесты: `«а»` (RU) → `["li"]`; `«А»` → `["rp","li"]` (Shift правый мизинец… ShiftRight → `rp`); `«О»` → `["lp","ri"]`; пробел → `["thumb"]`; `null` → `[]`; `findKeyForChar("@","RU")` даёт null или ключ — функция не падает.
- [ ] Реализация, тесты зелёные, коммит.

### Task 2: Рисунок рук и зоны клавиш
**Files:** Create `src/widgets/typing-simulator/ui/HandsGuide.tsx`; Modify `TypingSimulator.tsx`
- [ ] `HandsGuide({ activeFingers })`: SVG двух рук, 10 пальцев, активный — `fill` цветом `--bl-finger-*`, остальные — нейтральные; подписи «Левая рука / Правая рука»; `aria-label` с названием пальца.
- [ ] В `TypingSimulator`: зоны клавиш по `FINGER_META[finger].zoneClass` при включённом переключателе; цель — цвет её пальца; переключатель «Зоны пальцев» с сохранением в localStorage; блок скрыт в режиме экзамена.
- [ ] tsc, тесты, коммит.

### Task 3: Уровни печати typ13–typ18
**Files:** Modify `levels.ts`, `typingData.ts`
- [ ] 6 записей уровней + 6 упражнений; адрес почты `forcedLayout: "EN"`.
- [ ] Тест уровней (`levels.test.ts`) зелёный; тест: у каждого уровня печати есть упражнение и каждый символ упражнения находится на клавиатуре (`findKeyForChar` не null).
- [ ] Коммит.

### Task 4: Блокнот np16 и Windows win11–win14
**Files:** Modify `levels.ts`, `DualWorkspace.tsx`, `WindowsSimulator.tsx`
- [ ] np16: Ctrl + S показывает «Сохранено: домашка.txt», засчитывается после сохранения.
- [ ] win11 Win + Shift + S → окно «Ножницы» (ветка раньше Win + S); win12 Win + L → экран блокировки; win13 Win + ← → активное окно прижато к левой половине; win14 Win + . → панель эмодзи.
- [ ] tsc, тесты, коммит.

### Task 5: Браузер br11–br13
**Files:** Modify `levels.ts`, `BrowserSimulator.tsx`, `model/startPage.ts`
- [ ] Масштаб страницы `zoom` (100% ± 10%), Ctrl/Alt + «=»/«+» увеличивает, Ctrl/Alt + 0 сбрасывает, `preventDefault`; индикатор масштаба в адресной строке.
- [ ] br11: масштаб > 100%; br12: старт 150%, засчитывается при 100%; br13: ссылка на странице, Ctrl + клик (или виртуальный Ctrl) открывает фоновую вкладку, обычный клик — нет.
- [ ] tsc, тесты, коммит.

### Task 6: Проверка и выкладка
- [ ] В браузере: показ пальцев на заглавной букве и пробеле; пройти по одному новому уровню каждого модуля.
- [ ] build, lint, test; итоговое ревью; слияние в main и push.
