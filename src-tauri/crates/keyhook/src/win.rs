//! Windows-часть: установка `WH_KEYBOARD_LL`, цикл сообщений, снятие хука.

use std::cell::RefCell;
use std::sync::mpsc::{self, Sender};
use std::sync::Arc;
use std::thread::{self, JoinHandle};

use windows::Win32::Foundation::{HINSTANCE, LPARAM, LRESULT, WPARAM};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Threading::GetCurrentThreadId;
use windows::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_CAPITAL};
use windows::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, DispatchMessageW, GetForegroundWindow, GetMessageW, PeekMessageW,
    PostThreadMessageW, SetWindowsHookExW, UnhookWindowsHookEx, HC_ACTION, KBDLLHOOKSTRUCT,
    LLKHF_EXTENDED, LLKHF_INJECTED, MSG, PM_NOREMOVE, WH_KEYBOARD_LL, WM_KEYDOWN, WM_KEYUP,
    WM_QUIT, WM_SYSKEYDOWN, WM_SYSKEYUP,
};

use crate::policy::{Context, KeyKind, KeyTracker, RawKey};
use crate::{HookError, HookMessage, SharedState};

/// Данные, нужные callback. Живут в thread-local потока хука: Windows вызывает
/// LL-хук в потоке, который его поставил, так что мьютексы не нужны.
struct HookContext {
    tracker: KeyTracker,
    shared: Arc<SharedState>,
    sink: Sender<HookMessage>,
}

thread_local! {
    static CONTEXT: RefCell<Option<HookContext>> = const { RefCell::new(None) };
}

/// Установленный хук. Снимается в [`KeyboardHook::stop`] или при `Drop`.
pub struct KeyboardHook {
    thread_id: u32,
    join: Option<JoinHandle<()>>,
}

impl KeyboardHook {
    /// Запускает поток, ставит в нём хук и ждёт подтверждения установки.
    pub fn start(shared: Arc<SharedState>, sink: Sender<HookMessage>) -> Result<Self, HookError> {
        let (ready_tx, ready_rx) = mpsc::channel::<Result<u32, String>>();

        let join = thread::Builder::new()
            .name("bindlab-keyhook".into())
            .spawn(move || hook_thread(shared, sink, ready_tx))
            .map_err(|e| HookError::Install(e.to_string()))?;

        match ready_rx.recv() {
            Ok(Ok(thread_id)) => Ok(Self {
                thread_id,
                join: Some(join),
            }),
            Ok(Err(reason)) => {
                let _ = join.join();
                Err(HookError::Install(reason))
            }
            Err(_) => {
                let _ = join.join();
                Err(HookError::Install(
                    "поток хука завершился до установки".into(),
                ))
            }
        }
    }

    /// Просит поток выйти из цикла сообщений, снять хук и дожидается этого.
    pub fn stop(mut self) {
        self.shutdown();
    }

    fn shutdown(&mut self) {
        let Some(join) = self.join.take() else { return };
        // SAFETY: поток с этим id существует, пока не вызван join; очередь сообщений
        // создана до того, как id был передан наружу.
        let posted = unsafe { PostThreadMessageW(self.thread_id, WM_QUIT, WPARAM(0), LPARAM(0)) };
        if posted.is_ok() {
            let _ = join.join();
        }
        // Если сообщение не доставлено, поток уже завершается сам; ждать его нельзя,
        // чтобы не подвесить закрытие приложения.
    }
}

impl Drop for KeyboardHook {
    fn drop(&mut self) {
        self.shutdown();
    }
}

fn hook_thread(
    shared: Arc<SharedState>,
    sink: Sender<HookMessage>,
    ready: Sender<Result<u32, String>>,
) {
    unsafe {
        let thread_id = GetCurrentThreadId();
        let mut msg = MSG::default();
        // Создаём очередь сообщений заранее, иначе PostThreadMessageW(WM_QUIT) может не дойти.
        let _ = PeekMessageW(&mut msg, None, 0, 0, PM_NOREMOVE);

        let caps_lock = (GetKeyState(i32::from(VK_CAPITAL.0)) & 1) != 0;
        CONTEXT.with(|c| {
            *c.borrow_mut() = Some(HookContext {
                tracker: KeyTracker::new(caps_lock),
                shared,
                sink,
            });
        });

        let module: Option<HINSTANCE> = GetModuleHandleW(None).ok().map(Into::into);
        let hook = match SetWindowsHookExW(WH_KEYBOARD_LL, Some(hook_proc), module, 0) {
            Ok(hook) => hook,
            Err(err) => {
                CONTEXT.with(|c| c.borrow_mut().take());
                let _ = ready.send(Err(err.message()));
                return;
            }
        };
        let _ = ready.send(Ok(thread_id));

        // LL-хук вызывается, только пока поток прокачивает сообщения.
        // GetMessageW возвращает 0 на WM_QUIT и -1 при ошибке: в обоих случаях выходим.
        while GetMessageW(&mut msg, None, 0, 0).0 > 0 {
            DispatchMessageW(&msg);
        }

        let _ = UnhookWindowsHookEx(hook);
        CONTEXT.with(|c| c.borrow_mut().take());
    }
}

/// Callback хука. Делает минимум: читает структуру, сверяет фокус, спрашивает политику
/// и кладёт событие в канал. Долгий callback Windows молча снимает (LowLevelHooksTimeout).
unsafe extern "system" fn hook_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code == HC_ACTION as i32 {
        let kind = match wparam.0 as u32 {
            WM_KEYDOWN | WM_SYSKEYDOWN => Some(KeyKind::Down),
            WM_KEYUP | WM_SYSKEYUP => Some(KeyKind::Up),
            _ => None,
        };
        if let Some(kind) = kind {
            // SAFETY: для HC_ACTION lparam указывает на KBDLLHOOKSTRUCT (контракт WH_KEYBOARD_LL).
            let info = unsafe { &*(lparam.0 as *const KBDLLHOOKSTRUCT) };
            let raw = RawKey {
                vk: info.vkCode,
                scan: info.scanCode,
                extended: (info.flags.0 & LLKHF_EXTENDED.0) != 0,
                injected: (info.flags.0 & LLKHF_INJECTED.0) != 0,
                kind,
                time_ms: u64::from(info.time),
            };
            if handle(raw) {
                return LRESULT(1);
            }
        }
    }
    unsafe { CallNextHookEx(None, code, wparam, lparam) }
}

/// Возвращает `true`, если нажатие нужно поглотить.
fn handle(raw: RawKey) -> bool {
    CONTEXT.with(|cell| {
        // try_borrow_mut: при любой неожиданной реентерабельности лучше пропустить клавишу,
        // чем запаниковать внутри системного callback.
        let Ok(mut guard) = cell.try_borrow_mut() else {
            return false;
        };
        let Some(ctx) = guard.as_mut() else {
            return false;
        };

        let target = ctx.shared.target_hwnd();
        // SAFETY: GetForegroundWindow не имеет предусловий.
        let foreground = unsafe { GetForegroundWindow() }.0 as isize;
        let context = Context {
            capture_on: ctx.shared.capture_on(),
            foreground_is_ours: target != 0 && foreground == target,
        };

        let outcome = ctx.tracker.process(raw, context);
        if outcome.emergency_release {
            // Перестаём перехватывать немедленно, не дожидаясь основного потока.
            ctx.shared.set_capture(false);
            let _ = ctx.sink.send(HookMessage::EmergencyRelease);
        }
        if let Some(event) = outcome.event {
            let _ = ctx.sink.send(HookMessage::Key(event));
        }
        outcome.block
    })
}
