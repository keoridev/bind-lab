//! Режим «Системный перехват клавиш»: связывает хук из `bindlab-keyhook` с окном Tauri.
//!
//! - Хук ставится, только когда пользователь включил режим, и снимается при выключении,
//!   аварийном выходе (удержание Esc), закрытии окна и выходе из приложения.
//! - Перехват действует, только пока главное окно на переднем плане; это проверяется
//!   в самом хуке по `GetForegroundWindow()`, а не по событиям фокуса.
//! - События идут во фронтенд из отдельного потока-диспетчера, чтобы callback хука
//!   никогда не ждал сериализации и IPC.

use std::sync::mpsc;
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread;

use bindlab_keyhook::{HookMessage, KeyEvent, KeyKind, KeyboardHook, SharedState};
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, Runtime, WebviewWindow, Window, WindowEvent};

pub const MAIN_WINDOW: &str = "main";
pub const KEY_EVENT: &str = "system-keyboard://key";
pub const STATUS_EVENT: &str = "system-keyboard://status";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModifiersPayload {
    pub ctrl: bool,
    pub alt: bool,
    pub shift: bool,
    pub win: bool,
    pub caps_lock: bool,
}

/// Событие клавиши для фронтенда (`SystemKeyEvent` в TypeScript).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KeyPayload {
    /// `KeyboardEvent.code`: `KeyE`, `ControlLeft`, `MetaLeft`…
    pub code: &'static str,
    pub vk_code: u32,
    pub scan_code: u32,
    /// Название клавиши для интерфейса: «Ctrl», «E», «F4».
    pub key: String,
    /// `keydown` или `keyup`.
    #[serde(rename = "type")]
    pub kind: &'static str,
    pub repeat: bool,
    pub modifiers: ModifiersPayload,
    /// Нажатие поглощено на уровне Windows и до WebView не дошло.
    pub prevented: bool,
    pub time_ms: u64,
}

impl From<KeyEvent> for KeyPayload {
    fn from(e: KeyEvent) -> Self {
        Self {
            code: e.code,
            vk_code: e.vk_code,
            scan_code: e.scan_code,
            key: e.key,
            kind: match e.kind {
                KeyKind::Down => "keydown",
                KeyKind::Up => "keyup",
            },
            repeat: e.repeat,
            modifiers: ModifiersPayload {
                ctrl: e.modifiers.ctrl,
                alt: e.modifiers.alt,
                shift: e.modifiers.shift,
                win: e.modifiers.win,
                caps_lock: e.modifiers.caps_lock,
            },
            prevented: e.prevented,
            time_ms: e.time_ms,
        }
    }
}

/// Состояние режима для индикатора в интерфейсе.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CaptureStatus {
    /// Платформа поддерживает системный перехват (Windows).
    pub supported: bool,
    /// Пользователь включил режим.
    pub enabled: bool,
    /// Хук установлен прямо сейчас.
    pub hook_active: bool,
    /// Главное окно BindLab в фокусе.
    pub focused: bool,
    /// Режим выключен удержанием Esc.
    pub emergency_released: bool,
    pub last_error: Option<String>,
}

#[derive(Default)]
struct Inner {
    hook: Option<KeyboardHook>,
    enabled: bool,
    focused: bool,
    emergency_released: bool,
    last_error: Option<String>,
}

/// Управляемое состояние Tauri.
pub struct SystemKeyboard {
    shared: Arc<SharedState>,
    inner: Mutex<Inner>,
}

impl Default for SystemKeyboard {
    fn default() -> Self {
        Self {
            shared: Arc::new(SharedState::new(0)),
            inner: Mutex::new(Inner::default()),
        }
    }
}

impl SystemKeyboard {
    fn lock(&self) -> MutexGuard<'_, Inner> {
        // Отравленный мьютекс не повод оставлять хук висеть: берём данные как есть.
        self.inner
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn status(&self) -> CaptureStatus {
        let inner = self.lock();
        CaptureStatus {
            supported: bindlab_keyhook::is_supported(),
            enabled: inner.enabled,
            hook_active: inner.hook.is_some(),
            focused: inner.focused,
            emergency_released: inner.emergency_released,
            last_error: inner.last_error.clone(),
        }
    }
}

fn emit_status<R: Runtime>(app: &AppHandle<R>) {
    let status = app.state::<SystemKeyboard>().status();
    let _ = app.emit_to(MAIN_WINDOW, STATUS_EVENT, status);
}

fn main_window<R: Runtime>(app: &AppHandle<R>) -> Result<WebviewWindow<R>, String> {
    app.get_webview_window(MAIN_WINDOW)
        .ok_or_else(|| "главное окно не найдено".to_string())
}

#[cfg(windows)]
fn window_handle<R: Runtime>(window: &WebviewWindow<R>) -> Result<isize, String> {
    window
        .hwnd()
        .map(|hwnd| hwnd.0 as isize)
        .map_err(|e| e.to_string())
}

#[cfg(not(windows))]
fn window_handle<R: Runtime>(_window: &WebviewWindow<R>) -> Result<isize, String> {
    Ok(0)
}

fn enable<R: Runtime>(app: &AppHandle<R>) -> Result<(), String> {
    let window = main_window(app)?;
    let hwnd = window_handle(&window)?;
    let state = app.state::<SystemKeyboard>();
    let mut inner = state.lock();
    inner.emergency_released = false;

    if inner.hook.is_none() {
        state.shared.set_target_hwnd(hwnd);
        let (tx, rx) = mpsc::channel::<HookMessage>();
        let hook = KeyboardHook::start(Arc::clone(&state.shared), tx).map_err(|e| e.to_string())?;
        if let Err(err) = spawn_dispatcher(app.clone(), rx) {
            // Без диспетчера события не дойдут до интерфейса — хук не нужен.
            hook.stop();
            return Err(err);
        }
        inner.hook = Some(hook);
    }

    state.shared.set_capture(true);
    inner.enabled = true;
    inner.focused = window.is_focused().unwrap_or(inner.focused);
    drop(inner);

    crate::webview::set_browser_accelerators(&window, false);
    Ok(())
}

/// Выключает режим и снимает хук. Безопасно вызывать повторно.
fn disable<R: Runtime>(app: &AppHandle<R>, emergency: bool) {
    let state = app.state::<SystemKeyboard>();
    state.shared.set_capture(false);
    let hook = {
        let mut inner = state.lock();
        inner.enabled = false;
        inner.emergency_released = emergency;
        inner.hook.take()
    };
    // Останавливаем вне мьютекса: stop() ждёт завершения потока хука.
    if let Some(hook) = hook {
        hook.stop();
    }
    if let Ok(window) = main_window(app) {
        crate::webview::set_browser_accelerators(&window, true);
    }
}

/// Пересылает сообщения хука во фронтенд. Завершается сам, когда хук снят
/// (отправитель живёт в потоке хука и удаляется вместе с ним).
fn spawn_dispatcher<R: Runtime>(
    app: AppHandle<R>,
    rx: mpsc::Receiver<HookMessage>,
) -> Result<(), String> {
    thread::Builder::new()
        .name("bindlab-key-dispatch".into())
        .spawn(move || {
            for message in rx {
                match message {
                    HookMessage::Key(event) => {
                        let _ = app.emit_to(MAIN_WINDOW, KEY_EVENT, KeyPayload::from(event));
                    }
                    HookMessage::EmergencyRelease => {
                        disable(&app, true);
                        emit_status(&app);
                    }
                }
            }
        })
        .map(|_| ())
        .map_err(|err| format!("не удалось запустить диспетчер событий: {err}"))
}

/// Включить или выключить системный перехват. Возвращает актуальный статус.
#[tauri::command]
pub fn set_system_capture<R: Runtime>(app: AppHandle<R>, enabled: bool) -> CaptureStatus {
    if enabled {
        let result = if bindlab_keyhook::is_supported() {
            enable(&app)
        } else {
            Err(bindlab_keyhook::HookError::Unsupported.to_string())
        };
        if let Err(err) = result {
            disable(&app, false);
            app.state::<SystemKeyboard>().lock().last_error = Some(err);
        } else {
            app.state::<SystemKeyboard>().lock().last_error = None;
        }
    } else {
        disable(&app, false);
    }
    emit_status(&app);
    app.state::<SystemKeyboard>().status()
}

#[tauri::command]
pub fn get_capture_status<R: Runtime>(app: AppHandle<R>) -> CaptureStatus {
    app.state::<SystemKeyboard>().status()
}

/// Фокус главного окна — для индикатора. Сам хук сверяет фокус независимо от этого.
pub fn on_window_event<R: Runtime>(window: &Window<R>, event: &WindowEvent) {
    if window.label() != MAIN_WINDOW {
        return;
    }
    let app = window.app_handle();
    match event {
        WindowEvent::Focused(focused) => {
            app.state::<SystemKeyboard>().lock().focused = *focused;
            emit_status(app);
        }
        WindowEvent::CloseRequested { .. } | WindowEvent::Destroyed => shutdown(app),
        _ => {}
    }
}

/// Снять хук при выходе из приложения.
pub fn shutdown<R: Runtime>(app: &AppHandle<R>) {
    if let Some(state) = app.try_state::<SystemKeyboard>() {
        state.shared.set_capture(false);
        let hook = state.lock().hook.take();
        if let Some(hook) = hook {
            hook.stop();
        }
    }
}
