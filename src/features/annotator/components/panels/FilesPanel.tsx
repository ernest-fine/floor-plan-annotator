import SharedSurveys from "./SharedSurveys";
import type { SharedSurveysState } from "../../hooks/useSharedSurveys";
import Button from "@/shared/ui/Button";

import type { Project } from "../../domain/types";

import FloatingPanel from "@/shared/ui/FloatingPanel";
export function FilesPanel({
  project,
  onClose,
  onImage,
  onOpen,
  onSave,
  saveStatus,
  shared,
  storageError,
  autosavePaused,
  replacingAutosave,
  onReplaceAutosave,
  busy,
}: {
  project: Project;
  onClose: (fromKeyboard: boolean) => void;
  onImage: () => void;
  onOpen: () => void;
  onSave: () => void;
  saveStatus: string;
  shared: SharedSurveysState;
  storageError: boolean;
  autosavePaused: boolean;
  replacingAutosave: boolean;
  onReplaceAutosave: () => void;
  busy: boolean;
}) {
  return (
    <FloatingPanel
      id="file-actions"
      className="file-panel chrome"
      title="Map / project"
      closeLabel="files"
      onClose={onClose}
    >
      <div className="section">
        <h3 id="map-title">{project.image?.name || "Floor plan"}</h3>
        <span id="map-dimensions" className="small muted">
          {project.image
            ? `${project.image.width} × ${project.image.height}`
            : "JPEG or PNG"}
        </span>
        <div className="file-buttons">
          <Button
            id="upload-top"
            className="primary"
            onClick={onImage}
            disabled={busy}
          >
            Start new map from image…
          </Button>
          <Button id="open-project" onClick={onOpen} disabled={busy}>
            Open project file…
          </Button>
          <Button
            id="save-project"
            onClick={onSave}
            disabled={!project.image || busy}
          >
            Download project copy
          </Button>
        </div>
        {autosavePaused ? (
          <div className="notice" id="autosave-conflict">
            <p role="status">Another tab changed the browser autosave. Autosave is paused here. Download a project copy to keep this tab’s changes.</p>
            {project.image && (
              <Button disabled={busy || replacingAutosave} onClick={onReplaceAutosave}>
                {replacingAutosave ? "Replacing autosave…" : "Use this tab for autosave"}
              </Button>
            )}
          </div>
        ) : storageError ? (
          <div id="storage-warning" className="notice" role="status">
            Browser autosave is unavailable.
            {project.image && " Choose Download project copy to keep your changes."}
          </div>
        ) : (
          <p id="save-status" className="small muted">
            {saveStatus}
          </p>
        )}
        <SharedSurveys shared={shared} canSave={!!project.image} busy={busy} />
      </div>
    </FloatingPanel>
  );
}
