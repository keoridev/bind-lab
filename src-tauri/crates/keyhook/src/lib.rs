//! Системный перехват клавиатуры для настольной версии BindLab.
//!
//! Хук `WH_KEYBOARD_LL` ставится только пока включён режим «Системный перехват» и работает
//! в собственном потоке с циклом сообщений. Решение «пропустить или перехватить» принимает
//! [`policy::KeyTracker`]; события уходят в канал, а отправкой во фронтенд занимается
//! вызывающая сторона. Внутри callback хука нет ни блокировок, ни ввода-вывода.

pub mod keymap;
pub mod policy;

#[cfg(windows)]
mod win;

use std::sync::atomic::{AtomicBool, AtomicIsize, Ordering};

pub use policy::{KeyEvent, KeyKind, Modifiers};

/// Что хук сообщает наружу.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum HookMessage {
    Key(KeyEvent),
    /// Esc удерживался дольше [`policy::EMERGENCY_HOLD_MS`]: хук уже перестал перехватывать,
    /// осталось снять его и обновить интерфейс.
    EmergencyRelease,
}

/// Флаги, общие для хука и приложения. Читаются в callback без блокировок.
#[derive(Debug, Default)]
pub struct SharedState {
    capture_on: AtomicBool,
    target_hwnd: AtomicIsize,
}

impl SharedState {
    pub fn new(target_hwnd: isize) -> Self {
        Self {
            capture_on: AtomicBool::new(false),
            target_hwnd: AtomicIsize::new(target_hwnd),
        }
    }

    pub fn set_capture(&self, on: bool) {
        self.capture_on.store(on, Ordering::SeqCst);
    }

    pub fn capture_on(&self) -> bool {
        self.capture_on.load(Ordering::SeqCst)
    }

    pub fn set_target_hwnd(&self, hwnd: isize) {
        self.target_hwnd.store(hwnd, Ordering::SeqCst);
    }

    pub fn target_hwnd(&self) -> isize {
        self.target_hwnd.load(Ordering::SeqCst)
    }
}

#[derive(Debug)]
pub enum HookError {
    /// Не Windows: системный перехват недоступен.
    Unsupported,
    /// `SetWindowsHookExW` или поток хука завершились ошибкой.
    Install(String),
}

impl std::fmt::Display for HookError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            HookError::Unsupported => write!(f, "системный перехват доступен только в Windows"),
            HookError::Install(reason) => write!(f, "не удалось установить хук: {reason}"),
        }
    }
}

impl std::error::Error for HookError {}

/// Доступен ли системный перехват на этой платформе.
pub const fn is_supported() -> bool {
    cfg!(windows)
}

#[cfg(windows)]
pub use win::KeyboardHook;

/// Заглушка для macOS и Linux: интерфейс тот же, установка всегда возвращает `Unsupported`.
#[cfg(not(windows))]
pub struct KeyboardHook;

#[cfg(not(windows))]
impl KeyboardHook {
    pub fn start(
        _shared: std::sync::Arc<SharedState>,
        _sink: std::sync::mpsc::Sender<HookMessage>,
    ) -> Result<Self, HookError> {
        Err(HookError::Unsupported)
    }

    pub fn stop(self) {}
}
