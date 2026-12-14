import { createRoot } from "react-dom/client";
import { waitForEvenAppBridge } from "@evenrealities/even_hub_sdk";
import { App } from "./App";
import { createController } from "./application/controller";
import { initialLanguage } from "./domain/model";
import { attachGlasses, evenDriver } from "./infrastructure/glasses";
import { preventAppZoom } from "./infrastructure/lifecycle";
import { previewDriver, type Driver } from "./infrastructure/storage";
import { copy } from "./i18n";
import "./styles.css";

const restoreZoom = preventAppZoom();
const root = createRoot(document.getElementById("root")!);
const t = copy[initialLanguage()];
const preview = import.meta.env.DEV && new URLSearchParams(location.search).get("preview") === "1";
let driver: Driver | undefined;
root.render(
  <main className="p-6" role="status">
    {t.loading}
  </main>,
);

async function boot() {
  let bridge: Awaited<ReturnType<typeof waitForEvenAppBridge>> | undefined;
  if (preview) driver = previewDriver();
  else {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      bridge = await Promise.race([
        waitForEvenAppBridge(),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error("Bridge timeout")), 12000);
        }),
      ]);
    } finally {
      clearTimeout(timeout);
    }
    driver = evenDriver(bridge);
  }
  const controller = await createController(driver);
  let detach: (() => void) | undefined;
  let deviceError = "";
  const render = () =>
    root.render(<App controller={controller} preview={preview} deviceError={deviceError} />);
  const report = (message: string) => {
    deviceError = message;
    render();
  };
  render();
  if (bridge) {
    try {
      detach = await attachGlasses(bridge, controller, report);
    } catch {
      report("G2 display is unavailable. Reopen FlowStep to retry.");
    }
  }
  if (import.meta.hot)
    import.meta.hot.dispose(() => {
      restoreZoom();
      detach?.();
      void controller.dispose();
      root.unmount();
    });
}
void boot().catch(() => {
  root.render(
    <main className="space-y-4 p-6">
      <h1 className="text-xl font-bold">FlowStep</h1>
      <p role="alert">{t.failed}</p>
      <button className="rounded-lg bg-primary p-3 text-white" onClick={() => location.reload()}>
        {t.retry}
      </button>
      {driver && (
        <button
          className="ml-2 rounded-lg bg-destructive p-3 text-white"
          onClick={() => {
            if (confirm(t.resetConfirm))
              void driver
                ?.write("")
                .then(() => location.reload())
                .catch(() => alert(t.failed));
          }}
        >
          {t.reset}
        </button>
      )}
    </main>,
  );
});
