#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

//! 词灵小窗 —— 一个透明、无边框、可置顶的小窗口，专门用来随手看一眼单词卡。
//!
//! 结构照抄主程序（desktop-rs）：先起一个只监听 127.0.0.1 的静态服务，
//! 再用 WebView2 加载网页版游戏 `/cards/index.html`。窗口本身透明，
//! 页面里只画一张带圆角的小卡片，所以桌面四周能透出来。

use std::fs;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::{Path, PathBuf};
use std::thread;
use std::time::Duration;

use std::sync::atomic::{AtomicBool, Ordering};

mod assets;
mod art_pack;

use tao::dpi::{LogicalSize, PhysicalPosition};
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy};
use tao::window::WindowBuilder;
use tiny_http::{Header, Response, Server};
use wry::{NewWindowResponse, WebViewBuilder};

#[cfg(windows)]
use std::cell::Cell;
#[cfg(windows)]
use tao::platform::windows::{WindowBuilderExtWindows, WindowExtWindows};
#[cfg(windows)]
use windows::{
    core::{IUnknown, Interface},
    Win32::{
        Foundation::HWND,
        Graphics::DirectComposition::{DCompositionCreateDevice2, IDCompositionDevice, IDCompositionTarget, IDCompositionVisual},
        System::Com::{CoInitializeEx, COINIT_APARTMENTTHREADED},
        UI::{
            Input::KeyboardAndMouse::HOT_KEY_MODIFIERS,
            WindowsAndMessaging::{GetMessageW, MSG},
        },
    },
};
#[cfg(windows)]
use wry::WebViewBuilderExtWindows;

#[cfg(windows)]
#[link(name = "user32")]
extern "system" {
    fn SetProcessDpiAwarenessContext(context: isize) -> i32;
    fn SetProcessDPIAware() -> i32;
    fn ReleaseCapture() -> i32;
    fn SendMessageW(hwnd: isize, msg: u32, wparam: usize, lparam: isize) -> isize;
    fn LoadImageW(hinst: isize, name: *const u16, kind: u32, cx: i32, cy: i32, flags: u32) -> isize;
}

const APP_TITLE: &str = "词灵图鉴";
/// 应用图标（与网页版同一枚印章，多尺寸 ICO）
#[cfg(windows)]
const APP_ICON: &[u8] = include_bytes!("../assets/app.ico");
/// 首次启动的大小；之后完全按用户上次拉出来的宽高恢复
const DEFAULT_SIZE: (f64, f64) = (420.0, 720.0);
const MIN_SIZE: (f64, f64) = (320.0, 420.0);

#[cfg(windows)]
struct CompositionHost {
    device: IDCompositionDevice,
    _target: IDCompositionTarget,
    visual: IDCompositionVisual,
}

#[cfg(windows)]
fn create_composition_host(hwnd: isize) -> windows::core::Result<CompositionHost> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let device: IDCompositionDevice = DCompositionCreateDevice2(None::<&IUnknown>)?;
        let target = device.CreateTargetForHwnd(HWND(hwnd as *mut _), true)?;
        let visual = device.CreateVisual()?;
        target.SetRoot(&visual)?;
        device.Commit()?;
        Ok(CompositionHost { device, _target: target, visual })
    }
}

/// 把嵌入的 ICO 落到 %APPDATA% 再用 LoadImage 设成窗口图标（小窗 + 任务栏）。
/// 这样不用在 Rust 里解 PNG，也不依赖 exe 资源编译（rc.exe）。
#[cfg(windows)]
fn apply_icon(window: &tao::window::Window) {
    use std::os::windows::ffi::OsStrExt;
    let Some(base) = std::env::var_os("APPDATA") else { return; };
    let dir = PathBuf::from(base).join("IELTS-Float");
    let _ = fs::create_dir_all(&dir);
    let file = dir.join("app.ico");
    if fs::write(&file, APP_ICON).is_err() {
        note("icon write failed");
        return;
    }
    let wide: Vec<u16> = file.as_os_str().encode_wide().chain(std::iter::once(0)).collect();
    unsafe {
        const IMAGE_ICON: u32 = 1;
        const LR_LOADFROMFILE: u32 = 0x10;
        const LR_DEFAULTSIZE: u32 = 0x40;
        const WM_SETICON: u32 = 0x0080;
        const ICON_SMALL: usize = 0;
        const ICON_BIG: usize = 1;
        let hicon = LoadImageW(0, wide.as_ptr(), IMAGE_ICON, 0, 0, LR_LOADFROMFILE | LR_DEFAULTSIZE);
        if hicon == 0 {
            note("icon load failed");
            return;
        }
        SendMessageW(window.hwnd(), WM_SETICON, ICON_BIG, hicon);
        SendMessageW(window.hwnd(), WM_SETICON, ICON_SMALL, hicon);
        note("icon applied");
    }
}

#[derive(Debug)]
enum Cmd {
    Drag,
    Close,
    Minimize,
    Pin(bool),
    QueryPin,
    EnsurePin,
    MaximizeToggle,
    /// 全局热键转发的页面动作：next / speak / skin / more / hide
    Hotkey(&'static str),
    ToggleVisible,
}

/// 全局热键编号（同一个进程内唯一即可）
#[cfg(windows)]
const HK_DRAW: i32 = 1;
#[cfg(windows)]
const HK_BINDER: i32 = 2;
#[cfg(windows)]
const HK_TROPHY: i32 = 3;
#[cfg(windows)]
const HK_HOME: i32 = 4;
#[cfg(windows)]
const HK_FONT_UP: i32 = 5;
#[cfg(windows)]
const HK_FONT_DOWN: i32 = 6;
#[cfg(windows)]
const HK_THEME: i32 = 7;
#[cfg(windows)]
const HK_PIN: i32 = 8;

/// 热键线程注册成功才允许"隐藏窗口"，否则隐藏了就再也叫不回来
static HOTKEYS_READY: AtomicBool = AtomicBool::new(false);

/// 热键线程要读置顶状态，所以放在全局而不是闭包里
static PINNED: AtomicBool = AtomicBool::new(true);

/// 在独立线程里注册全局热键，并用它自己的消息循环收 WM_HOTKEY。
/// 这样窗口失焦时也能换词、发音、切皮肤——不需要键盘钩子，也不影响别的程序。
#[cfg(windows)]
fn spawn_hotkeys(proxy: EventLoopProxy<Cmd>) {
    thread::spawn(move || unsafe {
        use windows::Win32::UI::Input::KeyboardAndMouse::{RegisterHotKey, MOD_ALT, MOD_CONTROL, MOD_NOREPEAT};
        use windows::Win32::UI::WindowsAndMessaging::WM_HOTKEY;

        let modifiers = HOT_KEY_MODIFIERS(MOD_CONTROL.0 | MOD_ALT.0 | MOD_NOREPEAT.0);
        // 都是 Ctrl+Alt+字母，避开了系统保留组合，也不会误伤正常打字
        let bindings: [(i32, u32, &str); 8] = [
            (HK_DRAW, 0x57, "W"),
            (HK_BINDER, 0x42, "B"),
            (HK_TROPHY, 0x54, "T"),
            (HK_HOME, 0x48, "H"),
            (HK_FONT_UP, 0xBB, "="),
            (HK_FONT_DOWN, 0xBD, "-"),
            (HK_THEME, 0x4B, "K"),
            (HK_PIN, 0x50, "P"),
        ];
        let mut ok = 0usize;
        for (id, vk, name) in bindings {
            match RegisterHotKey(None, id, modifiers, vk) {
                Ok(()) => ok += 1,
                Err(error) => note(&format!("hotkey Ctrl+Alt+{name} failed: {error}")),
            }
        }
        HOTKEYS_READY.store(ok > 0, Ordering::Relaxed);
        note(&format!("hotkeys registered {ok}/8"));
        if ok == 0 {
            return;
        }

        let mut message = MSG::default();
        while GetMessageW(&mut message, None, 0, 0).as_bool() {
            if message.message != WM_HOTKEY {
                continue;
            }
            let command = match message.wParam.0 as i32 {
                HK_DRAW => Some(Cmd::Hotkey("draw")),
                HK_BINDER => Some(Cmd::Hotkey("binder")),
                HK_TROPHY => Some(Cmd::Hotkey("trophy")),
                HK_PIN => Some(Cmd::Hotkey("pin")),
                HK_HOME => Some(Cmd::Hotkey("home")),
                HK_FONT_UP => Some(Cmd::Hotkey("font+")),
                HK_FONT_DOWN => Some(Cmd::Hotkey("font-")),
                HK_THEME => Some(Cmd::Hotkey("theme")),
                _ => None,
            };
            if let Some(command) = command {
                if proxy.send_event(command).is_err() {
                    break;
                }
            }
        }
    });
}

fn config_dir() -> Option<PathBuf> {
    std::env::var_os("APPDATA").map(|base| PathBuf::from(base).join("IELTS-Float"))
}

fn note(message: &str) {
    if let Some(path) = config_dir().map(|dir| dir.join("float.log")) {
        if let Some(parent) = path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if let Ok(mut file) = fs::OpenOptions::new().create(true).append(true).open(path) {
            let _ = writeln!(file, "{message}");
        }
    }
}

fn bounds_path() -> Option<PathBuf> {
    config_dir().map(|dir| dir.join("window.txt"))
}

/// window.txt 里存的是 `x,y,w,h`；老版本是 `x,y,mode`，两种都认。
#[derive(Clone, Copy, Default)]
struct SavedBounds {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    mini: bool,
}

fn load_bounds() -> Option<SavedBounds> {
    let text = fs::read_to_string(bounds_path()?).ok()?;
    let parts: Vec<&str> = text.trim().split(',').map(|v| v.trim()).collect();
    let x = parts.first()?.parse::<i32>().ok()?;
    let y = parts.get(1)?.parse::<i32>().ok()?;
    let mut saved = SavedBounds { x, y, ..SavedBounds::default() };
    // 第三段可能是尺寸（新格式）也可能是模式（老格式）
    match parts.get(2).map(|v| *v) {
        Some("mini") => saved.mini = true,
        Some("normal") => saved.mini = false,
        Some(value) => {
            if let Ok(width) = value.parse::<u32>() {
                let height = parts.get(3).and_then(|h| h.parse::<u32>().ok()).unwrap_or(0);
                // 历史版本曾把最小化时的 94x28 存进来，这种直接丢弃
                if width >= MIN_SIZE.0 as u32 && height >= MIN_SIZE.1 as u32 {
                    saved.width = width;
                    saved.height = height;
                }
            }
        }
        None => {}
    }
    Some(saved)
}

fn save_bounds(window: &tao::window::Window) {
    // 最小化/拖到屏幕外时几何是 -32000 或 94x28，存下来会污染下次启动
    if window.is_minimized() {
        return;
    }
    let Ok(position) = window.outer_position() else { return };
    if position.x <= -30000 || position.y <= -30000 {
        return;
    }
    let Some(path) = bounds_path() else { return };
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    // 存逻辑尺寸（CSS 像素），与恢复时的 LogicalSize 对齐；否则高 DPI 下窗口会越开越小
    let scale = window.scale_factor();
    let logical = window.inner_size().to_logical::<f64>(scale);
    let width = logical.width.round().max(1.0) as u32;
    let height = logical.height.round().max(1.0) as u32;
    if width < MIN_SIZE.0 as u32 || height < MIN_SIZE.1 as u32 {
        return;
    }
    let _ = fs::write(path, format!("{},{},{},{}", position.x, position.y, width, height));
}

/// 和主程序一样：别把窗口开到已经拔掉的显示器上，否则看起来像没启动。
fn ensure_on_screen(window: &tao::window::Window) {
    let Ok(position) = window.outer_position() else { return };
    let size = window.outer_size();
    let overlaps = |monitor: &tao::monitor::MonitorHandle| {
        let mp = monitor.position();
        let ms = monitor.size();
        let left = position.x.max(mp.x);
        let top = position.y.max(mp.y);
        let right = (position.x + size.width as i32).min(mp.x + ms.width as i32);
        let bottom = (position.y + size.height as i32).min(mp.y + ms.height as i32);
        right - left >= 120 && bottom - top >= 80
    };
    if window.available_monitors().any(|monitor| overlaps(&monitor)) {
        return;
    }
    if let Some(monitor) = window.primary_monitor().or_else(|| window.current_monitor()).or_else(|| window.available_monitors().next()) {
        let mp = monitor.position();
        let ms = monitor.size();
        let x = mp.x + (ms.width as i32 - size.width as i32).max(0) - 40;
        let y = mp.y + 80;
        window.set_outer_position(PhysicalPosition::new(x.max(mp.x + 8), y));
        note(&format!("window was off-screen, moved to {x},{y}"));
    }
}

fn find_root() -> Option<PathBuf> {
    // 开发时：exe 旁边（或上层）有 cards/index.html 就用磁盘上的页面，改完刷新即可生效。
    // 发布时：找不到也没关系，页面已经全量内联进 exe（见 assets.rs）。
    let exe = std::env::current_exe().ok()?;
    let mut dir = exe.parent()?.to_path_buf();
    for _ in 0..5 {
        if dir.join("cards").join("index.html").is_file() {
            return Some(dir);
        }
        dir = dir.parent()?.to_path_buf();
    }
    let cwd = std::env::current_dir().ok()?;
    if cwd.join("cards").join("index.html").is_file() {
        return Some(cwd);
    }
    None
}

fn mime_for(path: &Path) -> &'static str {
    match path.extension().and_then(|value| value.to_str()).unwrap_or("").to_ascii_lowercase().as_str() {
        "html" => "text/html; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" => "application/json; charset=utf-8",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "ico" => "image/x-icon",
        "woff2" => "font/woff2",
        "woff" => "font/woff",
        "ttf" => "font/ttf",
        "mp3" => "audio/mpeg",
        _ => "application/octet-stream",
    }
}

/// 允许对外提供的静态类型（白名单）
fn ext_servable(path: &Path) -> bool {
    matches!(
        path.extension().and_then(|v| v.to_str()).unwrap_or("").to_ascii_lowercase().as_str(),
        "html" | "js" | "mjs" | "css" | "json" | "svg" | "png" | "jpg" | "jpeg" | "webp" | "ico" | "mp3" | "woff2" | "woff" | "ttf"
    )
}

/// 允许对外提供的路径：只放行游戏本体（cards/ 与发音 mp3），其余一律 404
fn servable_path(relative: &str) -> bool {
    if relative == "/cards/index.html" || relative == "/cards" {
        return true;
    }
    // 内部预览/工具页不对外（与 tools/serve-cards.js 保持一致）
    if is_internal_page(relative) {
        return false;
    }
    if relative.starts_with("/cards/") || relative.starts_with("/ielts/listening/") {
        return true;
    }
    // 首页用相对路径引用的单层资源，如 /game.js /styles.css
    if relative.starts_with('/') && relative.len() > 2 && !relative[1..].contains('/') {
        return ext_servable(Path::new(relative));
    }
    false
}

/// 内部预览/工具页：不通过本地端口暴露
fn is_internal_page(relative: &str) -> bool {
    let name = relative.rsplit('/').next().unwrap_or("");
    matches!(name, "all-cards.html" | "library.html" | "index-game.html")
        || name.starts_with('_')
        || name.starts_with("play.")
        || name.starts_with("rarity.")
        || name.starts_with("cardface-preview.")
}

/// 下载文件名净化：只保留单段安全文件名，禁止路径分隔符 / 保留设备名 / 尾随点空格
fn sanitize_filename(raw: &str) -> String {
    let base = raw
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or("")
        .trim()
        .trim_matches('.');
    let mut out: String = base
        .chars()
        .filter(|c| !matches!(c, '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|') && !c.is_control())
        .take(120)
        .collect();
    out = out.trim_end_matches([' ', '.']).to_string();
    let stem = out.split('.').next().unwrap_or("").to_ascii_uppercase();
    let reserved = ["CON", "PRN", "AUX", "NUL"];
    if reserved.contains(&stem.as_str())
        || (stem.len() == 4
            && (stem.starts_with("COM") || stem.starts_with("LPT"))
            && stem.as_bytes()[3].is_ascii_digit())
    {
        return String::new();
    }
    if out.is_empty() || out == "." || out == ".." {
        return String::new();
    }
    out
}

/// 导航白名单：按 URL 结构比较 scheme/host/port/path，杜绝 userinfo 与后缀 DNS 绕过
fn nav_allowed(target: &str, origin: &str) -> bool {
    let (o_scheme, o_rest) = match origin.split_once("://") {
        Some(v) => v,
        None => return false,
    };
    let (t_scheme, t_rest) = match target.split_once("://") {
        Some(v) => v,
        None => return false,
    };
    if !o_scheme.eq_ignore_ascii_case(t_scheme) {
        return false;
    }
    let take_authority = |s: &str| -> String {
        s.split(['/', '?', '#']).next().unwrap_or("").to_ascii_lowercase()
    };
    let t_authority = take_authority(t_rest);
    if t_authority.contains('@') {
        return false;
    }
    if t_authority != take_authority(o_rest) {
        return false;
    }
    let rest = &t_rest[t_authority.len()..];
    let path = rest.split(['?', '#']).next().unwrap_or("");
    path.starts_with("/cards/") || path.is_empty() || path == "/"
}

fn percent_decode(input: &str) -> String {    let bytes = input.as_bytes();
    let mut output = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        if bytes[index] == b'%' && index + 2 < bytes.len() {
            let high = (bytes[index + 1] as char).to_digit(16);
            let low = (bytes[index + 2] as char).to_digit(16);
            if let (Some(high), Some(low)) = (high, low) {
                output.push(((high << 4) | low) as u8);
                index += 3;
                continue;
            }
        }
        output.push(bytes[index]);
        index += 1;
    }
    String::from_utf8_lossy(&output).into_owned()
}

fn header(name: &str, value: &str) -> Header {
    Header::from_bytes(name.as_bytes(), value.as_bytes()).expect("valid header")
}

fn headers() -> Vec<Header> {
    vec![
        header("X-Content-Type-Options", "nosniff"),
        header("X-Frame-Options", "DENY"),
        header("Referrer-Policy", "no-referrer"),
        header(
            "Content-Security-Policy",
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; \
             img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self'; connect-src 'self'; \
             object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
        ),
    ]
}

fn start_server(root: Option<PathBuf>) -> std::io::Result<u16> {
    let mut last = String::from("no free local port");
    for port in 47900u16..47920 {
        match Server::http(("127.0.0.1", port)) {
            Ok(server) => {
                serve(server, root);
                return Ok(port);
            }
            Err(error) => last = error.to_string(),
        }
    }
    Err(std::io::Error::new(std::io::ErrorKind::AddrInUse, last))
}

fn serve(server: Server, root: Option<PathBuf>) {
    let canonical_root = root.as_ref().map(|path| path.canonicalize().unwrap_or_else(|_| path.clone()));
    thread::spawn(move || {
        for request in server.incoming_requests() {
            let raw = request.url().split('?').next().unwrap_or("/");
            let decoded = percent_decode(raw);
            let mut relative = if decoded == "/" { "/cards/index.html".to_string() } else { decoded };
            // 网页版首页用相对路径引用资源（art/xx.webp、game.js…）：浏览器直接开根路径时
            // 相对路径会解析成 /art/… 而打包资源的位置是 /cards/art/…，这里统一补齐前缀。
            if relative != "/__float_health"
                && !relative.starts_with("/cards/")
                && !relative.starts_with("/ielts/")
            {
                relative = format!("/cards{}", relative);
            }
            // Host 校验：只接受本机名，防 DNS rebinding 借本地端口读文件
            let host_ok = request
                .headers()
                .iter()
                .find(|h| h.field.equiv("Host"))
                .map(|h| {
                    let value = h.value.as_str().to_ascii_lowercase();
                    let name = if value.starts_with('[') {
                        value.split(']').next().map(|s| format!("{s}]")).unwrap_or_default()
                    } else {
                        value.split(':').next().unwrap_or("").to_string()
                    };
                    name == "127.0.0.1" || name == "localhost" || name == "[::1]"
                })
                .unwrap_or(false);
            if !host_ok {
                let _ = request.respond(Response::from_string("misdirected").with_status_code(421));
                continue;
            }
            if relative == "/__float_health" {
                let _ = request.respond(Response::from_data(b"ielts-float-health".to_vec()));
                continue;
            }
            // 路径白名单：不把 exe 所在目录的任意文件（源码、存档、桌面文件）暴露到本地端口
            if !servable_path(&relative) {
                let _ = request.respond(Response::from_string("not found").with_status_code(404));
                continue;
            }
            // 1) 磁盘优先：开发时改了页面，刷新就能看到
            if let Some(canonical_root) = canonical_root.as_ref() {
                let candidate = canonical_root.join(relative.trim_start_matches('/'));
                if let Ok(path) = candidate.canonicalize() {
                    if path.starts_with(canonical_root) && path.is_file() && ext_servable(&path) {
                        if let Ok(file) = fs::File::open(&path) {
                            let mut response = Response::from_file(file);
                            response.add_header(header("Content-Type", mime_for(&path)));
                            response.add_header(header("Cache-Control", "no-cache"));
                            for item in headers() {
                                response.add_header(item);
                            }
                            let _ = request.respond(response);
                            continue;
                        }
                    }
                }
            }
            // 2) 内联资源：双击 exe 就能跑，不需要卡片目录
            if let Some(bytes) = assets::find(&relative) {
                let mut response = Response::from_data(bytes.to_vec());
                response.add_header(header("Content-Type", mime_for(Path::new(&relative))));
                response.add_header(header("Cache-Control", "no-cache"));
                for item in headers() {
                    response.add_header(item);
                }
                let _ = request.respond(response);
                continue;
            }
            // 3) 插画二进制包（8000+ 张 webp，独立打包避免 base64 撑爆编译）
            if let Some((start, len)) = art_pack::find(&relative) {
                let mut response = Response::from_data(art_pack::ART_PACK[start..start + len].to_vec());
                response.add_header(header("Content-Type", mime_for(Path::new(&relative))));
                response.add_header(header("Cache-Control", "max-age=31536000, immutable"));
                for item in headers() {
                    response.add_header(item);
                }
                let _ = request.respond(response);
                continue;
            }
            let _ = request.respond(Response::from_string("not found").with_status_code(404));
        }
    });
}

fn app_running() -> bool {
    (47900u16..47920).any(|port| {
        let Ok(address) = format!("127.0.0.1:{port}").parse::<SocketAddr>() else { return false };
        let Ok(mut stream) = TcpStream::connect_timeout(&address, Duration::from_millis(150)) else { return false };
        let _ = stream.set_read_timeout(Some(Duration::from_millis(600)));
        let _ = stream.write_all(b"GET /__float_health HTTP/1.0\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n");
        let mut buffer = [0u8; 256];
        stream.read(&mut buffer).map(|size| String::from_utf8_lossy(&buffer[..size]).contains("ielts-float-health")).unwrap_or(false)
    })
}

/// 找本机可用的浏览器可执行文件（用来打开 PDF / SVG 这类本地资料）。
#[cfg(target_os = "windows")]
fn browser_exe() -> Option<PathBuf> {
    let candidates = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    ];
    candidates.iter().map(PathBuf::from).find(|path| path.is_file())
}

fn open_external(url: &str) {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        use windows::core::{HSTRING, PCWSTR};
        use windows::Win32::UI::Shell::ShellExecuteW;
        use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;

        // canonicalize() 会加上 `\\?\` verbatim 前缀，别的程序不认
        let cleaned = url.strip_prefix(r"\\?\").unwrap_or(url);
        let is_doc = {
            let lower = cleaned.to_ascii_lowercase();
            lower.ends_with(".pdf") || lower.ends_with(".svg")
        };

        // PDF / SVG：有的机器（比如这台）文件关联是坏的，ShellExecute 静默失败，
        // 所以优先直接拉浏览器；没有浏览器才回退到系统关联。
        if is_doc {
            if let Some(exe) = browser_exe() {
                let spawned = std::process::Command::new(exe)
                    .arg(cleaned)
                    .creation_flags(CREATE_NO_WINDOW)
                    .spawn();
                if spawned.is_ok() {
                    note(&format!("open via browser: {cleaned}"));
                    return;
                }
            }
        }

        let operation = HSTRING::from("open");
        let file = HSTRING::from(cleaned);
        unsafe {
            let result = ShellExecuteW(
                None,
                PCWSTR(operation.as_ptr()),
                PCWSTR(file.as_ptr()),
                PCWSTR::null(),
                PCWSTR::null(),
                SW_SHOWNORMAL,
            );
            if result.0 as usize <= 32 {
                note(&format!("shell open failed ({}) {cleaned}", result.0 as usize));
            }
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = url;
    }
}

fn sync_bounds(webview: &wry::WebView, width: u32, height: u32) {
    let _ = webview.set_bounds(wry::Rect {
        position: wry::dpi::Position::Physical(wry::dpi::PhysicalPosition::new(0, 0)),
        size: wry::dpi::Size::Physical(wry::dpi::PhysicalSize::new(width.max(1), height.max(1))),
    });
}

fn main() -> wry::Result<()> {
    #[cfg(windows)]
    unsafe {
        const PER_MONITOR_AWARE_V2: isize = -4;
        if SetProcessDpiAwarenessContext(PER_MONITOR_AWARE_V2) == 0 {
            SetProcessDPIAware();
        }
    }
    // 调试用：设了 FLOAT_DEBUG_PORT 才开远程调试端口，正常使用时不打开
    let mut browser_args = String::from("--force-device-scale-factor=1");
    if let Ok(port) = std::env::var("FLOAT_DEBUG_PORT") {
        if !port.trim().is_empty() {
            browser_args.push_str(&format!(" --remote-debugging-port={}", port.trim()));
            note(&format!("debug port {port}"));
        }
    }
    std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", browser_args);
    if app_running() {
        return Ok(());
    }

    let event_loop = EventLoopBuilder::<Cmd>::with_user_event().build();
    let proxy = event_loop.create_proxy();
    let animation_proxy = proxy.clone();
    let pin_proxy = proxy.clone();
    let pinned = Cell::new(true);
    let saved = load_bounds();
    // 自由缩放后把尺寸存盘：变化超过 8px 才写，免得拖动时刷盘
    let last_saved = Cell::new((0u32, 0u32));
    let hidden = Cell::new(false);
    // 最大化状态变了才通知页面换 □ / ❐ 图标
    let last_max = Cell::new(false);
    // 还原时要把窗口放回最大化之前的逻辑尺寸（无边框窗口靠 set_maximized(false) 自己还原并不可靠）
    let normal_size: Cell<Option<(f64, f64)>> = Cell::new(None);
    // 调试：只有设了 FLOAT_DEBUG_PORT 才把远程调试端口交给 WebView2（正常启动不带）
    let debug_browser_args: Option<String> = std::env::var("FLOAT_DEBUG_PORT")
        .ok()
        .map(|port| port.trim().to_string())
        .filter(|port| !port.is_empty())
        .map(|port| {
            format!(
                "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection \
                 --autoplay-policy=no-user-gesture-required \
                 --force-device-scale-factor=1 --remote-debugging-port={port}"
            )
        });

    // 尺寸优先用上次的大小（自由缩放后会存下任意尺寸）
    let start_size = match saved {
        Some(b) if b.width >= MIN_SIZE.0 as u32 && b.height >= MIN_SIZE.1 as u32 => {
            (b.width as f64, b.height as f64)
        }
        _ => DEFAULT_SIZE,
    };
    let mut builder = WindowBuilder::new()
        .with_title(APP_TITLE)
        .with_transparent(true)
        .with_decorations(false)
        .with_resizable(true)
        .with_min_inner_size(LogicalSize::new(MIN_SIZE.0, MIN_SIZE.1))
        .with_inner_size(LogicalSize::new(start_size.0, start_size.1));
    #[cfg(windows)]
    {
        builder = builder.with_no_redirection_bitmap(true).with_undecorated_shadow(false);
    }
    if let Some(b) = saved {
        builder = builder.with_position(PhysicalPosition::new(b.x, b.y));
    }
    let window = builder.build(&event_loop).expect("failed to create window");
    if saved.is_some() {
        ensure_on_screen(&window);
    }
    window.set_always_on_top(true);
    #[cfg(windows)]
    apply_icon(&window);

    #[cfg(windows)]
    let composition = create_composition_host(window.hwnd()).expect("failed to create DirectComposition host");

    let root = find_root();
    let open_root_opt = root
        .as_ref()
        .map(|path| path.canonicalize().unwrap_or_else(|_| path.clone()));
    let webview = match start_server(root.clone()) {
        Ok(port) => {
                let origin = format!("http://127.0.0.1:{port}");
                let url = format!("{origin}/cards/index.html");
                let root_label = root
                    .as_ref()
                    .map(|path| path.display().to_string())
                    .unwrap_or_else(|| "embedded".to_string());
                note(&format!("root={root_label} port={port}"));
                let origin_for_nav = origin.clone();
                let ipc = proxy.clone();
                let open_root_ipc = open_root_opt.clone();
                let origin_for_open = origin.clone();
                // 导出备份的文件名由页面通过 IPC 传过来（blob: 下载拿不到 download 属性里的名字）
                let pending_name = std::sync::Arc::new(std::sync::Mutex::new(None::<String>));
                let name_slot = pending_name.clone();
                let name_slot_ipc = pending_name.clone();
                let web = WebViewBuilder::new()
                    .with_url(&url)
                    .with_transparent(true)
                    .with_background_color((0, 0, 0, 0))
                    .with_devtools(false)
                    .with_download_started_handler(move |url, path| {
                        // 下载统一落到「下载」文件夹，文件名优先用页面给的
                        let wanted = name_slot.lock().ok().and_then(|mut slot| slot.take());
                        let name = wanted.unwrap_or_else(|| {
                            let tail = url
                                .rsplit('/')
                                .next()
                                .filter(|s| !s.is_empty())
                                .unwrap_or("vocab-backup.json")
                                .to_string();
                            if tail.contains('.') {
                                tail
                            } else {
                                format!("vocab-backup-{tail}.json")
                            }
                        });
                        let dir = std::env::var_os("USERPROFILE")
                            .map(|base| PathBuf::from(base).join("Downloads"));
                        if let Some(dir) = dir {
                            let _ = std::fs::create_dir_all(&dir);
                            let safe = sanitize_filename(&name);
                            if safe.is_empty() {
                                note(&format!("download denied: {name}"));
                                return false;
                            }
                            let target = dir.join(&safe);
                            if !target.starts_with(&dir) {
                                note(&format!("download denied: {name}"));
                                return false;
                            }
                            *path = target;
                            note(&format!("download -> {}", path.display()));
                            true
                        } else {
                            false
                        }
                    })
                    .with_ipc_handler(move |request| {
                        let body = request.body().trim().to_string();
                        let command = match body.as_str() {
                            "drag" | "window:drag" => Some(Cmd::Drag),
                            "close" | "window:close" => Some(Cmd::Close),
                            "minimize" | "window:minimize" => Some(Cmd::Minimize),
                            "pin:on" | "window:pin-on" => Some(Cmd::Pin(true)),
                            "pin:off" | "window:pin-off" => Some(Cmd::Pin(false)),
                            "pin:query" | "window:pin-query" => Some(Cmd::QueryPin),
                            "window:maximize-toggle" => Some(Cmd::MaximizeToggle),
                            other => {
                                if let Some(name) = other.strip_prefix("save-as:") {
                                    if let Ok(mut slot) = name_slot_ipc.lock() {
                                        *slot = Some(name.trim().to_string());
                                    }
                                } else if let Some(relative) = other.strip_prefix("open:") {
                                    // 打开本地资料（PDF / SVG）：先校验是仓库内的真实文件，
                                    // 再用本地 http 地址交给系统浏览器打开 —— 避免中文路径在
                                    // cmd / explorer 里的代码页问题。
                                    let decoded = percent_decode(relative);
                                    // 内联模式下没有磁盘资料可开；单文件 exe 里只放行内置资源
                                    match open_root_ipc.as_ref() {
                                        Some(open_root) => {
                                            let candidate = open_root.join(decoded.trim_start_matches('/'));
                                            match candidate.canonicalize() {
                                                Ok(path) if path.starts_with(open_root) && path.is_file() => {
                                                    let target = format!("{}/{}", origin_for_open, relative.trim_start_matches('/'));
                                                    note(&format!("open -> {target}"));
                                                    open_external(&target);
                                                }
                                                _ => note(&format!("open denied: {decoded}")),
                                            }
                                        }
                                        None => note(&format!("open denied (embedded): {decoded}")),
                                    }
                                } else if let Some(msg) = other.strip_prefix("log:") {
                                    let clean: String =
                                        msg.chars().filter(|c| !c.is_control()).take(200).collect();
                                    note(&clean);
                                }
                                None
                            }
                        };
                        if let Some(command) = command {
                            let _ = ipc.send_event(command);
                        }
                    })
                    .with_navigation_handler(move |target| {
                        if nav_allowed(&target, &origin_for_nav) {
                            true
                        } else {
                            if target.starts_with("http://") || target.starts_with("https://") {
                                open_external(&target);
                            }
                            false
                        }
                    })
                    .with_new_window_req_handler(move |target, _features| {
                        if target.starts_with("http://") || target.starts_with("https://") {
                            open_external(&target);
                        }
                        NewWindowResponse::Deny
                    });
                let web = match debug_browser_args.clone() {
                    Some(args) => web.with_additional_browser_args(args),
                    None => web,
                };
                #[cfg(windows)]
                let web = web.with_composition_visual_target(composition.visual.cast()?);
                web.build(&window)?
            }
            Err(error) => {
                note(&format!("server error: {error}"));
                let web = WebViewBuilder::new()
                    .with_html("<body style=\"margin:0;background:transparent;color:#f4ead6;font:14px sans-serif\">本地服务起不来，请重开。</body>")
                    .with_transparent(true)
                    .with_background_color((0, 0, 0, 0));
                #[cfg(windows)]
                let web = web.with_composition_visual_target(composition.visual.cast()?);
                web.build(&window)?
            }
    };

    #[cfg(windows)]
    unsafe {
        composition.device.Commit()?;
        composition.device.WaitForCommitCompletion()?;
    }

    let size = window.inner_size();
    sync_bounds(&webview, size.width, size.height);

    // 置顶的窗口一旦被别的窗口盖住，需要自己再抬一次；只在置顶时轮询，空闲时几乎没有开销。
    thread::spawn(move || loop {
        thread::sleep(Duration::from_millis(900));
        if pin_proxy.send_event(Cmd::EnsurePin).is_err() {
            break;
        }
    });

    // 全局热键：Ctrl+Alt+字母，窗口失焦也管用
    #[cfg(windows)]
    spawn_hotkeys(proxy.clone());

    let _ = animation_proxy;
    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;
        match event {
            Event::UserEvent(Cmd::Drag) => {
                #[cfg(windows)]
                unsafe {
                    const WM_NCLBUTTONDOWN: u32 = 0x00A1;
                    const HTCAPTION: usize = 2;
                    ReleaseCapture();
                    SendMessageW(window.hwnd(), WM_NCLBUTTONDOWN, HTCAPTION, 0);
                }
                // SendMessage 在拖动结束才返回，正好把新位置记下来
                save_bounds(&window);
            }
            Event::UserEvent(Cmd::Close) => {
                save_bounds(&window);
                *control_flow = ControlFlow::Exit;
            }
            Event::UserEvent(Cmd::Minimize) => window.set_minimized(true),
            Event::UserEvent(Cmd::Pin(enabled)) => {
                pinned.set(enabled);
                PINNED.store(enabled, Ordering::Relaxed);
                window.set_always_on_top(enabled);
                let _ = webview.evaluate_script(&format!("window.__pin && window.__pin({});", if enabled { "true" } else { "false" }));
            }
            Event::UserEvent(Cmd::QueryPin) => {
                let _ = webview.evaluate_script(&format!("window.__pin && window.__pin({});", if pinned.get() { "true" } else { "false" }));
            }
            Event::UserEvent(Cmd::EnsurePin) => {
                if pinned.get() {
                    window.set_always_on_top(true);
                }
            }
            Event::UserEvent(Cmd::MaximizeToggle) => {
                let maximized = window.is_maximized();
                if maximized {
                    window.set_maximized(false);
                    if let Some((w, h)) = normal_size.get() {
                        note(&format!("restore to {}x{}", w, h));
                        window.set_inner_size(LogicalSize::new(w, h));
                    }
                } else {
                    let size = window.inner_size();
                    let logical = size.to_logical::<f64>(window.scale_factor());
                    note(&format!("maximize from {}x{} (scale {})", logical.width, logical.height, window.scale_factor()));
                    normal_size.set(Some((
                        logical.width.round().max(MIN_SIZE.0),
                        logical.height.round().max(MIN_SIZE.1),
                    )));
                    window.set_maximized(true);
                }
                let now = window.is_maximized();
                last_max.set(now);
                let _ = webview.evaluate_script(&format!(
                    "window.__maximized && window.__maximized({});",
                    if now { "true" } else { "false" }
                ));
            }
            Event::UserEvent(Cmd::Hotkey(action)) => match action {
                "pin" => {
                    let next = !pinned.get();
                    pinned.set(next);
                    PINNED.store(next, Ordering::Relaxed);
                    window.set_always_on_top(next);
                    let _ = webview.evaluate_script(&format!("window.__pinned && window.__pinned({});", if next { "true" } else { "false" }));
                }
                other => {
                    let _ = webview.evaluate_script(&format!("window.__hot && window.__hot('{other}');"));
                }
            },
            Event::UserEvent(Cmd::ToggleVisible) => {
                // 没有全局热键时不许隐藏，否则用户没法把窗口叫回来
                if HOTKEYS_READY.load(Ordering::Relaxed) {
                    hidden.set(!hidden.get());
                    window.set_visible(!hidden.get());
                }
            }
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => {
                save_bounds(&window);
                *control_flow = ControlFlow::Exit;
            }
            Event::WindowEvent { event: WindowEvent::Resized(size), .. } => {
                sync_bounds(&webview, size.width, size.height);
                let mx = window.is_maximized();
                if mx != last_max.get() {
                    last_max.set(mx);
                    let _ = webview.evaluate_script(&format!(
                        "window.__maximized && window.__maximized({});",
                        if mx { "true" } else { "false" }
                    ));
                }
                // 自由缩放：任意尺寸都有效，变化超过 8px 就记到磁盘
                let (lw, lh) = last_saved.get();
                let moved = lw.abs_diff(size.width) >= 8 || lh.abs_diff(size.height) >= 8;
                if lw == 0 || moved {
                    last_saved.set((size.width, size.height));
                    save_bounds(&window);
                }
            }
            Event::WindowEvent { event: WindowEvent::ScaleFactorChanged { .. }, .. } => {
                let size = window.inner_size();
                sync_bounds(&webview, size.width, size.height);
            }
            _ => {}
        }
    });
}