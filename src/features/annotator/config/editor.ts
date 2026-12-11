import type { AnnotationType } from "../domain/types";
import type { Tool } from "../types/editor";
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 10;

export const READING_REMOVED_NOTICE = "Reading removed. Use Undo to restore it.";

export const COLORS: ReadonlyArray<readonly [string, string]> = [
  ["#d8322a", "Red"],
  ["#b87812", "Amber"],
  ["#2f6fd6", "Blue"],
  ["#127a50", "Green"],
  ["#8950b3", "Purple"],
  ["#303c36", "Charcoal"],
];

export const LABELS: Record<AnnotationType, string> = {
  gateway: "Gateway",
  point: "Test point",
  text: "Text annotation",
  arrow: "Arrow",
  pen: "Handwriting",
};

export const SYMBOLS = { gateway: "G", text: "T", arrow: "↗", pen: "∿" };

export const TOOL_NAMES: Record<Tool, string> = {
  gateway: "Gateway",
  select: "Select",
  point: "Test point",
  text: "Text",
  arrow: "Arrow",
  pen: "Pen",
};

export const TOOL_KEYS: Record<Tool, string> = {
  select: "V",
  point: "D",
  gateway: "G",
  text: "T",
  arrow: "A",
  pen: "P",
};

export const HINTS: Record<Tool, string> = {
  gateway: "Tap to place a gateway pin. Name it before entering readings.",
  select: "Drag the map to pan. Tap an annotation to edit.",
  point: "Tap the map to place a test point. Tap a point to enter readings.",
  text: "Tap to place text.",
  arrow: "Drag from tail to arrowhead.",
  pen: "Draw with a finger, mouse, or stylus.",
};
