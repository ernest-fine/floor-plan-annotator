import type {
  Annotation,
  AnnotationPatch,
  ReadingUpdate,
} from "../domain/types";
import { createGatewayLookup, registeredGateways } from "../domain/gateways";
import { READING_REMOVED_NOTICE } from "../config/editor";
import type { Notify } from "@/shared/types/notice";
import type { ProjectDocument } from "./useProjectDocument";
import type useEditorState from "./useEditorState";
export default function useAnnotationActions(
  document: ProjectDocument,
  ui: ReturnType<typeof useEditorState>,
  notify: Notify,
  notifyReading: (message: string, pointId: string) => void,
) {
  const item = document.project.items.find((item) => item.id === ui.selectedId);
  function add(annotation: Annotation) {
    if (document.getProject().items.length >= 3000) {
      notify("Annotation limit: 3000.", true);
      return;
    }
    document.execute({ type: "annotation.add", annotation });
    ui.added(annotation);
  }
  function update(patch: AnnotationPatch) {
    if (item)
      try {
        document.execute({ type: "annotation.update", id: item.id, patch });
      } catch (error) {
        notify(error instanceof Error ? error.message : String(error), true);
      }
  }
  function remove() {
    if (!item) return;
    if (item.type === "gateway") {
      const items = document.getProject().items;
      const resolve = createGatewayLookup(registeredGateways(items));
      let count = 0;
      for (const point of items) {
        if (point.type !== "point") continue;
        count += point.readings.filter((row) =>
          row.gatewayId === item.id || resolve(row)?.id === item.id,
        ).length;
      }
      const name = item.name.trim() || `Gateway ${item.number}`;
      if (count && !confirm(
        `Delete ${name}? ${count} ${count === 1 ? "reading" : "readings"} will become unlinked. Saved RSSI and SNR will be kept. You can undo this.`,
      )) return;
    }
    document.execute({ type: "annotation.remove", id: item.id });
    ui.select(null);
    notify("Annotation deleted. Use Undo to restore it.");
  }
  function clear() {
    const count = document.getProject().items.length;
    if (!count) return;
    const message = count === 1
      ? "Clear 1 annotation and its readings? Use Undo to restore it."
      : `Clear ${count} annotations and their readings? Use Undo to restore them.`;
    if (!confirm(message)) return;
    document.execute({ type: "annotations.clear" });
    ui.setSelectedId(null);
    notify(
      count === 1
        ? "1 annotation cleared. Use Undo to restore it."
        : `${count} annotations cleared. Use Undo to restore them.`,
    );
  }
  function readingAction(
    command: import("../domain/projectCommands").ProjectCommand,
    onSuccess?: () => void,
  ) {
    try {
      document.execute(command);
      onSuccess?.();
    } catch (error) {
      notify(error instanceof Error ? error.message : String(error), true);
    }
  }
  const readings = {
    add: (gatewayId: string) => {
      if (item?.type === "point")
        readingAction({ type: "reading.add", pointId: item.id, gatewayId });
    },
    update: (index: number, patch: ReadingUpdate) => {
      if (item?.type !== "point") return;
      const row = item.readings[index];
      if (row && patch.gatewayId !== undefined && (row.rssi || row.snr)) {
        const gateways = registeredGateways(document.getProject().items);
        const gateway = gateways.find((entry) => entry.id === patch.gatewayId);
        const current = createGatewayLookup(gateways)(row);
        if (gateway && current?.id !== gateway.id && !confirm(
          `Switch this reading to ${gateway.name.trim()}? This clears its RSSI and SNR.`,
        )) return;
      }
      readingAction({ type: "reading.update", pointId: item.id, index, patch });
    },
    remove: (index: number) => {
      if (item?.type !== "point" || !item.readings[index]) return;
      readingAction(
        { type: "reading.remove", pointId: item.id, index },
        () => notifyReading(READING_REMOVED_NOTICE, item.id),
      );
    },
  };
  return {
    item,
    add,
    update,
    remove,
    clear,
    readings,
    move: (annotation: Annotation) =>
      document.execute({ type: "annotation.move", annotation }),
    title: (title: string) => document.execute({ type: "title.set", title }),
  };
}
