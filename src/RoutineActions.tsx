import { useRef } from "react";
import { Button } from "./components/ui/button";
import { newId, type Routine } from "./domain/model";
import type { copy } from "./i18n";

export function RoutineActions({
  routine,
  t,
  pending,
  atLimit,
  active,
  onDraft,
  onDelete,
}: {
  routine: Routine;
  t: (typeof copy)[keyof typeof copy];
  pending: boolean;
  atLimit: boolean;
  active: boolean;
  onDraft: (draft: Routine) => void;
  onDelete: () => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const label = `${t.actions} · ${routine.name}`;
  const close = () => dialog.current?.close();
  return (
    <>
      <Button
        variant="ghost"
        className="min-w-11 px-2 text-xl"
        aria-label={label}
        aria-haspopup="dialog"
        disabled={pending}
        onClick={() => dialog.current?.showModal()}
      >
        •••
      </Button>
      <dialog
        ref={dialog}
        aria-label={label}
        className="m-auto w-72 max-w-[90vw] rounded-xl bg-card p-4 text-foreground shadow-xl backdrop:bg-black/40"
      >
        <p className="mb-2 break-words font-semibold">{routine.name}</p>
        <div className="grid gap-1">
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => {
              close();
              onDraft(structuredClone(routine));
            }}
          >
            {t.edit}
          </Button>
          <Button
            variant="outline"
            disabled={pending || atLimit}
            onClick={() => {
              close();
              const name = routine.name + t.copySuffix;
              onDraft({
                id: newId(),
                name: name.length <= 60 ? name : routine.name,
                group: routine.group,
                steps: routine.steps.map((step) => ({ ...step, id: newId() })),
              });
            }}
          >
            {t.duplicate}
          </Button>
          {atLimit && <p className="text-sm">{t.routineLimit}</p>}
          <hr className="my-2 border-border" />
          <Button
            variant="destructive"
            disabled={pending || active}
            onClick={() => {
              if (confirm(t.deleteConfirm)) {
                close();
                void onDelete();
              }
            }}
          >
            {t.remove}
          </Button>
          <Button variant="ghost" onClick={close}>
            {t.cancel}
          </Button>
        </div>
      </dialog>
    </>
  );
}
