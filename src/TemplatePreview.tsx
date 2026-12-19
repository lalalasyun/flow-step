import { Button } from "./components/ui/button";
import { Card } from "./components/ui/card";
import type { Language, Routine } from "./domain/model";
import { routineSummary, type copy } from "./i18n";

export function TemplatePreview({
  template,
  language,
  t,
  pending,
  onApply,
  onCancel,
}: {
  template: Routine;
  language: Language;
  t: (typeof copy)[keyof typeof copy];
  pending: boolean;
  onApply: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl space-y-3 px-3 py-3 sm:space-y-5 sm:px-4 sm:py-6">
      <Button variant="ghost" className="-ml-2" disabled={pending} onClick={onCancel}>
        <span aria-hidden="true">←</span> {t.back}
      </Button>
      <Card aria-label={t.templatePreview}>
        <p className="mb-1 text-xs font-semibold tracking-[.23em] text-primary">
          {t.templatePreview}
        </p>
        <h1 className="mb-1 text-2xl font-bold tracking-tight">{template.name}</h1>
        <p className="mb-4 text-sm text-muted-foreground">
          {routineSummary(template.steps, language)}
        </p>
        <ol className="space-y-2">
          {template.steps.map((step, index) => (
            <li key={step.id} className="flex items-start gap-3 rounded-xl bg-muted p-3">
              <span
                aria-hidden="true"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold"
              >
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words font-medium">{step.title}</p>
                <p className="text-sm text-muted-foreground">
                  {step.seconds === null
                    ? t.untimed
                    : t.duration(Math.floor(step.seconds / 60), step.seconds % 60)}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button disabled={pending} onClick={onApply}>
            {t.useTemplate}
          </Button>
          <Button variant="ghost" disabled={pending} onClick={onCancel}>
            {t.cancel}
          </Button>
        </div>
      </Card>
    </div>
  );
}
