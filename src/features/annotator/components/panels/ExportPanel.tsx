import Button from "@/shared/ui/Button";
import Field from "@/shared/ui/Field";

import type { Project } from "../../domain/types";

import FloatingPanel from "@/shared/ui/FloatingPanel";
export function ExportPanel({
  project,
  includeTable,
  onTable,
  onTitle,
  onPng,
  onCsv,
  onClose,
  busy,
  exporting,
}: {
  project: Project;
  includeTable: boolean;
  onTable: (value: boolean) => void;
  onTitle: (title: string) => void;
  onPng: () => void;
  onCsv: () => void;
  onClose: (fromKeyboard: boolean) => void;
  busy: boolean;
  exporting: boolean;
}) {
  const hasTestPoints = project.items.some((item) => item.type === "point");
  return (
    <FloatingPanel
      id="export-panel"
      className="export-panel chrome"
      title="Export"
      closeLabel="export"
      onClose={onClose}
    >
      <div className="section">
        {project.image ? (
          <>
            <Field label="Map / survey title">
              <input
                id="survey-title"
                maxLength={160}
                value={project.title}
                placeholder="Hall 1D · signal test"
                onChange={(event) => onTitle(event.target.value)}
              />
            </Field>
            <label className="checkbox">
              <input
                id="include-table"
                type="checkbox"
                checked={hasTestPoints && includeTable}
                disabled={!hasTestPoints}
                aria-describedby={hasTestPoints ? undefined : "include-table-hint"}
                onChange={(event) => onTable(event.target.checked)}
              />
              Include readings table in map image
            </label>
            {!hasTestPoints && (
              <p id="include-table-hint" className="small muted">
                Add a test point to include a readings table.
              </p>
            )}
          </>
        ) : (
          <p className="small muted">Open a floor plan or a project to export.</p>
        )}
        <span className="sr-only" role="status">{exporting ? "Exporting map…" : ""}</span>
        <div className="actions">
          <Button
            id="export-csv"
            onClick={onCsv}
            disabled={!project.image || busy}
          >
            Readings (.csv)
          </Button>
          <Button
            id="export-png"
            className="primary"
            onClick={onPng}
            disabled={!project.image || busy}
          >
            {exporting ? "Exporting map…" : "Map image (.png)"}
          </Button>
        </div>
      </div>
    </FloatingPanel>
  );
}
