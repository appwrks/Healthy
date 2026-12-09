import { Pause, Play, Plus, RotateCcw, Timer, X } from 'lucide-react';

interface RestTimerBarProps {
  remaining: number;
  total: number;
  running: boolean;
  visible: boolean;
  label: string;
  onToggleRun: () => void;
  onAddSeconds: (delta: number) => void;
  onReset: (seconds: number) => void;
  onClose: () => void;
}

export function RestTimerBar({
  remaining,
  total,
  running,
  visible,
  label,
  onToggleRun,
  onAddSeconds,
  onReset,
  onClose,
}: RestTimerBarProps) {
  if (!visible) return null;

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const formatted = `${mins}:${String(secs).padStart(2, '0')}`;
  const isFinished = remaining === 0;
  const pct = total > 0 ? Math.max(0, Math.min(100, (remaining / total) * 100)) : 0;

  return (
    <aside className="rest-bar" aria-label="Rest timer">
      <div className="rest-bar__inner">
        <div className="rest-bar__progress" aria-hidden="true">
          <div
            className="rest-bar__progress-fill"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="rest-bar__row">
          <div className="rest-bar__info">
            <Timer size={18} aria-hidden="true" />
            <div>
              <span className="rest-bar__label">{label}</span>
              <span
                className={`rest-bar__time ${isFinished ? 'is-done' : ''}`}
                role="status"
                aria-live="off"
              >
                {isFinished ? 'Done!' : formatted}
              </span>
            </div>
          </div>

          <div className="rest-bar__controls">
            <button
              type="button"
              className="btn-chip"
              onClick={() => onReset(60)}
              aria-label="Set timer to 60 seconds"
            >
              60s
            </button>
            <button
              type="button"
              className="btn-chip"
              onClick={() => onReset(90)}
              aria-label="Set timer to 90 seconds"
            >
              90s
            </button>
            <button
              type="button"
              className="btn-chip"
              onClick={() => onReset(120)}
              aria-label="Set timer to 120 seconds"
            >
              120s
            </button>
            <button
              type="button"
              className="btn-icon-sm"
              onClick={() => onAddSeconds(15)}
              aria-label="Add 15 seconds"
            >
              <Plus size={16} aria-hidden="true" />
              <span>15s</span>
            </button>
            <button
              type="button"
              className="btn-icon-sm btn-primary-sm"
              onClick={onToggleRun}
              aria-label={running ? 'Pause timer' : 'Start timer'}
            >
              {running ? (
                <Pause size={16} aria-hidden="true" />
              ) : (
                <Play size={16} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className="btn-icon-sm"
              onClick={() => onReset(total || 90)}
              aria-label="Restart timer"
            >
              <RotateCcw size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn-icon-sm"
              onClick={onClose}
              aria-label="Dismiss timer"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
