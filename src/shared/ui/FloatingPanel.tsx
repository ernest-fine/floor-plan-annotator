import Button from "./Button";
import type { ReactNode, Ref } from "react";
interface PanelProps {
  id: string;
  className: string;
  title: string;
  headingRef?: Ref<HTMLHeadingElement>;
  closeLabel: string;
  onClose: (fromKeyboard: boolean) => void;
  actions?: ReactNode;
  children: ReactNode;
}
export default function FloatingPanel({
  id,
  className,
  title,
  headingRef,
  closeLabel,
  onClose,
  actions,
  children,
}: PanelProps) {
  return (
    <section
      id={id}
      className={"floating-panel " + className}
      aria-labelledby={id + "-title"}
    >
      <div className="panel-heading">
        <h2 id={id + "-title"} ref={headingRef} tabIndex={headingRef ? -1 : undefined}>
          {title}
        </h2>
        <div className="row">
          {actions}
          <Button
            className="close-panel"
            aria-label={"Close " + closeLabel}
            onClick={(event) => onClose(event.detail === 0)}
          >
            Close
          </Button>
        </div>
      </div>
      {children}
    </section>
  );
}
