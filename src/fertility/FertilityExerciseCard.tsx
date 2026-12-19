import { useEffect, useState } from 'react';
import {
  Check,
  MessageSquare,
  Minus,
  Play,
  PlayCircle,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import { UnitPreference } from '../types';
import { playTimerChime } from '../utils/sound';
import {
  FertilityExerciseLog,
  FertilityExerciseTemplate,
  FertilitySetLog,
} from './types';

interface FertilityExerciseCardProps {
  template: FertilityExerciseTemplate;
  log: FertilityExerciseLog;
  unit: UnitPreference;
  soundEnabled: boolean;
  onChangeSets: (sets: FertilitySetLog[]) => void;
  onChangeNote: (note: string) => void;
}

function parseNumericInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  if (Number.isNaN(n) || n < 0) return null;
  return n;
}

function extractFirstNumber(range: string, fallback: number): number {
  const m = range.match(/(\d+)/);
  return m ? Number(m[1]) : fallback;
}

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function FertilityExerciseCard({
  template,
  log,
  unit,
  soundEnabled,
  onChangeSets,
  onChangeNote,
}: FertilityExerciseCardProps) {
  const [showNote, setShowNote] = useState(() => Boolean(log.note?.trim()));

  // Inline timer state for timed exercises
  const [runningIdx, setRunningIdx] = useState<number | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [initialSec, setInitialSec] = useState<number>(0);

  const isTimedExercise =
    template.trackingMode === 'timed_sec' ||
    template.trackingMode === 'duration_min';

  const completedCount = log.sets.filter((s) => s.completed).length;
  const isAllDone = log.sets.length > 0 && completedCount >= log.sets.length;
  const weightStep = unit === 'kg' ? 2.5 : 5;

  useEffect(() => {
    if (runningIdx === null) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          if (soundEnabled) playTimerChime();
          // Auto-complete set when countdown hits 0
          const finishedIdx = runningIdx;
          setRunningIdx(null);
          const next = log.sets.map((s, i) => {
            if (i !== finishedIdx) return s;
            if (template.trackingMode === 'timed_sec') {
              return { ...s, seconds: initialSec, completed: true };
            }
            return {
              ...s,
              minutes: Math.max(1, Math.round(initialSec / 60)),
              completed: true,
            };
          });
          onChangeSets(next);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    runningIdx,
    initialSec,
    log.sets,
    onChangeSets,
    soundEnabled,
    template.trackingMode,
  ]);

  const updateSet = (idx: number, patch: Partial<FertilitySetLog>) => {
    const next = log.sets.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    onChangeSets(next);
  };

  const adjustField = (
    idx: number,
    field: 'weight' | 'reps' | 'seconds' | 'minutes' | 'rounds',
    delta: number
  ) => {
    const current = log.sets[idx]?.[field] ?? 0;
    const nextVal = Math.max(0, Math.round((current + delta) * 10) / 10);
    updateSet(idx, { [field]: nextVal });
  };

  const handleToggleStartStopTimer = (idx: number) => {
    const set = log.sets[idx];
    if (runningIdx === idx) {
      // Stop timer and mark set as completed
      const elapsed = Math.max(1, initialSec - remainingSec);
      setRunningIdx(null);
      if (template.trackingMode === 'timed_sec') {
        updateSet(idx, {
          seconds: set.seconds ?? elapsed,
          completed: true,
        });
      } else {
        const minsDone =
          set.minutes ?? Math.max(1, Math.round(elapsed / 60));
        updateSet(idx, {
          minutes: minsDone,
          completed: true,
        });
      }
      return;
    }

    // Start timer for this set
    const totalSec =
      template.trackingMode === 'timed_sec'
        ? Math.max(
            1,
            set.seconds ?? extractFirstNumber(template.targetRange, 30)
          )
        : Math.max(
            60,
            (set.minutes ?? extractFirstNumber(template.targetRange, 5)) * 60
          );

    setInitialSec(totalSec);
    setRemainingSec(totalSec);
    setRunningIdx(idx);
  };

  const handleToggleDone = (idx: number) => {
    const current = log.sets[idx];
    const nextDone = !current.completed;
    const patch: Partial<FertilitySetLog> = { completed: nextDone };

    if (runningIdx === idx && nextDone) {
      setRunningIdx(null);
    }

    if (nextDone) {
      if (
        (template.trackingMode === 'reps' ||
          template.trackingMode === 'weight_reps') &&
        current.reps == null
      ) {
        patch.reps = extractFirstNumber(template.targetRange, 10);
      } else if (
        template.trackingMode === 'timed_sec' &&
        current.seconds == null
      ) {
        patch.seconds = extractFirstNumber(template.targetRange, 30);
      } else if (
        template.trackingMode === 'duration_min' &&
        current.minutes == null
      ) {
        patch.minutes = extractFirstNumber(template.targetRange, 10);
      } else if (
        template.trackingMode === 'rounds' &&
        current.rounds == null
      ) {
        patch.rounds = extractFirstNumber(template.targetRange, 5);
      }
    }

    updateSet(idx, patch);
  };

  const handleAddSet = () => {
    const last = log.sets[log.sets.length - 1];
    const newId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    onChangeSets([
      ...log.sets,
      {
        id: newId,
        weight: last?.weight ?? null,
        reps: last?.reps ?? null,
        seconds: last?.seconds ?? null,
        minutes: last?.minutes ?? null,
        rounds: last?.rounds ?? null,
        completed: false,
      },
    ]);
  };

  const handleRemoveSet = (idx: number) => {
    if (log.sets.length <= 1) return;
    if (runningIdx === idx) setRunningIdx(null);
    onChangeSets(log.sets.filter((_, i) => i !== idx));
  };

  return (
    <article
      className={`exercise-card ${isAllDone ? 'is-completed' : ''}`}
      aria-labelledby={`f-ex-title-${template.id}`}
    >
      <div className="exercise-card__header">
        <div className="exercise-card__title-wrap">
          <div className="exercise-card__badges">
            <span className="badge badge-target">
              {template.targetSets > 1
                ? `${template.targetSets} × ${template.targetRange}`
                : template.targetRange}
            </span>
            {template.perSide && (
              <span className="badge badge-muted">Per side</span>
            )}
            {template.optional && (
              <span className="badge badge-optional">Optional</span>
            )}
            <span
              className={`badge ${
                isAllDone ? 'badge-success' : 'badge-progress'
              }`}
            >
              {completedCount}/{log.sets.length} done
            </span>
          </div>

          <div className="exercise-card__title-row">
            <h3 id={`f-ex-title-${template.id}`} className="exercise-card__title">
              {template.name}
            </h3>
            {template.videoUrl && (
              <a
                href={template.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="video-icon-link"
                aria-label={`Watch tutorial video for ${template.name}`}
              >
                <PlayCircle size={20} aria-hidden="true" />
              </a>
            )}
          </div>

          {template.cue && (
            <p className="exercise-card__cue">{template.cue}</p>
          )}
        </div>

        <div className="exercise-card__actions">
          <button
            type="button"
            className="btn-ghost-sm"
            onClick={() => setShowNote((v) => !v)}
            aria-expanded={showNote}
            aria-label={`Notes for ${template.name}`}
          >
            <MessageSquare size={15} aria-hidden="true" />
            <span>Note</span>
          </button>
        </div>
      </div>

      <div className="sets-list">
        {log.sets.map((set, idx) => {
          const setNum = idx + 1;
          const targetDefault = extractFirstNumber(template.targetRange, 10);
          const isRunning = runningIdx === idx;

          return (
            <div
              key={set.id}
              className={`set-row ${set.completed ? 'is-done' : ''}`}
            >
              <span className="set-row__num" aria-hidden="true">
                #{setNum}
              </span>

              {template.trackingMode === 'weight_reps' && (
                <div className="stepper-field stepper-field--weight">
                  <label
                    htmlFor={`${template.id}-w-${idx}`}
                    className="stepper-field__label"
                  >
                    Weight ({unit})
                  </label>
                  <div className="stepper-field__control">
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => adjustField(idx, 'weight', -weightStep)}
                      aria-label={`Decrease set ${setNum} weight by ${weightStep} ${unit}`}
                    >
                      <Minus size={14} aria-hidden="true" />
                    </button>
                    <input
                      id={`${template.id}-w-${idx}`}
                      type="text"
                      inputMode="decimal"
                      enterKeyHint="next"
                      placeholder="BW / 0"
                      value={set.weight == null ? '' : String(set.weight)}
                      onChange={(e) =>
                        updateSet(idx, {
                          weight: parseNumericInput(e.target.value),
                        })
                      }
                      className="num-input"
                    />
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => adjustField(idx, 'weight', weightStep)}
                      aria-label={`Increase set ${setNum} weight by ${weightStep} ${unit}`}
                    >
                      <Plus size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {(template.trackingMode === 'reps' ||
                template.trackingMode === 'weight_reps') && (
                <div className="stepper-field">
                  <label
                    htmlFor={`${template.id}-r-${idx}`}
                    className="stepper-field__label"
                  >
                    {template.perSide ? 'Reps / side' : 'Reps'}
                  </label>
                  <div className="stepper-field__control">
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => adjustField(idx, 'reps', -1)}
                      aria-label={`Decrease set ${setNum} reps by 1`}
                    >
                      <Minus size={14} aria-hidden="true" />
                    </button>
                    <input
                      id={`${template.id}-r-${idx}`}
                      type="text"
                      inputMode="numeric"
                      enterKeyHint="done"
                      placeholder={String(targetDefault)}
                      value={set.reps == null ? '' : String(set.reps)}
                      onChange={(e) =>
                        updateSet(idx, {
                          reps: parseNumericInput(e.target.value),
                        })
                      }
                      className="num-input"
                    />
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => adjustField(idx, 'reps', 1)}
                      aria-label={`Increase set ${setNum} reps by 1`}
                    >
                      <Plus size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {template.trackingMode === 'timed_sec' && (
                <div className="stepper-field stepper-field--wide">
                  <label
                    htmlFor={`${template.id}-s-${idx}`}
                    className="stepper-field__label"
                  >
                    {template.perSide ? 'Seconds / side' : 'Seconds'}
                  </label>
                  <div className="stepper-field__control">
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => adjustField(idx, 'seconds', -5)}
                      aria-label={`Decrease set ${setNum} seconds by 5`}
                    >
                      <Minus size={14} aria-hidden="true" />
                    </button>
                    <input
                      id={`${template.id}-s-${idx}`}
                      type="text"
                      inputMode="numeric"
                      enterKeyHint="done"
                      placeholder={String(targetDefault)}
                      value={set.seconds == null ? '' : String(set.seconds)}
                      onChange={(e) =>
                        updateSet(idx, {
                          seconds: parseNumericInput(e.target.value),
                        })
                      }
                      className="num-input"
                    />
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => adjustField(idx, 'seconds', 5)}
                      aria-label={`Increase set ${setNum} seconds by 5`}
                    >
                      <Plus size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {template.trackingMode === 'duration_min' && (
                <div className="stepper-field stepper-field--wide">
                  <label
                    htmlFor={`${template.id}-m-${idx}`}
                    className="stepper-field__label"
                  >
                    Minutes
                  </label>
                  <div className="stepper-field__control">
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => adjustField(idx, 'minutes', -1)}
                      aria-label="Decrease duration by 1 minute"
                    >
                      <Minus size={14} aria-hidden="true" />
                    </button>
                    <input
                      id={`${template.id}-m-${idx}`}
                      type="text"
                      inputMode="numeric"
                      enterKeyHint="done"
                      placeholder={String(targetDefault)}
                      value={set.minutes == null ? '' : String(set.minutes)}
                      onChange={(e) =>
                        updateSet(idx, {
                          minutes: parseNumericInput(e.target.value),
                        })
                      }
                      className="num-input"
                    />
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => adjustField(idx, 'minutes', 1)}
                      aria-label="Increase duration by 1 minute"
                    >
                      <Plus size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {template.trackingMode === 'rounds' && (
                <div className="stepper-field stepper-field--wide">
                  <label
                    htmlFor={`${template.id}-rnd-${idx}`}
                    className="stepper-field__label"
                  >
                    Rounds
                  </label>
                  <div className="stepper-field__control">
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => adjustField(idx, 'rounds', -1)}
                      aria-label="Decrease rounds by 1"
                    >
                      <Minus size={14} aria-hidden="true" />
                    </button>
                    <input
                      id={`${template.id}-rnd-${idx}`}
                      type="text"
                      inputMode="numeric"
                      enterKeyHint="done"
                      placeholder={String(targetDefault)}
                      value={set.rounds == null ? '' : String(set.rounds)}
                      onChange={(e) =>
                        updateSet(idx, {
                          rounds: parseNumericInput(e.target.value),
                        })
                      }
                      className="num-input"
                    />
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => adjustField(idx, 'rounds', 1)}
                      aria-label="Increase rounds by 1"
                    >
                      <Plus size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              <div className="set-row__end-actions">
                {isTimedExercise && (
                  <button
                    type="button"
                    className={`timer-toggle-btn ${
                      isRunning ? 'is-running' : ''
                    }`}
                    aria-pressed={isRunning}
                    onClick={() => handleToggleStartStopTimer(idx)}
                  >
                    {isRunning ? (
                      <>
                        <Square size={15} aria-hidden="true" />
                        <span>Stop · {formatClock(remainingSec)}</span>
                      </>
                    ) : (
                      <>
                        <Play size={15} aria-hidden="true" />
                        <span>Start</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  className={`set-done-btn ${set.completed ? 'is-done' : ''}`}
                  aria-pressed={set.completed}
                  onClick={() => handleToggleDone(idx)}
                  aria-label={`Mark set ${setNum} of ${template.name} as ${
                    set.completed ? 'not done' : 'done'
                  }`}
                >
                  <Check size={18} aria-hidden="true" />
                  <span className="set-done-btn__text">
                    {set.completed ? 'Done' : 'Log'}
                  </span>
                </button>

                {log.sets.length > 1 && (
                  <button
                    type="button"
                    className="btn-remove-set"
                    onClick={() => handleRemoveSet(idx)}
                    aria-label={`Remove set ${setNum} from ${template.name}`}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="exercise-card__footer">
        <button type="button" className="btn-add-set" onClick={handleAddSet}>
          <Plus size={15} aria-hidden="true" />
          <span>Add set</span>
        </button>
      </div>

      {showNote && (
        <div className="exercise-card__note">
          <label
            htmlFor={`${template.id}-note`}
            className="exercise-card__note-label"
          >
            Exercise note
          </label>
          <input
            id={`${template.id}-note`}
            type="text"
            value={log.note ?? ''}
            onChange={(e) => onChangeNote(e.target.value)}
            placeholder="How it felt, energy level, band/bottle weight..."
            className="text-input"
          />
        </div>
      )}
    </article>
  );
}
