import { useCallback, useState } from "react";
import type { Annotation } from "../domain/types";
import type { PanelName, Tool } from "../types/editor";
type GatewayReturn =
  | { kind: "placing" | "choosing"; pointId: string }
  | { kind: "editing"; pointId: string; gatewayId: string };

export default function useEditorState() {
  const [panel, setPanel] = useState<PanelName | null>(null),
    [hidden, setHidden] = useState(false),
    [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>("select"),
    [color, setColor] = useState("#d8322a"),
    [size, setSize] = useState(2.6),
    [includeTable, setIncludeTable] = useState(true);
  const [gatewayReturn, setGatewayReturn] = useState<GatewayReturn | null>(null);
  const close = useCallback(() => {
    setGatewayReturn(null);
    setPanel(null);
  }, []);
  const select = useCallback((id: string | null, open = false) => {
    setGatewayReturn(null);
    setSelectedId(id);
    setPanel(open ? "details" : null);
  }, []);
  const added = useCallback((annotation: Annotation) => {
    setGatewayReturn((origin) =>
      origin?.kind === "placing" && annotation.type === "gateway"
        ? { kind: "editing", pointId: origin.pointId, gatewayId: annotation.id }
        : null,
    );
    setSelectedId(annotation.id);
    setPanel(
      annotation.type === "text" || annotation.type === "gateway"
        ? "details"
        : null,
    );
  }, []);
  const imported = useCallback(() => {
    setGatewayReturn(null);
    setSelectedId(null);
    setPanel(null);
    setTool("select");
  }, []);
  const toggle = (name: PanelName) => {
    setGatewayReturn(null);
    setPanel((current) => (current === name ? null : name));
  };
  function startGatewayFrom(pointId: string, gatewayId: string | null = null) {
    if (gatewayId !== null) {
      setSelectedId(gatewayId);
      setPanel("details");
      setTool("select");
    } else {
      setPanel(null);
      setTool("gateway");
    }
    setGatewayReturn(gatewayId === null
      ? { kind: "placing", pointId }
      : { kind: "editing", pointId, gatewayId });
  }
  function openGatewayListFrom(pointId: string) {
    setGatewayReturn({ kind: "choosing", pointId });
    setPanel("list");
  }
  return {
    panel,
    gatewayReturn,
    startGatewayFrom,
    openGatewayListFrom,
    hidden,
    selectedId,
    tool,
    color,
    size,
    includeTable,
    close,
    select,
    added,
    imported,
    toggle,
    setPanel,
    setHidden,
    setSelectedId,
    setTool,
    setColor,
    setSize,
    setIncludeTable,
  };
}
