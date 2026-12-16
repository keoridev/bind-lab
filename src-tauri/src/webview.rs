//! Настройки WebView2, которые нельзя задать из JavaScript.

use tauri::{Runtime, WebviewWindow};

/// Включает или выключает «браузерные» сочетания WebView2: F5 и Ctrl+R (перезагрузка),
/// Ctrl+P (печать), Ctrl+F (поиск), Ctrl+N (новое окно) и т. п. Пока идёт системный перехват,
/// они выключены, чтобы Ctrl+буква доставалась тренажёру, а не движку браузера.
/// Сочетания, которые обрабатывает сама страница, это не затрагивает.
#[cfg(windows)]
pub fn set_browser_accelerators<R: Runtime>(window: &WebviewWindow<R>, enabled: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Settings3;
    use windows_core::Interface;

    let _ = window.with_webview(move |webview| {
        // SAFETY: вызовы COM выполняются в потоке WebView2, куда нас переносит with_webview.
        unsafe {
            let Ok(core) = webview.controller().CoreWebView2() else {
                return;
            };
            let Ok(settings) = core.Settings() else {
                return;
            };
            if let Ok(settings) = settings.cast::<ICoreWebView2Settings3>() {
                let _ = settings.SetAreBrowserAcceleratorKeysEnabled(enabled);
            }
        }
    });
}

#[cfg(not(windows))]
pub fn set_browser_accelerators<R: Runtime>(_window: &WebviewWindow<R>, _enabled: bool) {}
