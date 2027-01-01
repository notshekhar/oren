// A Mac's own notch, and the pointer over what oren draws around it.
// JS side: src/notch/native.ts.
//
//   notches(): { displayId: number, width: number, height: number }[]
//   watchPointer(windowHandle: Buffer, onPointer: (what: "move" | "leave" | "press", x: number, y: number) => void): void
//   setDrawn(windowHandle: Buffer, width: number, height: number): void
//
// The window is larger than what is drawn in it, which hangs from the middle
// of its top edge. Outside of that the window lets the pointer through to
// whatever is beneath, and a window that does so hears nothing itself: the
// moves come from monitors, which hear them in every app, oren's own windows
// too. "press" is the mouse pressed anywhere but on what is drawn.

#import <AppKit/AppKit.h>
#import <objc/runtime.h>
#include <node_api.h>

struct Pointer {
  const char* what;
  double x;
  double y;
};

static void CallPointer(napi_env env, napi_value callback, void*, void* data) {
  Pointer* pointer = static_cast<Pointer*>(data);
  if (env && callback) {
    napi_value undefined, args[3];
    napi_get_undefined(env, &undefined);
    napi_create_string_utf8(env, pointer->what, NAPI_AUTO_LENGTH, &args[0]);
    napi_create_double(env, pointer->x, &args[1]);
    napi_create_double(env, pointer->y, &args[2]);
    napi_call_function(env, undefined, callback, 3, args, nullptr);
  }
  delete pointer;
}

@interface OrenPointerWatch : NSObject
@property(nonatomic, weak) NSView* view;
@property(nonatomic) napi_threadsafe_function callback;
@property(nonatomic) NSSize drawn;
@property(nonatomic) BOOL isInside;
@property(nonatomic, strong) NSArray* monitors;
@end

@implementation OrenPointerWatch
- (void)tell:(const char*)what x:(double)x y:(double)y {
  napi_call_threadsafe_function(self.callback, new Pointer{what, x, y}, napi_tsfn_nonblocking);
}
- (void)look {
  NSWindow* window = self.view.window;
  if (!window) return;
  const NSRect frame = window.frame;
  const NSPoint at = NSEvent.mouseLocation;
  const double x = at.x - NSMinX(frame);
  // A pointer pushed against the top of the screen is on its very edge.
  const double y = MAX(NSMaxY(frame) - at.y, 0);
  const BOOL isInside = window.isVisible && y < self.drawn.height && at.y <= NSMaxY(frame) + 1 &&
                        fabs(x - NSWidth(frame) / 2) < self.drawn.width / 2;
  if (isInside != self.isInside || window.ignoresMouseEvents == isInside) window.ignoresMouseEvents = !isInside;
  if (isInside) [self tell:"move" x:x y:y];
  else if (self.isInside) [self tell:"leave" x:0 y:0];
  self.isInside = isInside;
}
- (void)hear:(NSEvent*)event {
  [self look];
  const BOOL isPress = event.type == NSEventTypeLeftMouseDown || event.type == NSEventTypeRightMouseDown;
  if (isPress && !self.isInside) [self tell:"press" x:0 y:0];
}
- (void)listen {
  const NSEventMask all = NSEventMaskMouseMoved | NSEventMaskLeftMouseDragged | NSEventMaskLeftMouseDown | NSEventMaskRightMouseDown;
  __weak OrenPointerWatch* weakSelf = self;
  self.monitors = @[
    [NSEvent addGlobalMonitorForEventsMatchingMask:all handler:^(NSEvent* event) { [weakSelf hear:event]; }],
    [NSEvent addLocalMonitorForEventsMatchingMask:all handler:^NSEvent*(NSEvent* event) {
      [weakSelf hear:event];
      return event;
    }],
  ];
}
- (void)mouseMoved:(NSEvent*)event {
  [self look];
}
- (void)mouseEntered:(NSEvent*)event {
  [self look];
}
- (void)mouseExited:(NSEvent*)event {
  [self look];
}
- (void)dealloc {
  for (id monitor in self.monitors) [NSEvent removeMonitor:monitor];
  napi_release_threadsafe_function(self.callback, napi_tsfn_release);
}
@end

static char kWatchKey;

static NSView* ViewFrom(napi_env env, napi_value buffer) {
  void* handle = nullptr;
  size_t length = 0;
  if (napi_get_buffer_info(env, buffer, &handle, &length) != napi_ok || length != sizeof(void*)) return nil;
  return (__bridge NSView*)*static_cast<void**>(handle);
}

static void SetNumber(napi_env env, napi_value object, const char* name, double number) {
  napi_value value;
  napi_create_double(env, number, &value);
  napi_set_named_property(env, object, name, value);
}

static napi_value Notches(napi_env env, napi_callback_info) {
  napi_value list;
  napi_create_array(env, &list);
  uint32_t count = 0;
  for (NSScreen* screen in NSScreen.screens) {
    const CGFloat height = screen.safeAreaInsets.top;
    if (height <= 0) continue;
    napi_value notch;
    napi_create_object(env, &notch);
    SetNumber(env, notch, "displayId", [screen.deviceDescription[@"NSScreenNumber"] unsignedIntValue]);
    SetNumber(env, notch, "width", NSMinX(screen.auxiliaryTopRightArea) - NSMaxX(screen.auxiliaryTopLeftArea));
    SetNumber(env, notch, "height", height);
    napi_set_element(env, list, count++, notch);
  }
  return list;
}

static napi_value WatchPointer(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  NSView* view = ViewFrom(env, argv[0]);
  if (!view) return nullptr;

  OrenPointerWatch* watch = [OrenPointerWatch new];
  napi_value name;
  napi_create_string_utf8(env, "oren-notch-pointer", NAPI_AUTO_LENGTH, &name);
  napi_threadsafe_function callback;
  if (napi_create_threadsafe_function(env, argv[1], nullptr, name, 0, 1, nullptr, nullptr, nullptr, CallPointer, &callback) != napi_ok) return nullptr;
  // Listening must not keep oren running.
  napi_unref_threadsafe_function(env, callback);
  watch.callback = callback;
  watch.view = view;
  const NSTrackingAreaOptions options =
      NSTrackingMouseEnteredAndExited | NSTrackingMouseMoved | NSTrackingActiveAlways | NSTrackingInVisibleRect;
  [view addTrackingArea:[[NSTrackingArea alloc] initWithRect:NSZeroRect options:options owner:watch userInfo:nil]];
  // A tracking area does not keep its owner; the view does, for as long as it lives.
  objc_setAssociatedObject(view, &kWatchKey, watch, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  [watch listen];
  [watch look];
  return nullptr;
}

static napi_value SetDrawn(napi_env env, napi_callback_info info) {
  size_t argc = 3;
  napi_value argv[3];
  double width = 0, height = 0;
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  NSView* view = ViewFrom(env, argv[0]);
  napi_get_value_double(env, argv[1], &width);
  napi_get_value_double(env, argv[2], &height);
  OrenPointerWatch* watch = view ? objc_getAssociatedObject(view, &kWatchKey) : nil;
  watch.drawn = NSMakeSize(width, height);
  // It may have grown under a pointer that rests.
  [watch look];
  return nullptr;
}

NAPI_MODULE_INIT() {
  napi_value notches, watchPointer, setDrawn;
  napi_create_function(env, "notches", NAPI_AUTO_LENGTH, Notches, nullptr, &notches);
  napi_create_function(env, "watchPointer", NAPI_AUTO_LENGTH, WatchPointer, nullptr, &watchPointer);
  napi_create_function(env, "setDrawn", NAPI_AUTO_LENGTH, SetDrawn, nullptr, &setDrawn);
  napi_set_named_property(env, exports, "notches", notches);
  napi_set_named_property(env, exports, "watchPointer", watchPointer);
  napi_set_named_property(env, exports, "setDrawn", setDrawn);
  return exports;
}
