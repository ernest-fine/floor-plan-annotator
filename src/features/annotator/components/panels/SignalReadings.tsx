import { MAX_READINGS_PER_POINT, MAX_SIGNAL_LENGTH } from "../../domain/limits";
import { useEffect, useRef, useMemo, useState, type Ref } from "react";
import Button from "@/shared/ui/Button";
import NumericInput from "@/shared/ui/NumericInput";
import { registeredGateways, createGatewayLookup } from "../../domain/gateways";
import {
  hasReading,
  isUnlinkedReading,
  normalizeRssiMagnitude,
  rssiMagnitude,
} from "../../domain/signalReadings";
import type { DotAnnotation, GatewayAnnotation } from "../../domain/types";
import type { SignalReadingActions } from "../../types/readings";
import GatewayPills from "./GatewayPills";
import "./SignalReadings.css";

export default function SignalReadings({
  item,
  gateways,
  actions,
  readingNotice,
  onUndoRemove,
  onRedoRemove,
  onChooseGateway,
  onOpenAnnotations,
  headingRef,
}: {
  item: DotAnnotation;
  gateways: GatewayAnnotation[];
  actions: SignalReadingActions;
  readingNotice?: string;
  onUndoRemove?: () => void;
  onRedoRemove?: () => void;
  onChooseGateway: (gateway?: GatewayAnnotation) => void;
  onOpenAnnotations: (fromKeyboard: boolean) => void;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const available = useMemo(() => registeredGateways(gateways), [gateways]);
  const resolveGateway = useMemo(
    () => createGatewayLookup(available),
    [available],
  );
  const [expandedGateway, setExpandedGateway] = useState<{ pointId: string; index: number } | null>(null);
  const readingsTable = useRef<HTMLTableSectionElement>(null);
  const section = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<
    { itemId: string; kind: "add" } |
    { itemId: string; kind: "remove"; index: number } |
    null
  >(null);
  const defaultGateway = available[0];
  const atReadingLimit = item.readings.length >= MAX_READINGS_PER_POINT;
  const cannotAdd = !defaultGateway || atReadingLimit;
  const showEmptyReadings = available.length > 0 && item.readings.length === 0;
  const unlinkedReadings = item.readings.filter(
    (reading) => isUnlinkedReading(reading, resolveGateway(reading)),
  );
  const hasValues = (reading: DotAnnotation["readings"][number]) =>
    reading.rssi !== "" || reading.snr !== "";
  const unlinkedWithValues = unlinkedReadings.some(hasValues);
  const unlinkedEditInstruction = available.length
    ? "Choose an available gateway to edit."
    : gateways.length
      ? "Name a gateway on the map to edit."
      : "Place and name a gateway to edit.";
  const linkedReadingsAtRisk = available.length > 1 && item.readings.some(
    (reading) => hasValues(reading) && resolveGateway(reading),
  );
  const combineGatewayWarnings = unlinkedReadings.length > 0 && linkedReadingsAtRisk;

  useEffect(() => {
    const pending = pendingFocus.current;
    pendingFocus.current = null;
    if (!pending || pending.itemId !== item.id) return;
    const rows = readingsTable.current?.rows;
    if (pending.kind === "add") {
      rows?.[item.readings.length - 1]?.querySelector("input")?.focus();
      return;
    }
    if (rows?.length) {
      rows[Math.min(pending.index, rows.length - 1)]
        .querySelector<HTMLButtonElement>(".remove-reading")?.focus();
      return;
    }
    const nextControl =
      section.current?.querySelector<HTMLButtonElement>("button.add-reading:not(:disabled)") ??
      section.current?.querySelector<HTMLHeadingElement>(".signal-readings__heading");
    nextControl?.focus();
  }, [item.id, item.readings]);

  function addReading(gatewayId: string) {
    if (cannotAdd || !available.some((gateway) => gateway.id === gatewayId))
      return;
    pendingFocus.current = { itemId: item.id, kind: "add" };
    actions.add(gatewayId);
  }

  const readingHistory = (onUndoRemove || onRedoRemove) && (
    <div className="reading-history-actions" role="group" aria-label="Reading history">
      {[
        { label: "Undo removal", apply: onUndoRemove },
        { label: "Redo removal", apply: onRedoRemove },
      ].map(({ label, apply }) => apply && (
        <Button
          key={label}
          onClick={() => {
            apply();
            section.current?.querySelector<HTMLHeadingElement>(
              ".signal-readings__heading",
            )?.focus({ preventScroll: true });
          }}
        >
          {label}
        </Button>
      ))}
    </div>
  );

  const historyNotice = (
    <p className="reading-history-notice" role="status" aria-live="polite">
      {readingNotice}
    </p>
  );

  if (
    !atReadingLimit &&
    !available.length &&
    !item.readings.some((row) => row.gatewayId || hasReading(row))
  ) {
    const [existing, another] = gateways;
    const instruction = another
      ? "Give one of the gateway pins on this map a name to start recording readings."
      : existing
        ? `Gateway ${existing.number} is on the map. Give it a name to record readings here.`
        : "Place a gateway on the map and give it a name to start recording readings.";
    const actionLabel = another
      ? "Open Annotations"
      : existing
        ? `Name Gateway ${existing.number}`
        : "Choose Gateway tool";
    return (
      <div id="signal-section" className="section signal-readings" ref={section}>
        <h3 className="signal-readings__heading" tabIndex={-1} ref={headingRef}>Signal test</h3>
        <p className="small muted">{instruction}</p>
        <Button
          className="add-reading"
          onClick={(event) => {
            if (another) onOpenAnnotations(event.detail === 0);
            else onChooseGateway(existing);
          }}
        >
          {actionLabel}
        </Button>
        {readingHistory}
        {historyNotice}
      </div>
    );
  }

  return (
    <div id="signal-section" className="section signal-readings" ref={section}>
      <h3 className="signal-readings__heading" tabIndex={-1} ref={headingRef}>Signal test</h3>
      {!available.length && !unlinkedReadings.length && (
        <p className="small muted">
          Add a gateway pin to enter signal readings.
        </p>
      )}
      <GatewayPills
        gateways={available}
        disabled={cannotAdd}
        onAdd={addReading}
      />
      {unlinkedReadings.length > 0 && !combineGatewayWarnings && (
        <p id="unlinked-reading-hint" className="small muted gateway-change-hint">
          {unlinkedReadings.length === 1
            ? "This reading’s gateway is unavailable."
            : "Some readings have unavailable gateways."}{" "}
          {unlinkedEditInstruction}
          {unlinkedWithValues && (available.length
            ? " This clears the affected row’s RSSI and SNR."
            : " Assigning a gateway clears the affected row’s RSSI and SNR.")}
        </p>
      )}
      {linkedReadingsAtRisk && (
        <p id="gateway-change-hint" className="small muted gateway-change-hint">
          {combineGatewayWarnings
            ? "Unlinked readings need an available gateway before you can edit them. Changing a reading’s gateway clears its RSSI and SNR."
            : "Changing the gateway on a reading clears its RSSI and SNR."}
        </p>
      )}
      {showEmptyReadings && (
        <p className="small muted">
          No readings yet. Choose a gateway above to add one.
        </p>
      )}
      <div className="table-wrap" hidden={showEmptyReadings}>
        <table className="readings">
          <thead>
            <tr>
              <th scope="col">Gateway name</th>
              <th scope="col">
                RSSI
                <br />
                dBm
              </th>
              <th scope="col">
                SNR
                <br />
                dB
              </th>
              <th scope="col">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody id="reading-rows" ref={readingsTable}>
            {item.readings.map((row, index) => {
              const gateway = resolveGateway(row);
              const readingNumber = index + 1;
              const isUnlinked = isUnlinkedReading(row, gateway);
              const gatewayName = gateway?.name || row.gateway;
              const gatewayHint = isUnlinked && !combineGatewayWarnings
                ? "unlinked-reading-hint"
                : isUnlinked || (gateway && available.length > 1 && hasValues(row))
                  ? "gateway-change-hint"
                  : undefined;
              return (
                <tr key={index}>
                  <td>
                    <span className="gateway-select">
                      <select
                        aria-label={`Gateway name reading ${readingNumber}`}
                        aria-describedby={gatewayHint}
                        value={gateway?.id ?? ""}
                        title={gatewayName || undefined}
                        onFocus={(event) => {
                          const select = event.currentTarget;
                          const style = getComputedStyle(select);
                          const ctx = select.ownerDocument.createElement("canvas").getContext("2d");
                          if (!ctx || !gatewayName) return;
                          ctx.font = `${style.fontSize} ${style.fontFamily}`;
                          const textWidth = select.clientWidth - parseFloat(style.paddingLeft) -
                            parseFloat(style.paddingRight);
                          if (ctx.measureText(gatewayName).width > textWidth)
                            setExpandedGateway({ pointId: item.id, index });
                        }}
                        onBlur={() => setExpandedGateway(null)}
                        disabled={!available.length}
                        onChange={(event) =>
                          actions.update(index, {
                            gatewayId: event.currentTarget.value,
                          })
                        }
                      >
                        {!gateway && (
                          <option value="" disabled>
                            {row.gateway
                              ? `${row.gateway} (unlinked)`
                              : "Select gateway"}
                          </option>
                        )}
                        {available.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.name}
                          </option>
                        ))}
                      </select>
                    </span>
                    {expandedGateway?.pointId === item.id && expandedGateway.index === index && gatewayName && (
                      <span className="full-gateway-name small muted">{gatewayName}</span>
                    )}
                    {isUnlinked && (
                      <span className="unlinked-reading-status" aria-hidden="true">
                        Unlinked
                      </span>
                    )}
                  </td>
                  <td>
                    <NumericInput
                      aria-label={`RSSI reading ${readingNumber}`}
                      value={rssiMagnitude(row.rssi)}
                      prefix="−"
                      maxLength={MAX_SIGNAL_LENGTH - 1}
                      allowNegative
                      disabled={!gateway}
                      onValueChange={(value) =>
                        actions.update(index, {
                          rssi: normalizeRssiMagnitude(value),
                        })
                      }
                    />
                  </td>
                  <td>
                    <NumericInput
                      aria-label={`SNR reading ${readingNumber}`}
                      value={row.snr}
                      allowNegative
                      showSignToggle
                      maxLength={MAX_SIGNAL_LENGTH}
                      disabled={!gateway}
                      onValueChange={(snr) => actions.update(index, { snr })}
                    />
                  </td>
                  <td>
                    <Button
                      className="remove-reading"
                      aria-label={`Remove reading ${readingNumber}`}
                      onClick={(event) => {
                        if (event.detail === 0) {
                          pendingFocus.current = { itemId: item.id, kind: "remove", index };
                        }
                        actions.remove(index);
                      }}
                    >
                      ×
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Button
        id="add-reading"
        className="add-reading"
        aria-describedby={atReadingLimit ? "reading-limit-hint" : undefined}
        disabled={cannotAdd}
        onClick={() => {
          if (defaultGateway) addReading(defaultGateway.id);
        }}
      >
        {defaultGateway && available.length > 1
          ? `+ Add reading for ${defaultGateway.name.trim()}`
          : "+ Add gateway reading"}
      </Button>
      {readingHistory}
      {historyNotice}
      <p
        id={atReadingLimit ? "reading-limit-hint" : undefined}
        className="small muted signal-readings__help"
        hidden={showEmptyReadings}
      >
        {atReadingLimit
          ? `This point has ${MAX_READINGS_PER_POINT} readings. Remove a reading to add another.`
          : "You can record the same gateway more than once."}
      </p>
    </div>
  );
}
