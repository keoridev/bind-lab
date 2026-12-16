//! Решение «пропустить или перехватить» для каждого нажатия.
//!
//! Модуль не зависит от Windows API, поэтому его поведение покрыто обычными тестами.
//! Хук передаёт сюда сырые данные и только исполняет ответ.
//!
//! Правила:
//! 1. Окно BindLab не в фокусе или режим выключен → нажатие пропускается и НЕ сообщается
//!    во фронтенд (тренажёр не видит, что печатают в других программах).
//! 2. Перехватываются только клавиши, которые ОС забрала бы себе: Win, Alt и всё, что нажато
//!    при удерживаемом перехваченном Win/Alt (Win+E, Alt+Tab, Alt+F4), а также Ctrl+Esc.
//!    Обычный ввод и Ctrl+буква уходят в окно как есть: так продолжают работать поле ввода,
//!    копирование и вставка.
//! 3. Отпускание перехватывается тогда и только тогда, когда было перехвачено нажатие.
//!    Иначе Windows решит, что Alt или Win «залип».
//! 4. Аварийные сочетания никогда не трогаем: Ctrl+Alt+Del, Ctrl+Shift+Esc, и Esc сам по себе.
//!    Удержание Esc дольше `EMERGENCY_HOLD_MS` выключает режим прямо в хуке, даже если
//!    интерфейс завис.

use crate::keymap::{self, VK_CAPITAL, VK_DELETE, VK_ESCAPE};

/// Сколько держать Esc, чтобы аварийно выключить перехват.
pub const EMERGENCY_HOLD_MS: u64 = 1000;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum KeyKind {
    Down,
    Up,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Modifiers {
    pub ctrl: bool,
    pub alt: bool,
    pub shift: bool,
    pub win: bool,
    pub caps_lock: bool,
}

/// Событие для фронтенда.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct KeyEvent {
    pub vk_code: u32,
    pub scan_code: u32,
    /// `KeyboardEvent.code` из DOM.
    pub code: &'static str,
    /// Человекочитаемое название: «Ctrl», «E», «F4».
    pub key: String,
    pub kind: KeyKind,
    pub repeat: bool,
    pub modifiers: Modifiers,
    /// Нажатие перехвачено и до Windows/WebView не дошло.
    pub prevented: bool,
    /// Время из `KBDLLHOOKSTRUCT.time`, миллисекунды.
    pub time_ms: u64,
}

/// Сырые данные одного нажатия из хука.
#[derive(Debug, Clone, Copy)]
pub struct RawKey {
    pub vk: u32,
    pub scan: u32,
    pub extended: bool,
    pub injected: bool,
    pub kind: KeyKind,
    pub time_ms: u64,
}

/// Состояние окружения в момент нажатия.
#[derive(Debug, Clone, Copy)]
pub struct Context {
    /// Режим «Системный перехват» включён.
    pub capture_on: bool,
    /// `GetForegroundWindow()` — главное окно BindLab.
    pub foreground_is_ours: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Outcome {
    pub block: bool,
    pub event: Option<KeyEvent>,
    /// Esc удерживался дольше порога — нужно выключить режим.
    pub emergency_release: bool,
}

impl Outcome {
    fn pass() -> Self {
        Self {
            block: false,
            event: None,
            emergency_release: false,
        }
    }
}

const KEYS: usize = 256;

/// Отслеживает физическое состояние клавиш. Своё состояние нужно потому, что перехваченные
/// клавиши не попадают в `GetKeyState`/`GetAsyncKeyState`.
pub struct KeyTracker {
    down: [bool; KEYS],
    blocked: [bool; KEYS],
    reported: [bool; KEYS],
    caps_lock: bool,
    esc_down_at: Option<u64>,
    emergency_fired: bool,
}

impl KeyTracker {
    pub fn new(caps_lock: bool) -> Self {
        Self {
            down: [false; KEYS],
            blocked: [false; KEYS],
            reported: [false; KEYS],
            caps_lock,
            esc_down_at: None,
            emergency_fired: false,
        }
    }

    fn is_down(&self, vk: u32) -> bool {
        self.down[(vk as usize) & 0xFF]
    }

    fn held_and_blocked(&self, vk: u32) -> bool {
        let i = (vk as usize) & 0xFF;
        self.down[i] && self.blocked[i]
    }

    pub fn modifiers(&self) -> Modifiers {
        Modifiers {
            ctrl: self.is_down(keymap::VK_LCONTROL) || self.is_down(keymap::VK_RCONTROL),
            alt: self.is_down(keymap::VK_LMENU) || self.is_down(keymap::VK_RMENU),
            shift: self.is_down(keymap::VK_LSHIFT) || self.is_down(keymap::VK_RSHIFT),
            win: self.is_down(keymap::VK_LWIN) || self.is_down(keymap::VK_RWIN),
            caps_lock: self.caps_lock,
        }
    }

    /// Держит ли пользователь перехваченный Win или Alt: тогда ОС о них не знает,
    /// и следующую клавишу тоже нужно перехватить, иначе в окно уйдёт «голая» буква.
    fn system_modifier_captured(&self) -> bool {
        [
            keymap::VK_LWIN,
            keymap::VK_RWIN,
            keymap::VK_LMENU,
            keymap::VK_RMENU,
        ]
        .iter()
        .any(|&vk| self.held_and_blocked(vk))
    }

    pub fn process(&mut self, raw: RawKey, ctx: Context) -> Outcome {
        // Экранные клавиатуры, AutoHotkey и т. п. — не наше дело.
        if raw.injected {
            return Outcome::pass();
        }
        let i = (raw.vk as usize) & 0xFF;
        let is_down = raw.kind == KeyKind::Down;
        let repeat = is_down && self.down[i];
        self.down[i] = is_down;
        if is_down && !repeat && raw.vk == VK_CAPITAL {
            self.caps_lock = !self.caps_lock;
        }

        let mut emergency_release = false;
        if raw.vk == VK_ESCAPE {
            if !is_down {
                self.esc_down_at = None;
                self.emergency_fired = false;
            } else if !repeat {
                self.esc_down_at = Some(raw.time_ms);
            } else if let Some(since) = self.esc_down_at {
                if !self.emergency_fired && raw.time_ms.saturating_sub(since) >= EMERGENCY_HOLD_MS {
                    self.emergency_fired = true;
                    emergency_release = true;
                }
            }
        }

        let active = ctx.capture_on && ctx.foreground_is_ours;

        let (block, report) = if is_down {
            let block = active && self.should_block_down(raw.vk);
            self.blocked[i] = block;
            self.reported[i] = active;
            (block, active)
        } else {
            let block = self.blocked[i];
            let report = self.reported[i];
            self.blocked[i] = false;
            self.reported[i] = false;
            (block, report)
        };

        let event = report.then(|| {
            let code = keymap::dom_code(raw.vk, raw.scan, raw.extended);
            KeyEvent {
                vk_code: raw.vk,
                scan_code: raw.scan,
                code,
                key: keymap::key_label(code),
                kind: raw.kind,
                repeat,
                modifiers: self.modifiers(),
                prevented: block,
                time_ms: raw.time_ms,
            }
        });

        Outcome {
            block,
            event,
            emergency_release,
        }
    }

    fn should_block_down(&self, vk: u32) -> bool {
        let m = self.modifiers();
        // Аварийные сочетания — всегда системе.
        if vk == VK_DELETE && m.ctrl && m.alt {
            return false;
        }
        if vk == VK_ESCAPE {
            // Esc остаётся «выходом»; перехватываем только Ctrl+Esc (открывает Пуск).
            return m.ctrl && !m.shift && !m.alt;
        }
        if vk == VK_CAPITAL {
            return false;
        }
        let is_system_modifier = matches!(
            vk,
            keymap::VK_LWIN | keymap::VK_RWIN | keymap::VK_LMENU | keymap::VK_RMENU
        );
        is_system_modifier || self.system_modifier_captured()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::keymap::*;

    const ON: Context = Context {
        capture_on: true,
        foreground_is_ours: true,
    };
    const BACKGROUND: Context = Context {
        capture_on: true,
        foreground_is_ours: false,
    };
    const OFF: Context = Context {
        capture_on: false,
        foreground_is_ours: true,
    };

    const VK_E: u32 = 0x45;
    const VK_L: u32 = 0x4C;
    const VK_T: u32 = 0x54;
    const VK_F4: u32 = 0x73;

    fn scan_of(vk: u32) -> (u32, bool) {
        match vk {
            VK_E => (0x12, false),
            VK_L => (0x26, false),
            VK_T => (0x14, false),
            VK_F4 => (0x3E, false),
            VK_TAB => (0x0F, false),
            VK_ESCAPE => (0x01, false),
            VK_DELETE => (0x53, true),
            VK_CAPITAL => (0x3A, false),
            VK_LCONTROL => (0x1D, false),
            VK_LSHIFT => (0x2A, false),
            VK_LMENU => (0x38, false),
            VK_LWIN => (0x5B, true),
            _ => (0, false),
        }
    }

    fn key(vk: u32, kind: KeyKind, time_ms: u64) -> RawKey {
        let (scan, extended) = scan_of(vk);
        RawKey {
            vk,
            scan,
            extended,
            injected: false,
            kind,
            time_ms,
        }
    }

    fn down(t: &mut KeyTracker, vk: u32, ctx: Context) -> Outcome {
        t.process(key(vk, KeyKind::Down, 0), ctx)
    }

    fn up(t: &mut KeyTracker, vk: u32, ctx: Context) -> Outcome {
        t.process(key(vk, KeyKind::Up, 0), ctx)
    }

    #[test]
    fn win_e_is_captured_and_reported() {
        let mut t = KeyTracker::new(false);
        assert!(down(&mut t, VK_LWIN, ON).block);
        let e = down(&mut t, VK_E, ON);
        assert!(e.block);
        let ev = e.event.unwrap();
        assert_eq!(ev.code, "KeyE");
        assert!(ev.modifiers.win && ev.prevented);
        assert!(up(&mut t, VK_E, ON).block);
        assert!(up(&mut t, VK_LWIN, ON).block);
    }

    #[test]
    fn alt_tab_and_alt_f4_are_captured() {
        let mut t = KeyTracker::new(false);
        assert!(down(&mut t, VK_LMENU, ON).block);
        assert!(down(&mut t, VK_TAB, ON).block);
        assert!(down(&mut t, VK_F4, ON).block);
    }

    #[test]
    fn ctrl_letter_reaches_the_window_but_is_reported() {
        let mut t = KeyTracker::new(false);
        assert!(!down(&mut t, VK_LCONTROL, ON).block);
        let l = down(&mut t, VK_L, ON);
        assert!(!l.block, "Ctrl+L обрабатывает тренажёр, а не ОС");
        let ev = l.event.unwrap();
        assert!(ev.modifiers.ctrl && !ev.prevented);
        assert!(!down(&mut t, VK_T, ON).block);
    }

    #[test]
    fn ctrl_esc_is_captured_but_plain_esc_is_not() {
        let mut t = KeyTracker::new(false);
        assert!(!down(&mut t, VK_ESCAPE, ON).block);
        up(&mut t, VK_ESCAPE, ON);
        down(&mut t, VK_LCONTROL, ON);
        assert!(down(&mut t, VK_ESCAPE, ON).block);
    }

    #[test]
    fn emergency_combinations_always_pass() {
        let mut t = KeyTracker::new(false);
        down(&mut t, VK_LCONTROL, ON);
        down(&mut t, VK_LSHIFT, ON);
        assert!(
            !down(&mut t, VK_ESCAPE, ON).block,
            "Ctrl+Shift+Esc — Диспетчер задач"
        );

        let mut t = KeyTracker::new(false);
        down(&mut t, VK_LCONTROL, ON);
        down(&mut t, VK_LMENU, ON);
        assert!(!down(&mut t, VK_DELETE, ON).block, "Ctrl+Alt+Del");
    }

    #[test]
    fn nothing_is_blocked_or_reported_in_background() {
        let mut t = KeyTracker::new(false);
        let w = down(&mut t, VK_LWIN, BACKGROUND);
        assert!(!w.block && w.event.is_none());
        let e = down(&mut t, VK_E, BACKGROUND);
        assert!(
            !e.block && e.event.is_none(),
            "чужой ввод не должен попадать в тренажёр"
        );
    }

    #[test]
    fn nothing_is_blocked_when_mode_is_off() {
        let mut t = KeyTracker::new(false);
        let o = down(&mut t, VK_LMENU, OFF);
        assert!(!o.block && o.event.is_none());
    }

    #[test]
    fn key_up_mirrors_key_down_after_focus_change() {
        // Win нажат в фокусе (перехвачен), отпущен после ухода фокуса — тоже перехватываем,
        // иначе ОС получит «отпускание» без «нажатия».
        let mut t = KeyTracker::new(false);
        assert!(down(&mut t, VK_LWIN, ON).block);
        assert!(up(&mut t, VK_LWIN, BACKGROUND).block);

        // Alt нажат в другой программе, отпущен уже у нас — отдаём ОС, иначе Alt «залипнет».
        let mut t = KeyTracker::new(false);
        assert!(!down(&mut t, VK_LMENU, BACKGROUND).block);
        let o = up(&mut t, VK_LMENU, ON);
        assert!(!o.block && o.event.is_none());
    }

    #[test]
    fn shift_and_letters_pass_for_normal_typing() {
        let mut t = KeyTracker::new(false);
        assert!(!down(&mut t, VK_LSHIFT, ON).block);
        assert!(!down(&mut t, VK_E, ON).block);
        assert!(!down(&mut t, VK_CAPITAL, ON).block);
    }

    #[test]
    fn caps_lock_toggles_and_repeat_is_detected() {
        let mut t = KeyTracker::new(false);
        down(&mut t, VK_CAPITAL, ON);
        let again = down(&mut t, VK_CAPITAL, ON);
        assert!(again.event.as_ref().unwrap().repeat);
        assert!(
            again.event.unwrap().modifiers.caps_lock,
            "автоповтор не переключает Caps Lock"
        );
        up(&mut t, VK_CAPITAL, ON);
        let next = down(&mut t, VK_CAPITAL, ON);
        assert!(!next.event.unwrap().modifiers.caps_lock);
    }

    #[test]
    fn holding_escape_fires_emergency_once() {
        let mut t = KeyTracker::new(false);
        let k = |kind, ms| key(VK_ESCAPE, kind, ms);
        assert!(!t.process(k(KeyKind::Down, 1_000), ON).emergency_release);
        assert!(!t.process(k(KeyKind::Down, 1_500), ON).emergency_release);
        assert!(t.process(k(KeyKind::Down, 2_000), ON).emergency_release);
        assert!(!t.process(k(KeyKind::Down, 2_100), ON).emergency_release);
        t.process(k(KeyKind::Up, 2_200), ON);
        assert!(!t.process(k(KeyKind::Down, 3_000), ON).emergency_release);
    }

    #[test]
    fn injected_input_is_ignored() {
        let mut t = KeyTracker::new(false);
        let mut raw = key(VK_LWIN, KeyKind::Down, 0);
        raw.injected = true;
        let o = t.process(raw, ON);
        assert!(!o.block && o.event.is_none());
    }
}
