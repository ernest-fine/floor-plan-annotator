import { useMemo, useState, type Ref } from "react";
import type { Annotation } from "../../domain/types";

import { validReading, hasReading, isUnlinkedReading } from "../../domain/signalReadings";
import { createGatewayLookup, registeredGateways } from "../../domain/gateways";
import { LABELS, SYMBOLS } from "../../config/editor";
import FloatingPanel from "@/shared/ui/FloatingPanel";
function annotationTitle(item: Annotation): string {
  switch (item.type) {
    case "gateway": return item.name.trim() ? item.name : `Gateway ${item.number}`;
    case "point": return item.name.trim() ? item.name : `Point ${item.number}`;
    case "text": return item.text || LABELS.text;
    default: return LABELS[item.type];
  }
}
export function AnnotationList({
  items,
  selectedId,
  headingRef,
  onSelect,
  onChooseTool,
  onClear,
  onClose,
}: {
  items: Annotation[];
  selectedId: string | null;
  headingRef?: Ref<HTMLHeadingElement>;
  onSelect: (item: Annotation, fromKeyboard: boolean) => void;
  onChooseTool?: (fromKeyboard: boolean) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  // @profile:list-renders
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const resolveGateway = useMemo(() => createGatewayLookup(registeredGateways(items)), [items]);
  const visibleItems = query
    ? items.filter((item) => {
        const pin = item.type === "gateway" ? `G${item.number}`
          : item.type === "point" ? String(item.number) : "";
        return `${annotationTitle(item)} ${pin}`.toLowerCase().includes(query);
      })
    : items;
  const showToolPrompt = items.length === 0 && !!onChooseTool;
  return (
    <FloatingPanel
      id="annotation-list-panel"
      className="list-panel"
      title="Annotations"
      headingRef={headingRef}
      closeLabel="annotation list"
      onClose={onClose}
      actions={
        <span id="list-count" className="count">
          {items.length}
        </span>
      }
    >
      {items.length > 0 && (
        <div className="section annotation-search">
          <label className="field">
            Find an annotation
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
        </div>
      )}
      <div id="item-list" className={showToolPrompt ? "section" : "item-list"}>
        {showToolPrompt ? (
          <>
            <p className="small muted empty-annotations-hint">
              Choose a tool to place your first test point, gateway, or other annotation.
            </p>
            <button
              id="choose-annotation-tool"
              type="button"
              onClick={(event) => onChooseTool?.(event.detail === 0)}
            >
              Choose a tool
            </button>
          </>
        ) : !items.length ? (
          <p className="small muted" style={{ padding: 10 }}>
            No annotations.
          </p>
        ) : (
          visibleItems.length === 0 ? (
            <p className="small muted" role="status">No matching annotations.</p>
          ) : visibleItems.map((item) => {
            const gatewayNeedsName = item.type === "gateway" && !item.name.trim();
            const title = annotationTitle(item);
            let status = gatewayNeedsName ? "Name required" : LABELS[item.type];
            let incomplete = 0;
            let unlinked = 0;
            if (item.type === "point") {
              let complete = 0;
              for (const reading of item.readings) {
                if (isUnlinkedReading(reading, resolveGateway(reading))) unlinked++;
                if (validReading(reading)) complete++;
                else if (hasReading(reading)) incomplete++;
              }
              const counts = [];
              if (incomplete) {
                counts.push(`${incomplete} incomplete reading${incomplete === 1 ? "" : "s"}`);
              }
              if (complete) {
                counts.push(`${complete} complete reading${complete === 1 ? "" : "s"}`);
              }
              status = counts.join(", ") || (unlinked ? "" : "No readings yet");
            }
            return (
              <button
                key={item.id}
                className="item-row"
                aria-pressed={item.id === selectedId}
                onClick={(event) => onSelect(item, event.detail === 0)}
              >
                <span
                  className={
                    "dot-chip" +
                    (item.type === "gateway" ? " gateway-chip" : "")
                  }
                  style={{ background: item.color }}
                >
                  {item.type === "point"
                    ? item.number
                    : item.type === "gateway"
                      ? "G" + item.number
                      : SYMBOLS[item.type]}
                </span>
                <span className="label">
                  <strong>{title}</strong>
                  <small className={incomplete || gatewayNeedsName ? "annotation-status-attention" : undefined}>
                    {status}
                    {unlinked > 0 && (
                      <>{status && ", "}<span className="annotation-status-attention">{unlinked} unlinked</span></>
                    )}
                  </small>
                </span>
              </button>
            );
          })
        )}
      </div>
      {!showToolPrompt && (
        <div className="section">
          <button
            id="clear-all"
            className="quiet danger"
            disabled={!items.length}
            onClick={onClear}
          >
            {query ? "Clear all project annotations" : "Clear annotations"}
          </button>
        </div>
      )}
    </FloatingPanel>
  );
}
