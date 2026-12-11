import SignalReadings from "./SignalReadings";
import Button from "@/shared/ui/Button";
import Field from "@/shared/ui/Field";

import { useCallback, useEffect, useRef, useState, type Ref } from "react";
import type { Annotation, AnnotationPatch, GatewayAnnotation, Position } from "../../domain/types";

import { LABELS, SYMBOLS } from "../../config/editor";
import FloatingPanel from "@/shared/ui/FloatingPanel";
export function AnnotationDetails({
  item,
  gateways = [],
  readingActions,
  readingNotice,
  onUndoRemove,
  onRedoRemove,
  headingRef,
  onChooseGateway,
  onOpenAnnotations,
  returnPoint,
  open,
  onUpdate,
  onDelete,
  onClose,
}: {
  item: Annotation | undefined;
  gateways?: GatewayAnnotation[];
  readingActions: import("../../types/readings").SignalReadingActions;
  readingNotice?: string;
  onUndoRemove?: () => void;
  onRedoRemove?: () => void;
  onChooseGateway: (gateway?: GatewayAnnotation) => void;
  onOpenAnnotations: (fromKeyboard: boolean) => void;
  headingRef?: Ref<HTMLHeadingElement>;
  returnPoint?: { label: string; selectDefaultName: boolean; open(): void };
  open: boolean;
  onUpdate: (patch: AnnotationPatch) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [gatewayDraft, setGatewayDraft] = useState<{ id: string; name: string } | null>(null);
  const signalHeading = useRef<HTMLHeadingElement>(null);
  const findDuplicate = (name: string) => name.trim() ? gateways.find((gateway) =>
    gateway.id !== item?.id && gateway.name.trim().toLowerCase() === name.trim().toLowerCase(),
  ) : undefined;
  const draftName = item?.type === "gateway" && gatewayDraft?.id === item.id
    ? gatewayDraft.name : undefined;
  const duplicate = draftName === undefined ? undefined : findDuplicate(draftName);
  function changeName(name: string) {
    if (item?.type === "gateway") setGatewayDraft({ id: item.id, name });
    else onUpdate({ name });
  }
  function commitGatewayName() {
    if (draftName === undefined || duplicate) return;
    setGatewayDraft(null);
    if (item?.type === "gateway" && draftName !== item.name) onUpdate({ name: draftName });
  }
  const namingGateway = useRef(false);
  const canFocusPlacedGateway = open && returnPoint?.selectDefaultName === true;
  const focusGatewayName = useCallback((input: HTMLInputElement | null) => {
    if (!input) return;
    const focusOnPlacement = canFocusPlacedGateway &&
      window.matchMedia("(min-width: 801px) and (pointer: fine)").matches;
    if (!namingGateway.current && !focusOnPlacement) return;
    namingGateway.current = false;
    input.focus();
    input.select();
  }, [canFocusPlacedGateway]);
  const returning = useRef(false);
  const focusReturnedReadings = useCallback((heading: HTMLHeadingElement | null) => {
    signalHeading.current = heading;
    if (!heading || !returning.current) return;
    returning.current = false;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "center" });
  }, []);
  const text = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const field = text.current;
    if (
      open &&
      item?.type === "text" &&
      field &&
      field.ownerDocument.activeElement?.id !== "details-panel-title"
    ) {
      field.focus();
      field.select();
    }
  }, [item?.id, open]);
  const gatewayNameRequired =
    item?.type === "gateway" && !!returnPoint && !(draftName ?? item.name).trim();
  const position: Position = item
    ? "points" in item
      ? item.points[0]
      : [item.x, item.y]
    : [0, 0];
  return (
    <FloatingPanel
      id="details-panel"
      className="editor-panel"
      title="Annotation details"
      headingRef={headingRef}
      closeLabel="annotation details"
      onClose={onClose}
      actions={
        <Button
          id="delete-item"
          className="quiet danger"
          disabled={!item}
          onClick={onDelete}
        >
          Delete
        </Button>
      }
    >
      {!item ? (
        <div className="selection-empty">Select an annotation to edit.</div>
      ) : (
        <div id="editor">
          <div className="section">
            <div className="selection-head">
              <span
                id="selected-chip"
                className={
                  "dot-chip" + (item.type === "gateway" ? " gateway-chip" : "")
                }
                style={{ background: item.color }}
              >
                {item.type === "point"
                  ? item.number
                  : item.type === "gateway"
                    ? "G" + item.number
                    : SYMBOLS[item.type]}
              </span>
              <div>
                <h3 id="selected-kind">{LABELS[item.type]}</h3>
                <p id="selected-position" className="small muted mono">
                  X {(position[0] * 100).toFixed(1)}% · Y{" "}
                  {(position[1] * 100).toFixed(1)}%
                </p>
              </div>
            </div>
            {(item.type === "point" || item.type === "gateway") && (
              <Field
                label={item.type === "gateway" ? "Gateway name" : "Point name"}
              >
                <input
                  id="item-name"
                  ref={item.type === "gateway" ? focusGatewayName : undefined}
                  aria-describedby={
                    duplicate ? "gateway-name-duplicate" : gatewayNameRequired ? "gateway-name-hint" : undefined
                  }
                  maxLength={item.type === "gateway" ? 160 : 120}
                  aria-invalid={duplicate ? true : undefined}
                  value={draftName ?? item.name}
                  placeholder="Loading bay entrance"
                  onChange={(event) => changeName(event.target.value)}
                  onBlur={commitGatewayName}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && item.type === "gateway") {
                      event.preventDefault();
                      commitGatewayName();
                    }
                  }}
                />
              </Field>
            )}
            {item.type === "point" && (
              <Button className="return-to-point" onClick={() => {
                signalHeading.current?.focus({ preventScroll: true });
                signalHeading.current?.scrollIntoView({ block: "start" });
              }}>
                Go to signal readings
              </Button>
            )}
            {duplicate && (
              <p id="gateway-name-duplicate" className="small gateway-name-error" role="status">
                That name is already used by Gateway {duplicate.number}.
              </p>
            )}
            {gatewayNameRequired && !duplicate && (
              <p id="gateway-name-hint" className="small muted gateway-name-hint">
                Enter a gateway name to return to this test point.
              </p>
            )}
            {item.type === "gateway" && returnPoint && (
              <Button
                className="return-to-point"
                disabled={gatewayNameRequired || !!duplicate}
                onClick={() => {
                  returning.current = true;
                  returnPoint.open();
                }}
              >
                Return to {returnPoint.label}
              </Button>
            )}
            {item.type === "text" && (
              <Field label="Annotation text">
                <textarea
                  id="item-text"
                  ref={text}
                  maxLength={1000}
                  value={item.text}
                  onChange={(event) => onUpdate({ text: event.target.value })}
                />
              </Field>
            )}
            <div className="field-pair">
              <Field label="Color">
                <input
                  id="item-color"
                  type="color"
                  value={item.color}
                  onChange={(event) => onUpdate({ color: event.target.value })}
                />
              </Field>
              <Field label="Size">
                <span className="annotation-size-value" aria-hidden="true">
                  {item.size}
                </span>
                <input
                  id="item-size"
                  type="range"
                  min="1"
                  max="6"
                  step=".2"
                  value={item.size}
                  onChange={(event) =>
                    onUpdate({ size: Number(event.target.value) })
                  }
                />
              </Field>
            </div>
            {(item.type === "point" || item.type === "gateway") && (
              <Field label="Notes">
                <textarea
                  id="item-notes"
                  maxLength={2000}
                  value={item.notes}
                  placeholder="Location, height, test conditions"
                  onChange={(event) => onUpdate({ notes: event.target.value })}
                />
              </Field>
            )}
          </div>
          {item.type === "point" && (
            <SignalReadings
              item={item}
              gateways={gateways}
              actions={readingActions}
              readingNotice={readingNotice}
              onUndoRemove={onUndoRemove}
              onRedoRemove={onRedoRemove}
              headingRef={focusReturnedReadings}
              onOpenAnnotations={onOpenAnnotations}
              onChooseGateway={(gateway) => {
                namingGateway.current = !!gateway;
                onChooseGateway(gateway);
              }}
            />
          )}
        </div>
      )}
    </FloatingPanel>
  );
}
