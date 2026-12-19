import { useEffect, useState } from 'react';
import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Play,
  PlayCircle,
  Plus,
  RotateCcw,
  Square,
  Wind,
} from 'lucide-react';
import { playTimerChime } from '../utils/sound';
import { formatReadableDate } from '../utils/workoutHelpers';
import {
  MORNING_BREATHING_EXERCISES,
  WORKDAY_MOVEMENT_ITEMS,
} from './fertilityPlan';

interface BreathingAndMovementViewProps {
  selectedDate: string;
  breathingDone: Record<string, boolean>;
  workdayCounts: Record<string, number>;
  soundEnabled: boolean;
  onToggleBreathing: (id: string) => void;
  onMarkBreathingDone: (id: string) => void;
  onIncrementWorkday: (id: string, delta: number) => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function BreathingAndMovementView({
  selectedDate,
  breathingDone,
  workdayCounts,
  soundEnabled,
  onToggleBreathing,
  onMarkBreathingDone,
  onIncrementWorkday,
}: BreathingAndMovementViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>('bhramari');
  const [runningId, setRunningId] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState(0);

  const doneCount = MORNING_BREATHING_EXERCISES.filter(
    (b) => breathingDone[b.id]
  ).length;

  useEffect(() => {
    if (!runningId) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          if (soundEnabled) playTimerChime();
          const finishedId = runningId;
          setRunningId(null);
          onMarkBreathingDone(finishedId);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [runningId, soundEnabled, onMarkBreathingDone]);

  const handleToggleStartStop = (id: string, suggestedSeconds: number) => {
    if (runningId === id) {
      setRunningId(null);
      onMarkBreathingDone(id);
      return;
    }
    setRemainingSec(suggestedSeconds);
    setRunningId(id);
  };

  return (
    <div className="fertility-extras">
      {/* Morning Breathing */}
      <section className="panel-card" aria-labelledby="breathing-heading">
        <div className="panel-card__head">
          <div>
            <h2 id="breathing-heading" className="panel-card__title">
              <Wind size={18} aria-hidden="true" />
              <span>Daily Morning Breathing</span>
            </h2>
            <p className="panel-card__subtitle">
              Done every morning irrespective of the workout day ·{' '}
              {formatReadableDate(selectedDate)}
            </p>
          </div>
          <span className="badge badge-progress">
            {doneCount}/{MORNING_BREATHING_EXERCISES.length} done
          </span>
        </div>

        <div className="breathing-list">
          {MORNING_BREATHING_EXERCISES.map((item) => {
            const isDone = Boolean(breathingDone[item.id]);
            const isExpanded = expandedId === item.id;
            const isRunning = runningId === item.id;

            return (
              <article
                key={item.id}
                className={`breathing-card ${isDone ? 'is-completed' : ''}`}
              >
                <div className="breathing-card__top">
                  <div className="breathing-card__info">
                    <span className="badge badge-target">{item.target}</span>
                    <div className="exercise-card__title-row">
                      <h3 className="breathing-card__title">{item.name}</h3>
                      {item.videoUrl && (
                        <a
                          href={item.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="video-icon-link"
                          aria-label={`Watch tutorial video for ${item.name}`}
                        >
                          <PlayCircle size={20} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                    <p className="breathing-card__sub">{item.subtitle}</p>
                  </div>

                  <div className="breathing-card__actions">
                    <button
                      type="button"
                      className={`timer-toggle-btn ${
                        isRunning ? 'is-running' : ''
                      }`}
                      aria-pressed={isRunning}
                      onClick={() =>
                        handleToggleStartStop(item.id, item.suggestedSeconds)
                      }
                    >
                      {isRunning ? (
                        <>
                          <Square size={15} aria-hidden="true" />
                          <span>Stop · {formatClock(remainingSec)}</span>
                        </>
                      ) : (
                        <>
                          <Play size={15} aria-hidden="true" />
                          <span>
                            Start ({Math.round(item.suggestedSeconds / 60)}m)
                          </span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      className={`set-done-btn ${isDone ? 'is-done' : ''}`}
                      aria-pressed={isDone}
                      onClick={() => onToggleBreathing(item.id)}
                    >
                      <Check size={17} aria-hidden="true" />
                      <span>{isDone ? 'Done' : 'Check'}</span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  className="steps-toggle-btn"
                  aria-expanded={isExpanded}
                  onClick={() =>
                    setExpandedId(isExpanded ? null : item.id)
                  }
                >
                  <span>
                    {isExpanded ? 'Hide instructions' : 'View step-by-step guide'}
                  </span>
                  {isExpanded ? (
                    <ChevronUp size={16} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={16} aria-hidden="true" />
                  )}
                </button>

                {isExpanded && (
                  <ol className="breathing-steps">
                    {item.steps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Workday Movement */}
      <section className="panel-card" aria-labelledby="workday-heading">
        <div className="panel-card__head">
          <div>
            <h2 id="workday-heading" className="panel-card__title">
              <Briefcase size={18} aria-hidden="true" />
              <span>Workday Movement</span>
            </h2>
            <p className="panel-card__subtitle">
              Quick desk &amp; sitting breaks to keep circulation moving on{' '}
              {formatReadableDate(selectedDate)}
            </p>
          </div>
        </div>

        <ul className="workday-list">
          {WORKDAY_MOVEMENT_ITEMS.map((item) => {
            const count = workdayCounts[item.id] ?? 0;
            return (
              <li
                key={item.id}
                className={`workday-item ${count > 0 ? 'is-active' : ''}`}
              >
                <div className="workday-item__info">
                  <strong>{item.name}</strong>
                  <p className="workday-item__detail">{item.detail}</p>
                </div>

                <div className="workday-item__controls">
                  {count > 0 && (
                    <button
                      type="button"
                      className="btn-icon-sm"
                      onClick={() => onIncrementWorkday(item.id, -count)}
                      aria-label={`Reset ${item.name} count`}
                    >
                      <RotateCcw size={14} aria-hidden="true" />
                    </button>
                  )}
                  <span className="workday-count" aria-live="polite">
                    {count}×
                  </span>
                  <button
                    type="button"
                    className="btn-chip btn-accent-chip"
                    onClick={() => onIncrementWorkday(item.id, 1)}
                    aria-label={`Log one ${item.name} break`}
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>Log</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
