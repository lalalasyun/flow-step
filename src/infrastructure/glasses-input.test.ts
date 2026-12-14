import { OsEventTypeList } from "@evenrealities/even_hub_sdk";
import { describe, expect, it } from "vite-plus/test";
import { glassesInput } from "./glasses-input";

describe("Even text capture event routing", () => {
  it("recognizes explicit and omitted zero-valued system clicks", () => {
    expect(glassesInput({ sysEvent: { eventType: OsEventTypeList.CLICK_EVENT } })).toBe("tap");
    expect(glassesInput({ sysEvent: {} })).toBe("tap");
    const ringClick = { sysEvent: { eventSource: 2 } };
    expect(glassesInput(ringClick)).toBe("tap");
  });

  it("does not mistake unrelated events for a click", () => {
    expect(glassesInput({})).toBeUndefined();
    expect(glassesInput({ textEvent: {} })).toBeUndefined();
    expect(glassesInput({ audioEvent: {} })).toBeUndefined();
    expect(glassesInput({ menuItemClickEvent: {} })).toBeUndefined();
    expect(glassesInput({ listEvent: {} })).toBeUndefined();
    expect(glassesInput({ sysEvent: { imuData: {} } })).toBeUndefined();
    expect(
      glassesInput({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } }),
    ).toBeUndefined();
  });

  it("keeps scrolling, native exit and both foreground events distinct", () => {
    expect(glassesInput({ textEvent: { eventType: OsEventTypeList.SCROLL_TOP_EVENT } })).toBe("up");
    expect(glassesInput({ textEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } })).toBe(
      "down",
    );
    expect(glassesInput({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } })).toBe(
      "exit",
    );
    expect(glassesInput({ sysEvent: { eventType: OsEventTypeList.FOREGROUND_ENTER_EVENT } })).toBe(
      "refresh",
    );
    expect(glassesInput({ sysEvent: { eventType: OsEventTypeList.FOREGROUND_EXIT_EVENT } })).toBe(
      "refresh",
    );
  });
});
