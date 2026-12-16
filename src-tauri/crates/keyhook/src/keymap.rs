//! Перевод аппаратных кодов Windows в `KeyboardEvent.code` из DOM.
//!
//! Основной источник — скан-код (физическое место клавиши), поэтому результат
//! не зависит от раскладки: «Ф» на русской раскладке и «A» на английской дают `KeyA`,
//! как и в браузере. Виртуальный код (VK) используется для модификаторов и как запасной
//! вариант, когда скан-кода нет (мультимедийные клавиши, экранные клавиатуры).

pub const VK_BACK: u32 = 0x08;
pub const VK_TAB: u32 = 0x09;
pub const VK_RETURN: u32 = 0x0D;
pub const VK_PAUSE: u32 = 0x13;
pub const VK_CAPITAL: u32 = 0x14;
pub const VK_ESCAPE: u32 = 0x1B;
pub const VK_SPACE: u32 = 0x20;
pub const VK_DELETE: u32 = 0x2E;
pub const VK_LWIN: u32 = 0x5B;
pub const VK_RWIN: u32 = 0x5C;
pub const VK_APPS: u32 = 0x5D;
pub const VK_F1: u32 = 0x70;
pub const VK_F24: u32 = 0x87;
pub const VK_NUMLOCK: u32 = 0x90;
pub const VK_LSHIFT: u32 = 0xA0;
pub const VK_RSHIFT: u32 = 0xA1;
pub const VK_LCONTROL: u32 = 0xA2;
pub const VK_RCONTROL: u32 = 0xA3;
pub const VK_LMENU: u32 = 0xA4;
pub const VK_RMENU: u32 = 0xA5;

/// DOM-код клавиши (`KeyE`, `ControlLeft`, `MetaLeft`…) или `"Unidentified"`.
pub fn dom_code(vk: u32, scan: u32, extended: bool) -> &'static str {
    // Модификаторы и особые клавиши надёжнее определять по VK:
    // у правого Shift и Pause/NumLock скан-коды и флаг extended ведут себя непоследовательно.
    match vk {
        VK_LSHIFT => return "ShiftLeft",
        VK_RSHIFT => return "ShiftRight",
        VK_LCONTROL => return "ControlLeft",
        VK_RCONTROL => return "ControlRight",
        VK_LMENU => return "AltLeft",
        VK_RMENU => return "AltRight",
        VK_LWIN => return "MetaLeft",
        VK_RWIN => return "MetaRight",
        VK_APPS => return "ContextMenu",
        VK_PAUSE => return "Pause",
        VK_NUMLOCK => return "NumLock",
        _ => {}
    }
    if let Some(code) = code_from_scan(scan, extended) {
        return code;
    }
    code_from_vk(vk)
}

fn code_from_scan(scan: u32, extended: bool) -> Option<&'static str> {
    const DIGITS: [&str; 10] = [
        "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9",
        "Digit0",
    ];
    const TOP: [&str; 10] = [
        "KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP",
    ];
    const HOME: [&str; 9] = [
        "KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL",
    ];
    const BOTTOM: [&str; 7] = ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM"];
    const F1_F10: [&str; 10] = ["F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10"];

    let code = match (scan, extended) {
        (0x01, _) => "Escape",
        (0x02..=0x0B, _) => DIGITS[(scan - 0x02) as usize],
        (0x0C, _) => "Minus",
        (0x0D, _) => "Equal",
        (0x0E, _) => "Backspace",
        (0x0F, _) => "Tab",
        (0x10..=0x19, _) => TOP[(scan - 0x10) as usize],
        (0x1A, _) => "BracketLeft",
        (0x1B, _) => "BracketRight",
        (0x1C, false) => "Enter",
        (0x1C, true) => "NumpadEnter",
        (0x1D, false) => "ControlLeft",
        (0x1D, true) => "ControlRight",
        (0x1E..=0x26, _) => HOME[(scan - 0x1E) as usize],
        (0x27, _) => "Semicolon",
        (0x28, _) => "Quote",
        (0x29, _) => "Backquote",
        (0x2A, _) => "ShiftLeft",
        (0x2B, _) => "Backslash",
        (0x2C..=0x32, _) => BOTTOM[(scan - 0x2C) as usize],
        (0x33, _) => "Comma",
        (0x34, _) => "Period",
        (0x35, false) => "Slash",
        (0x35, true) => "NumpadDivide",
        (0x36, _) => "ShiftRight",
        (0x37, false) => "NumpadMultiply",
        (0x37, true) => "PrintScreen",
        (0x38, false) => "AltLeft",
        (0x38, true) => "AltRight",
        (0x39, _) => "Space",
        (0x3A, _) => "CapsLock",
        (0x3B..=0x44, _) => F1_F10[(scan - 0x3B) as usize],
        (0x46, _) => "ScrollLock",
        (0x47, false) => "Numpad7",
        (0x47, true) => "Home",
        (0x48, false) => "Numpad8",
        (0x48, true) => "ArrowUp",
        (0x49, false) => "Numpad9",
        (0x49, true) => "PageUp",
        (0x4A, _) => "NumpadSubtract",
        (0x4B, false) => "Numpad4",
        (0x4B, true) => "ArrowLeft",
        (0x4C, _) => "Numpad5",
        (0x4D, false) => "Numpad6",
        (0x4D, true) => "ArrowRight",
        (0x4E, _) => "NumpadAdd",
        (0x4F, false) => "Numpad1",
        (0x4F, true) => "End",
        (0x50, false) => "Numpad2",
        (0x50, true) => "ArrowDown",
        (0x51, false) => "Numpad3",
        (0x51, true) => "PageDown",
        (0x52, false) => "Numpad0",
        (0x52, true) => "Insert",
        (0x53, false) => "NumpadDecimal",
        (0x53, true) => "Delete",
        (0x56, _) => "IntlBackslash",
        (0x57, _) => "F11",
        (0x58, _) => "F12",
        (0x5B, true) => "MetaLeft",
        (0x5C, true) => "MetaRight",
        (0x5D, true) => "ContextMenu",
        _ => return None,
    };
    Some(code)
}

fn code_from_vk(vk: u32) -> &'static str {
    const F_KEYS: [&str; 24] = [
        "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "F13", "F14",
        "F15", "F16", "F17", "F18", "F19", "F20", "F21", "F22", "F23", "F24",
    ];
    const LETTERS: [&str; 26] = [
        "KeyA", "KeyB", "KeyC", "KeyD", "KeyE", "KeyF", "KeyG", "KeyH", "KeyI", "KeyJ", "KeyK",
        "KeyL", "KeyM", "KeyN", "KeyO", "KeyP", "KeyQ", "KeyR", "KeyS", "KeyT", "KeyU", "KeyV",
        "KeyW", "KeyX", "KeyY", "KeyZ",
    ];
    const DIGITS: [&str; 10] = [
        "Digit0", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8",
        "Digit9",
    ];
    match vk {
        VK_BACK => "Backspace",
        VK_TAB => "Tab",
        VK_RETURN => "Enter",
        VK_CAPITAL => "CapsLock",
        VK_ESCAPE => "Escape",
        VK_SPACE => "Space",
        VK_DELETE => "Delete",
        0x21 => "PageUp",
        0x22 => "PageDown",
        0x23 => "End",
        0x24 => "Home",
        0x25 => "ArrowLeft",
        0x26 => "ArrowUp",
        0x27 => "ArrowRight",
        0x28 => "ArrowDown",
        0x2D => "Insert",
        0x30..=0x39 => DIGITS[(vk - 0x30) as usize],
        0x41..=0x5A => LETTERS[(vk - 0x41) as usize],
        VK_F1..=VK_F24 => F_KEYS[(vk - VK_F1) as usize],
        _ => "Unidentified",
    }
}

/// Короткое человекочитаемое название клавиши для интерфейса и логов.
pub fn key_label(code: &str) -> String {
    if let Some(letter) = code.strip_prefix("Key") {
        return letter.to_string();
    }
    if let Some(digit) = code.strip_prefix("Digit") {
        return digit.to_string();
    }
    let label = match code {
        "ControlLeft" | "ControlRight" => "Ctrl",
        "AltLeft" => "Alt",
        "AltRight" => "AltGr",
        "ShiftLeft" | "ShiftRight" => "Shift",
        "MetaLeft" | "MetaRight" => "Win",
        "Escape" => "Esc",
        "Space" => "Пробел",
        "CapsLock" => "Caps Lock",
        "ArrowUp" => "↑",
        "ArrowDown" => "↓",
        "ArrowLeft" => "←",
        "ArrowRight" => "→",
        "Backquote" => "`",
        "Minus" => "-",
        "Equal" => "=",
        "BracketLeft" => "[",
        "BracketRight" => "]",
        "Backslash" => "\\",
        "Semicolon" => ";",
        "Quote" => "'",
        "Comma" => ",",
        "Period" => ".",
        "Slash" => "/",
        "ContextMenu" => "Меню",
        other => other,
    };
    label.to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn letters_follow_physical_position_not_layout() {
        // Скан-код 0x12 — клавиша «E»/«У». VK на русской раскладке тот же, но важен скан-код.
        assert_eq!(dom_code(0x45, 0x12, false), "KeyE");
        assert_eq!(dom_code(0x4C, 0x26, false), "KeyL");
        assert_eq!(dom_code(0x54, 0x14, false), "KeyT");
    }

    #[test]
    fn modifiers_are_split_left_and_right() {
        assert_eq!(dom_code(VK_LCONTROL, 0x1D, false), "ControlLeft");
        assert_eq!(dom_code(VK_RCONTROL, 0x1D, true), "ControlRight");
        // У правого Shift Windows иногда ставит флаг extended — ориентируемся на VK.
        assert_eq!(dom_code(VK_RSHIFT, 0x36, true), "ShiftRight");
        assert_eq!(dom_code(VK_LWIN, 0x5B, true), "MetaLeft");
        assert_eq!(dom_code(VK_RMENU, 0x38, true), "AltRight");
    }

    #[test]
    fn extended_flag_separates_navigation_from_numpad() {
        assert_eq!(dom_code(0x26, 0x48, true), "ArrowUp");
        assert_eq!(dom_code(0x68, 0x48, false), "Numpad8");
        assert_eq!(dom_code(VK_RETURN, 0x1C, true), "NumpadEnter");
        assert_eq!(dom_code(VK_RETURN, 0x1C, false), "Enter");
        assert_eq!(dom_code(VK_DELETE, 0x53, true), "Delete");
    }

    #[test]
    fn falls_back_to_vk_without_scan_code() {
        assert_eq!(dom_code(0x45, 0, false), "KeyE");
        assert_eq!(dom_code(0x73, 0, false), "F4");
        assert_eq!(dom_code(0xAD, 0, false), "Unidentified");
    }

    #[test]
    fn labels_are_readable() {
        assert_eq!(key_label("KeyE"), "E");
        assert_eq!(key_label("Digit7"), "7");
        assert_eq!(key_label("MetaLeft"), "Win");
        assert_eq!(key_label("ControlRight"), "Ctrl");
        assert_eq!(key_label("F4"), "F4");
    }
}
