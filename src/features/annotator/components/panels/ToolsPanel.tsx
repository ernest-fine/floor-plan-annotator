import type { CSSProperties, Ref } from "react";

import type { Tool } from "../../types/editor";

import { COLORS, HINTS, TOOL_KEYS, TOOL_NAMES } from "../../config/editor";
import FloatingPanel from "@/shared/ui/FloatingPanel";
const ICONS: Record<Tool, string> = {
  gateway: "M12 3 22 21H2L12 3Z",
  select: "m5 3 14 10-7 1-3 7-4-18Z",
  point: "M12 2v3m0 14v3M2 12h3m14 0h3",
  text: "M4 6V4h16v2M12 4v16m-4 0h8",
  arrow: "M4 20 20 4M7 4h13v13",
  pen: "m14 5 5 5M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14v6Zm0 0-1 1",
};
export function ToolsPanel({
  tool,
  onTool,
  color,
  onColor,
  size,
  onSize,
  headingRef,
  onClose,
}: {
  tool: Tool;
  onTool: (tool: Tool) => void;
  color: string;
  onColor: (color: string) => void;
  size: number;
  onSize: (size: number) => void;
  headingRef?: Ref<HTMLHeadingElement>;
  onClose: (fromKeyboard: boolean) => void;
}) {
  const preset = COLORS.find(([value]) => value === color);
  return (
    <FloatingPanel
      id="tool-panel"
      className="chrome"
      title="Tools"
      headingRef={headingRef}
      closeLabel="tools"
      onClose={onClose}
    >
      <div className="tools" role="group" aria-label="Annotation tools">
        {(Object.entries(TOOL_NAMES) as [Tool, string][]).map(
          ([key, label]) => (
            <button
              key={key}
              className="tool"
              data-tool={key}
              aria-keyshortcuts={TOOL_KEYS[key]}
              aria-pressed={tool === key}
              onClick={() => onTool(key)}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <path d={ICONS[key]} />
                {key === "point" && <circle cx="12" cy="12" r="6" />}
              </svg>
              {label}
              <kbd aria-hidden="true">{TOOL_KEYS[key]}</kbd>
            </button>
          ),
        )}
      </div>
      <div className="settings">
        <span className="small muted">
          Color <strong className="color-choice">{preset?.[1] ?? color}</strong>
        </span>
        <div
          id="colors"
          className="colors"
          role="group"
          aria-label="Annotation color"
        >
          {COLORS.map(([value, label]) => (
            <button
              key={value}
              className="swatch"
              style={{ "--swatch": value } as CSSProperties}
              aria-label={label}
              aria-pressed={value === color}
              onClick={() => onColor(value)}
            />
          ))}
        </div>
        <span className="custom-color-wrap" data-selected={!preset}>
          <input
            id="custom-color"
            type="color"
            className="custom-color"
            aria-label="Custom annotation color"
            value={color}
            onChange={(event) => onColor(event.target.value)}
          />
        </span>
        <label className="size-control">
          Size
          <input
            id="tool-size"
            type="range"
            min="1"
            max="6"
            step=".2"
            value={size}
            onChange={(event) => onSize(Number(event.target.value))}
          />
          <output id="size-label">{size}</output>
        </label>
      </div>
      <div className="map-footer">
        <span id="tool-hint">{HINTS[tool]}</span>
      </div>
      <details className="help">
        <summary>Controls &amp; shortcuts</summary>
        <p>
          Pinch with two fingers to zoom in any tool. In Select, drag to pan or
          move annotations. Tap to place a test point or text. Drag to draw an
          arrow or pen stroke.
        </p>
        <p>
          V Select · D Test point · G Gateway · T Text · A Arrow · P Pen · Delete
          removes selected · Ctrl/⌘ Z Undo · Ctrl/⌘ Shift Z Redo. Focus an
          annotation and use arrow keys to move it.
        </p>
        <p>
          Manual readings. Colors have no automatic signal grading. Project JSON
          includes the map and annotations.
        </p>
      </details>
    </FloatingPanel>
  );
}
