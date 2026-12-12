import type { ToastMessage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Icon } from "./icons";

export function Toasts({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}) {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          className={cn("toast", toast.tone && `is-${toast.tone}`)}
          onClick={() => onDismiss(toast.id)}
        >
          <span className="toast-ico">
            <Icon
              name={toast.tone === "warn" ? "alert" : toast.tone === "success" ? "check" : "info"}
              size={15}
            />
          </span>
          <span>{toast.text}</span>
        </button>
      ))}
    </div>
  );
}
