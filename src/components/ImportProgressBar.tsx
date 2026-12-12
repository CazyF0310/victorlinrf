import { Icon } from "./icons";

export interface ImportProgress {
  phase: "working" | "done";
  done: number;
  total: number;
  message: string;
}

export function ImportProgressBar({ progress }: { progress: ImportProgress }) {
  const percent =
    progress.phase === "done"
      ? 100
      : progress.total > 0
        ? Math.min(99, Math.round((progress.done / progress.total) * 100))
        : 0;

  return (
    <div className={`import-progress is-${progress.phase}`}>
      <span className="import-progress-message">
        <Icon name={progress.phase === "done" ? "check" : "upload"} size={12} />
        <span>{progress.message}</span>
      </span>
      <span className="import-progress-track" aria-hidden="true">
        <span className="import-progress-fill" style={{ width: `${percent}%` }} />
      </span>
      <span className="import-progress-percent">{percent}%</span>
    </div>
  );
}
