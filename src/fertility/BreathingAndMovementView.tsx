import { useState } from 'react';
import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  RotateCcw,
  Timer,
  Wind,
} from 'lucide-react';
import {
  MORNING_BREATHING_EXERCISES,
  WORKDAY_MOVEMENT_ITEMS,
} from './fertilityPlan';
import { formatReadableDate } from '../utils/workoutHelpers';

interface BreathingAndMovementViewProps {
  selectedDate: string;
  breathingDone: Record<string, boolean>;
  workdayCounts: Record<string, number>;
  onToggleBreathing: (id: string) => void;
  onIncrementWorkday: (id: string, delta: number) => void;
  onStartTimer: (seconds: number, label: string) => void;
}

export function BreathingAndMovementView({
  selectedDate,
  breathingDone,
  workdayCounts,
  onToggleBreathing,
  onIncrementWorkday,
  onStartTimer,
}: BreathingAndMovementViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>('bhramari');

  const doneCount = MORNING_BREATHING_EXERCISES.filter(
    (b) => breathingDone[b.id]
  ).length;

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

            return (
              <article
                key={item.id}
                className={`breathing-card ${isDone ? 'is-completed' : ''}`}
              >
                <div className="breathing-card__top">
                  <div className="breathing-card__info">
                    <span className="badge badge-target">{item.target}</span>
                    <h3 className="breathing-card__title">{item.name}</h3>
                    <p className="breathing-card__sub">{item.subtitle}</p>
                  </div>

                  <div className="breathing-card__actions">
                    <button
                      type="button"
                      className="btn-ghost-sm"
                      onClick={() =>
                        onStartTimer(item.suggestedSeconds, item.name)
                      }
                      aria-label={`Start ${Math.round(
                        item.suggestedSeconds / 60
                      )} minute timer for ${item.name}`}
                    >
                      <Timer size={15} aria-hidden="true" />
                      <span>{Math.round(item.suggestedSeconds / 60)}m</span>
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
