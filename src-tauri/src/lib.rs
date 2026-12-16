//! BindLab для Windows/macOS/Linux на Tauri. Системный перехват клавиш работает только в Windows.

mod system_keyboard;
mod webview;

use system_keyboard::SystemKeyboard;
use tauri::RunEvent;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(SystemKeyboard::default())
        .on_window_event(system_keyboard::on_window_event)
        .invoke_handler(tauri::generate_handler![
            system_keyboard::set_system_capture,
            system_keyboard::get_capture_status,
        ])
        .build(tauri::generate_context!())
        .expect("не удалось запустить BindLab")
        .run(|app, event| {
            // Последняя линия обороны: хук не должен пережить приложение.
            if let RunEvent::Exit | RunEvent::ExitRequested { .. } = event {
                system_keyboard::shutdown(app);
            }
        });
}
