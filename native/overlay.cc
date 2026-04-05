/**
 * StealthAI Native Overlay Addon
 * 
 * Calls SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE) to make the
 * Electron window invisible to ALL screen capture tools: Zoom, Teams, Meet,
 * OBS, Snipping Tool, browser getDisplayMedia, and DXGI desktop duplication.
 * 
 * This is the core technical foundation of the entire product.
 * 
 * Requirements: Windows 10 build 2004 (20H1, build 19041) or later.
 */

#include <napi.h>
#include <string>

#ifdef _WIN32
#include <windows.h>

// WDA_EXCLUDEFROMCAPTURE: Excludes the window from all screen capture operations.
// Available on Windows 10 version 2004 (build 19041) and later.
// This is NOT the same as WDA_MONITOR (0x01) which only blocks PrintScreen.
#ifndef WDA_EXCLUDEFROMCAPTURE
#define WDA_EXCLUDEFROMCAPTURE 0x00000011
#endif

#ifndef WDA_NONE
#define WDA_NONE 0x00000000
#endif

/**
 * ExcludeFromCapture(hwndBuffer: Buffer) -> boolean
 * 
 * Takes the native window handle buffer from Electron's getNativeWindowHandle()
 * and sets WDA_EXCLUDEFROMCAPTURE on it. Returns true on success.
 */
Napi::Value ExcludeFromCapture(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsBuffer()) {
        Napi::TypeError::New(env, "Expected a Buffer argument (window handle)")
            .ThrowAsJavaScriptException();
        return Napi::Boolean::New(env, false);
    }

    auto buf = info[0].As<Napi::Buffer<char>>();
    if (buf.Length() < sizeof(HWND)) {
        Napi::Error::New(env, "Buffer too small to contain HWND")
            .ThrowAsJavaScriptException();
        return Napi::Boolean::New(env, false);
    }

    HWND hwnd = *reinterpret_cast<HWND*>(buf.Data());

    if (!IsWindow(hwnd)) {
        Napi::Error::New(env, "Invalid window handle")
            .ThrowAsJavaScriptException();
        return Napi::Boolean::New(env, false);
    }

    BOOL result = SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE);

    if (!result) {
        DWORD error = GetLastError();
        std::string msg = "SetWindowDisplayAffinity failed with error code: " + std::to_string(error);
        Napi::Error::New(env, msg).ThrowAsJavaScriptException();
        return Napi::Boolean::New(env, false);
    }

    return Napi::Boolean::New(env, true);
}

/**
 * RemoveExclusion(hwndBuffer: Buffer) -> boolean
 * 
 * Removes the capture exclusion, making the window visible to screen capture again.
 * Useful for debugging or if the user wants to temporarily disable stealth mode.
 */
Napi::Value RemoveExclusion(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsBuffer()) {
        Napi::TypeError::New(env, "Expected a Buffer argument (window handle)")
            .ThrowAsJavaScriptException();
        return Napi::Boolean::New(env, false);
    }

    auto buf = info[0].As<Napi::Buffer<char>>();
    HWND hwnd = *reinterpret_cast<HWND*>(buf.Data());

    if (!IsWindow(hwnd)) {
        Napi::Error::New(env, "Invalid window handle")
            .ThrowAsJavaScriptException();
        return Napi::Boolean::New(env, false);
    }

    BOOL result = SetWindowDisplayAffinity(hwnd, WDA_NONE);
    return Napi::Boolean::New(env, result == TRUE);
}

/**
 * CheckSupport() -> boolean
 * 
 * Returns true if the current Windows build supports WDA_EXCLUDEFROMCAPTURE.
 * Requires Windows 10 build 19041 or later.
 */
Napi::Value CheckSupport(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    // Check Windows version via RtlGetVersion (kernel32)
    typedef LONG(WINAPI* RtlGetVersionFunc)(PRTL_OSVERSIONINFOW);
    HMODULE ntdll = GetModuleHandleW(L"ntdll.dll");
    if (!ntdll) {
        return Napi::Boolean::New(env, false);
    }

    auto rtlGetVersion = reinterpret_cast<RtlGetVersionFunc>(
        GetProcAddress(ntdll, "RtlGetVersion"));
    if (!rtlGetVersion) {
        return Napi::Boolean::New(env, false);
    }

    RTL_OSVERSIONINFOW osvi = {};
    osvi.dwOSVersionInfoSize = sizeof(osvi);
    rtlGetVersion(&osvi);

    // Windows 10 = major 10, build >= 19041 (20H1)
    bool supported = (osvi.dwMajorVersion > 10) ||
                     (osvi.dwMajorVersion == 10 && osvi.dwBuildNumber >= 19041);

    return Napi::Boolean::New(env, supported);
}

Napi::Object Init(Napi::Env env, Napi::Object exports) {
    exports.Set("excludeFromCapture",
        Napi::Function::New(env, ExcludeFromCapture));
    exports.Set("removeExclusion",
        Napi::Function::New(env, RemoveExclusion));
    exports.Set("checkSupport",
        Napi::Function::New(env, CheckSupport));
    return exports;
}

NODE_API_MODULE(overlay, Init)

#else
// Non-Windows stub — macOS and Linux would use different APIs
Napi::Object Init(Napi::Env env, Napi::Object exports) {
    exports.Set("excludeFromCapture",
        Napi::Function::New(env, [](const Napi::CallbackInfo& info) {
            return Napi::Boolean::New(info.Env(), false);
        }));
    exports.Set("removeExclusion",
        Napi::Function::New(env, [](const Napi::CallbackInfo& info) {
            return Napi::Boolean::New(info.Env(), false);
        }));
    exports.Set("checkSupport",
        Napi::Function::New(env, [](const Napi::CallbackInfo& info) {
            return Napi::Boolean::New(info.Env(), false);
        }));
    return exports;
}

NODE_API_MODULE(overlay, Init)
#endif
