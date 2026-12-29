import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";

export default function ProfileAction({ as: Component = "button", title, children, ...props }) {
  const tooltipId = useId();
  const [position, setPosition] = useState(null);

  const show = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const width = Math.min(240, window.innerWidth - 24);
    setPosition({
      width,
      left: Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 12)),
      top: rect.top < 100 ? rect.bottom + 8 : rect.top - 8,
      transform: rect.top < 100 ? undefined : "translateY(-100%)",
    });
  };

  useEffect(() => {
    if (!position) return;
    const hide = () => setPosition(null);
    const onKey = (event) => { if (event.key === "Escape") hide(); };
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      window.removeEventListener("keydown", onKey);
    };
  }, [position]);

  return (
    <>
      <Component
        {...props}
        aria-label={title}
        aria-describedby={position ? tooltipId : undefined}
        onMouseEnter={show}
        onMouseLeave={() => setPosition(null)}
        onFocus={show}
        onBlur={() => setPosition(null)}
        onClick={(event) => { setPosition(null); props.onClick?.(event); }}
      >
        {children}
      </Component>
      {position && createPortal(
        <span id={tooltipId} role="tooltip" className="pf-action-tooltip" style={position}>{title}</span>,
        document.body,
      )}
    </>
  );
}
