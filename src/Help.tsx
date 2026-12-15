import { useRef } from "react";
import license from "../LICENSE?raw";
import { Button } from "./components/ui/button";
import type { Language } from "./domain/model";
import { copy } from "./i18n";
import { Privacy } from "./Privacy";
import notices from "./third-party-notices.txt?raw";

function Support({ language }: { language: Language }) {
  return (
    <a
      className="inline-flex min-h-11 items-center text-sm underline"
      href="https://github.com/lalalasyun/flow-step/issues/new?template=support.yml"
      target="_blank"
      rel="noopener noreferrer"
    >
      {copy[language].support}
    </a>
  );
}

function DocumentButton({ language, kind }: { language: Language; kind: "privacy" | "notices" }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const t = copy[language];
  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          dialog.current?.showModal();
          dialog.current?.querySelector("section")?.scrollTo(0, 0);
        }}
      >
        {t[kind]}
      </Button>
      <dialog
        ref={dialog}
        aria-label={t[kind]}
        className="m-auto w-[94vw] max-w-xl rounded-xl bg-card text-foreground backdrop:bg-black/50"
      >
        <div className="flex max-h-[85dvh] flex-col">
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border p-3">
            <h2 className="font-semibold">{t[kind]}</h2>
            <Button onClick={() => dialog.current?.close()}>{t.back}</Button>
          </header>
          <section
            tabIndex={0}
            className="overflow-y-auto overscroll-contain p-4 [overflow-wrap:anywhere]"
          >
            {kind === "privacy" ? (
              <>
                <Privacy />
                <Support language={language} />
              </>
            ) : (
              <>
                <h3 className="mb-2 font-semibold">FlowStep</h3>
                <pre className="whitespace-pre-wrap text-sm">{license}</pre>
                <h3 className="mb-2 mt-6 font-semibold">{t.thirdParty}</h3>
                <pre className="whitespace-pre-wrap text-sm">{notices}</pre>
              </>
            )}
          </section>
        </div>
      </dialog>
    </>
  );
}

export function Help({ language }: { language: Language }) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <DocumentButton language={language} kind="privacy" />
      <DocumentButton language={language} kind="notices" />
      <Support language={language} />
    </div>
  );
}
