import { useEffect } from "react";
import type { Tool } from "../types/editor";
import { TOOL_KEYS } from "../config/editor";

const toolByKey = new Map(
  (Object.keys(TOOL_KEYS) as Tool[]).map((tool) => [TOOL_KEYS[tool], tool]),
);

interface Shortcuts {
  undo(): void;
  redo(): void;
  remove(): void;
  escape(): void;
  chooseTool(tool: Tool): void;
  canRemove: boolean;
  viewOnly?: boolean;
}
export default function useKeyboardShortcuts(actions: Shortcuts) {
  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      if (actions.viewOnly) return;
      if (
        event.target instanceof Element &&
        event.target.closest("input,textarea,select,[contenteditable=true]")
      )
        return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        (event.shiftKey ? actions.redo : actions.undo)();
        return;
      }
      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        actions.canRemove
      ) {
        event.preventDefault();
        actions.remove();
        return;
      }
      if (event.key === "Escape") {
        actions.escape();
        return;
      }
      if (!event.ctrlKey && !event.metaKey && !event.altKey) {
        const next = toolByKey.get(event.key.toUpperCase());
        if (next) actions.chooseTool(next);
      }
    };
    document.addEventListener("keydown", keyDown);
    return () => document.removeEventListener("keydown", keyDown);
  }, [actions]);
}
