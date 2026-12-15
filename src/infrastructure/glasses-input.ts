import { OsEventTypeList } from "@evenrealities/even_hub_sdk";

type SystemInput = {
  eventType?: OsEventTypeList | null;
  eventSource?: unknown;
  imuData?: unknown;
};

type InputEvent = {
  sysEvent?: SystemInput | null;
  textEvent?: { eventType?: OsEventTypeList | null } | null;
  listEvent?: unknown;
  menuItemClickEvent?: unknown;
  audioEvent?: unknown;
};

export type GlassesInput = "tap" | "up" | "down" | "exit" | "closed" | "refresh";

// Text capture routes clicks (including R1) through sysEvent, not textEvent.
// Host/protobuf serialization may omit CLICK_EVENT because its value is zero.
// Only an existing sysEvent can default to a click in this layout.
export function glassesInput(event: InputEvent): GlassesInput | undefined {
  if (event.menuItemClickEvent || event.audioEvent || event.listEvent) return;
  if (event.sysEvent) {
    if (event.sysEvent.imuData) return;
    switch (event.sysEvent.eventType ?? OsEventTypeList.CLICK_EVENT) {
      case OsEventTypeList.CLICK_EVENT:
        return "tap";
      case OsEventTypeList.DOUBLE_CLICK_EVENT:
        return "exit";
      case OsEventTypeList.SYSTEM_EXIT_EVENT:
      case OsEventTypeList.ABNORMAL_EXIT_EVENT:
        return "closed";
      case OsEventTypeList.FOREGROUND_ENTER_EVENT:
      case OsEventTypeList.FOREGROUND_EXIT_EVENT:
        // Both may also describe the system contextual-menu overlay.
        return "refresh";
    }
    return;
  }
  switch (event.textEvent?.eventType) {
    case OsEventTypeList.SCROLL_TOP_EVENT:
      return "up";
    case OsEventTypeList.SCROLL_BOTTOM_EVENT:
      return "down";
  }
}
