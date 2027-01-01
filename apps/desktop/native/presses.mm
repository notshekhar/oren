// Says when the mouse is pressed in another app, or on the desktop or the Dock:
// where every drag into oren begins. JS side: src/window/pressesElsewhere.ts.
//
//   start(onPress: () => void): void
//
// macOS lets any app watch the mouse this way, without asking the person.

#import <AppKit/AppKit.h>
#include <node_api.h>

static napi_threadsafe_function pressCallback = nullptr;

static void CallPress(napi_env env, napi_value callback, void*, void*) {
  if (!env || !callback) return;
  napi_value undefined;
  napi_get_undefined(env, &undefined);
  napi_call_function(env, undefined, callback, 0, nullptr, nullptr);
}

static napi_value Start(napi_env env, napi_callback_info info) {
  if (pressCallback) return nullptr;
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  napi_value name;
  napi_create_string_utf8(env, "oren-press-elsewhere", NAPI_AUTO_LENGTH, &name);
  napi_create_threadsafe_function(env, argv[0], nullptr, name, 0, 1, nullptr, nullptr, nullptr, CallPress,
                                  &pressCallback);
  // Listening must not keep oren running after its windows are gone.
  napi_unref_threadsafe_function(env, pressCallback);
  [NSEvent addGlobalMonitorForEventsMatchingMask:NSEventMaskLeftMouseDown
                                         handler:^(NSEvent*) {
                                           napi_call_threadsafe_function(pressCallback, nullptr, napi_tsfn_nonblocking);
                                         }];
  return nullptr;
}

NAPI_MODULE_INIT() {
  napi_value start;
  napi_create_function(env, "start", NAPI_AUTO_LENGTH, Start, nullptr, &start);
  napi_set_named_property(env, exports, "start", start);
  return exports;
}
