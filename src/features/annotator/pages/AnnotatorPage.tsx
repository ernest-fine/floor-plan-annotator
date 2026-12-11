import EditorChrome from "../components/workspace/EditorChrome";
import ProjectFileInputs from "../components/workspace/ProjectFileInputs";
import { useRef, useCallback } from "react";
import { READING_REMOVED_NOTICE } from "../config/editor";
import type { Project } from "../domain/types";
import type { Tool } from "../types/editor";
import useNotice from "@/shared/hooks/useNotice";
import MapCanvas, { type MapCanvasHandle } from "../components/map/MapCanvas";
import { type ZoomControlsHandle } from "../components/map/ZoomControls";
import { AnnotationDetails } from "../components/panels/AnnotationDetails";
import { AnnotationList } from "../components/panels/AnnotationList";
import { ExportPanel } from "../components/panels/ExportPanel";
import { FilesPanel } from "../components/panels/FilesPanel";
import { ToolsPanel } from "../components/panels/ToolsPanel";
import useProjectDocument from "../hooks/useProjectDocument";
import useProjectPersistence from "../hooks/useProjectPersistence";
import useSharedSurveys from "../hooks/useSharedSurveys";
import useProjectFiles from "../hooks/useProjectFiles";
import useProjectExport from "../hooks/useProjectExport";
import useEditorState from "../hooks/useEditorState";
import useAnnotationActions from "../hooks/useAnnotationActions";
import useKeyboardShortcuts from "../hooks/useKeyboardShortcuts";

function pointWithRemovedReading(before?: Project, after?: Project) {
  return before?.items.find((previous, index) => {
    const current = after?.items[index];
    return previous.type === "point" && current?.type === "point" &&
      previous.id === current.id &&
      previous.readings.length === current.readings.length + 1;
  })?.id;
}

export default function AnnotatorPage() {
  // @profile:app-renders
  const { notice, notify } = useNotice<string>();
  const notifyReading = (message: string, pointId: string) => notify(message, false, pointId);
  const { notice: placementNotice, notify: notifyPlacement } = useNotice();
  const document = useProjectDocument(),
    ui = useEditorState();
  const { project, previousProject, nextProject, canUndo, canRedo, undo, redo } = document;
  const { saveStatus, storageError, autosavePaused, replacingAutosave, replaceAutosave } = useProjectPersistence(document, notify);
  const exports = useProjectExport(document, notify, ui.includeTable),
    { busy } = exports;
  const map = useRef<MapCanvasHandle>(null);
  const focusToolsOnOpen = useRef(false);
  const setToolsHeading = useCallback((heading: HTMLHeadingElement | null) => {
    if (heading && focusToolsOnOpen.current) {
      focusToolsOnOpen.current = false;
      heading.focus();
    }
  }, []);
  const focusAnnotationsOnOpen = useRef(false);
  const setAnnotationsHeading = useCallback((heading: HTMLHeadingElement | null) => {
    if (heading && focusAnnotationsOnOpen.current) {
      focusAnnotationsOnOpen.current = false;
      heading.focus();
    }
  }, []);
  const detailsHeading = useRef<HTMLHeadingElement>(null);
  const focusHeadingOnOpen = useRef(false);
  const detailsFocusOrigin = useRef<SVGGElement | HTMLButtonElement>(null);
  const filesButton = useRef<HTMLButtonElement>(null);
  const toolsButton = useRef<HTMLButtonElement>(null);
  const exportButton = useRef<HTMLButtonElement>(null);
  const panelButtons = { files: filesButton, tools: toolsButton, export: exportButton };
  const annotationsButton = useRef<HTMLButtonElement>(null);
  const setDetailsHeading = useCallback((heading: HTMLHeadingElement | null) => {
    detailsHeading.current = heading;
    if (!heading) {
      detailsFocusOrigin.current = null;
      focusHeadingOnOpen.current = false;
    } else if (focusHeadingOnOpen.current) {
      focusHeadingOnOpen.current = false;
      heading.focus();
    }
  }, []);
  const afterOpen = useCallback(() => {
    map.current?.cancel();
    ui.imported();
  }, [ui.imported]);
  const shared = useSharedSurveys(document, afterOpen);
  const afterImport = useCallback(() => {
    shared.clearActive();
    afterOpen();
  }, [shared.clearActive, afterOpen]);
  const files = useProjectFiles(document, notify, afterImport, ui.close, busy || !!shared.pending);
  const annotations = useAnnotationActions(document, ui, notify, notifyReading),
    { item } = annotations;
  const {
    panel,
    hidden,
    selectedId,
    tool,
    color,
    size,
    includeTable,
    close,
    setPanel,
    setSelectedId,
    setTool,
    setColor,
    setSize,
    setIncludeTable,
  } = ui;
  const gatewayReturn = ui.gatewayReturn;
  const origin = item?.type === "gateway" && gatewayReturn?.kind === "editing" &&
    gatewayReturn.gatewayId === item.id
    ? project.items.find((entry) => entry.id === gatewayReturn.pointId)
    : undefined;
  const isPlacingGateway =
    !panel && tool === "gateway" && gatewayReturn?.kind === "placing";
  const status = isPlacingGateway && !notice?.error
    ? placementNotice ?? notice
    : notice;
  const readingNotice = panel === "details" && item?.type === "point" &&
    status?.context === item.id ? status.message : undefined;
  const zoomControls = useRef<ZoomControlsHandle>(null);
  const reportZoom = useCallback(
    (value: number) => zoomControls.current?.setZoom(value),
    [],
  );
  function chooseTool(value: Tool) {
    map.current?.cancel();
    setTool(value);
    if (panel !== "tools") close();
  }
  function focusAnnotationDetails() {
    if (detailsHeading.current) detailsHeading.current.focus();
    else focusHeadingOnOpen.current = true;
  }
  function restoreDetailsFocus() {
    const opener = detailsFocusOrigin.current;
    detailsFocusOrigin.current = null;
    if (opener?.isConnected) opener.focus();
  }
  function closeDetails() {
    close();
    restoreDetailsFocus();
  }
  function closeToolbarPanel(name: keyof typeof panelButtons, fromKeyboard: boolean) {
    close();
    if (fromKeyboard) panelButtons[name].current?.focus();
  }
  function historyAction(action: () => void, keepDetails = false) {
    map.current?.cancel();
    action();
    if (keepDetails) return;
    setSelectedId(null);
    close();
  }
  const selectedPoint = panel === "details" && item?.type === "point" ? item : undefined;
  function readingCountIn(snapshot?: Project) {
    if (!selectedPoint) return undefined;
    const point = snapshot?.items.find((entry) => entry.id === selectedPoint.id);
    return point?.type === "point" ? point.readings.length : undefined;
  }
  const currentReadingCount = selectedPoint?.readings.length;
  const undoRestoresReading = currentReadingCount !== undefined &&
    readingCountIn(previousProject) === currentReadingCount + 1;
  const redoRemovesReading = currentReadingCount !== undefined &&
    readingCountIn(nextProject) === currentReadingCount - 1;
  function undoEdit() {
    const pointId = pointWithRemovedReading(previousProject, project);
    historyAction(undo, undoRestoresReading);
    if (pointId !== undefined) notifyReading("Reading restored.", pointId);
  }
  function redoEdit() {
    const pointId = pointWithRemovedReading(project, nextProject);
    historyAction(redo, redoRemovesReading);
    if (pointId !== undefined) notifyReading(READING_REMOVED_NOTICE, pointId);
  }
  useKeyboardShortcuts({
    undo: undoEdit,
    redo: redoEdit,
    remove: annotations.remove,
    escape: () => {
      map.current?.cancel();
      ui.select(null);
      setTool("select");
      if (panel === "details") restoreDetailsFocus();
      if (panel === "files" || panel === "tools" || panel === "export")
        panelButtons[panel].current?.focus();
    },
    chooseTool,
    canRemove: !!item,
    viewOnly: hidden,
  });
  return (
    <div
      className={`workspace ${panel ? panel + "-open" : ""} ${hidden ? "clean-view" : ""}`}
    >
      <h1 className="sr-only">Floor Plan Annotator</h1>
      <MapCanvas
        ref={map}
        project={project}
        selectedId={hidden ? null : selectedId}
        tool={hidden ? "select" : tool}
        viewOnly={hidden}
        color={color}
        size={size}
        busy={busy || !!files.opening || !!shared.pending}
        onZoom={reportZoom}
        onInteract={() => { if (panel) close(); }}
        onChooseImage={files.chooseImage}
        onChooseProject={files.chooseProject}
        onUpload={files.upload}
        onAdd={annotations.add}
        onMove={annotations.move}
        onSelect={(id, open, focusFrom) => {
          ui.select(id, open);
          detailsFocusOrigin.current = !hidden && focusFrom ? focusFrom : null;
          if (detailsFocusOrigin.current) focusAnnotationDetails();
        }}
      />
      <EditorChrome
        ui={ui}
        map={map}
        zoomControls={zoomControls}
        annotationsButtonRef={annotationsButton}
        panelButtons={panelButtons}
        count={project.items.length}
        autosavePaused={autosavePaused}
        hasImage={!!project.image}
        hasSelection={!!item}
        busy={busy || !!files.opening || !!shared.pending}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undoEdit}
        onRedo={redoEdit}
      />
      {panel === "files" && (
        <FilesPanel
          project={project}
          onClose={(fromKeyboard) => closeToolbarPanel("files", fromKeyboard)}
          onImage={files.chooseImage}
          onOpen={files.chooseProject}
          onSave={files.save}
          saveStatus={saveStatus}
          storageError={storageError}
          shared={shared}
          autosavePaused={autosavePaused}
          replacingAutosave={replacingAutosave}
          onReplaceAutosave={replaceAutosave}
          busy={busy || !!files.opening || !!shared.pending}
        />
      )}
      {panel === "tools" && (
        <ToolsPanel
          headingRef={setToolsHeading}
          tool={tool}
          onTool={chooseTool}
          color={color}
          onColor={setColor}
          size={size}
          onSize={setSize}
          onClose={(fromKeyboard) => closeToolbarPanel("tools", fromKeyboard)}
        />
      )}
      {panel === "export" && (
        <ExportPanel
          project={project}
          includeTable={includeTable}
          onTable={setIncludeTable}
          onTitle={annotations.title}
          onPng={exports.png}
          onCsv={exports.csv}
          exporting={busy}
          onClose={(fromKeyboard) => closeToolbarPanel("export", fromKeyboard)}
          busy={busy || !!files.opening || !!shared.pending}
        />
      )}
      <aside className="chrome">
        {panel === "details" && (
          <AnnotationDetails
            item={item}
            headingRef={setDetailsHeading}
            gateways={project.items.filter((entry) => entry.type === "gateway")}
            onOpenAnnotations={(fromKeyboard) => {
              if (item?.type !== "point") return;
              focusAnnotationsOnOpen.current = fromKeyboard;
              ui.openGatewayListFrom(item.id);
            }}
            onChooseGateway={(gateway) => {
              if (item?.type !== "point") return;
              map.current?.cancel();
              ui.startGatewayFrom(item.id, gateway?.id);
              if (gateway) map.current?.reveal(gateway);
              else notifyPlacement("Tap the map to place a gateway.");
            }}
            returnPoint={origin?.type === "point" ? {
              label: origin.name.trim() || `test point ${origin.number}`,
              selectDefaultName: tool === "gateway",
              open: () => {
                setTool("select");
                ui.select(origin.id, true);
                map.current?.reveal(origin);
              },
            } : undefined}
            readingActions={annotations.readings}
            readingNotice={readingNotice}
            onUndoRemove={undoRestoresReading ? undoEdit : undefined}
            onRedoRemove={redoRemovesReading ? redoEdit : undefined}
            open={panel === "details"}
            onUpdate={annotations.update}
            onDelete={annotations.remove}
            onClose={closeDetails}
          />
        )}
        {panel === "list" && (
          <AnnotationList
            headingRef={setAnnotationsHeading}
            items={project.items}
            selectedId={selectedId}
            onSelect={(item, fromKeyboard) => {
              if (gatewayReturn?.kind === "choosing" && item.type === "gateway" && !item.name.trim()) {
                ui.startGatewayFrom(gatewayReturn.pointId, item.id);
              } else {
                ui.select(item.id, true);
              }
              map.current?.reveal(item);
              if (fromKeyboard) {
                detailsFocusOrigin.current = annotationsButton.current;
                focusAnnotationDetails();
              }
            }}
            onChooseTool={project.image
              ? (fromKeyboard) => {
                  focusToolsOnOpen.current = fromKeyboard;
                  setPanel("tools");
                }
              : undefined}
            onClear={annotations.clear}
            onClose={close}
          />
        )}
      </aside>
      <div className="bottom chrome">
        <span
          id="status"
          className={files.opening ? "" : readingNotice ? "inline-on-narrow" : status?.error ? "error" : ""}
          role="status"
          aria-live="polite"
        >
          {files.opening === "project" ? "Opening project…"
            : files.opening === "image" ? "Opening map…" : status?.message}
        </span>
      </div>
      <ProjectFileInputs files={files} />
    </div>
  );
}
