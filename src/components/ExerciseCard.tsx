import { useState } from 'react';
import {
  Check,
  Copy,
  History,
  MessageSquare,
  Minus,
  Plus,
  Timer,
  Trash2,
} from 'lucide-react';
import {
  ExerciseSessionLog,
  ExerciseTemplate,
  SetLog,
  UnitPreference,
} from '../types';
import { formatSetSummary } from '../utils/workoutHelpers';

const REP_PRESETS = [5, 10, 15, 20, 25] as const;

interface ExerciseCardProps {
  template: ExerciseTemplate;
  log: ExerciseSessionLog;
  unit: UnitPreference;
  previous?: {
    date: string;
    unit: UnitPreference;
    log: ExerciseSessionLog;
  } | null;
  onChangeSets: (sets: SetLog[], triggerRest?: boolean) => void;
  onChangeNote: (note: string) => void;
  onStartTimer: (seconds: number, label: string) => void;
  onOpenHistory: (exerciseId: string) => void;
}

function parseNumericInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  if (Number.isNaN(n) || n < 0) return null;
  return n;
}

export function ExerciseCard({
  template,
  log,
  unit,
  previous,
  onChangeSets,
  onChangeNote,
  onStartTimer,
  onOpenHistory,
}: ExerciseCardProps) {
  const [showNote, setShowNote] = useState(() => Boolean(log.note?.trim()));

  const completedCount = log.sets.filter((s) => s.completed).length;
  const isAllDone =
    log.sets.length > 0 && completedCount >= log.sets.length;

  const weightStep = unit === 'kg' ? 2.5 : 5;

  const updateSet = (
    idx: number,
    patch: Partial<SetLog>,
    triggerRest = false
  ) => {
    const next = log.sets.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    onChangeSets(next, triggerRest);
  };

  const adjustNumber = (
    idx: number,
    field: 'weight' | 'seconds' | 'minutes',
    delta: number
  ) => {
    const current = log.sets[idx]?.[field] ?? 0;
    const nextVal = Math.max(0, Math.round((current + delta) * 10) / 10);
    updateSet(idx, { [field]: nextVal });
  };

  const handleToggleDone = (idx: number) => {
    const current = log.sets[idx];
    const nextDone = !current.completed;
    const patch: Partial<SetLog> = { completed: nextDone };

    // Auto-fill from previous session set if user taps Done with empty values
    if (nextDone && previous) {
      const prevSet =
        previous.log.sets[idx] ??
        previous.log.sets[previous.log.sets.length - 1];
      if (prevSet) {
        if (template.trackingMode === 'weight_reps') {
          if (current.reps == null && !current.tillFailure) {
            if (prevSet.tillFailure) {
              patch.tillFailure = true;
              patch.reps = null;
            } else if (prevSet.reps != null) {
              patch.reps = prevSet.reps;
              patch.tillFailure = false;
            }
          }
          if (current.weight == null && prevSet.weight != null) {
            patch.weight = prevSet.weight;
          }
        } else if (
          template.trackingMode === 'timed_sec' &&
          current.seconds == null &&
          prevSet.seconds != null
        ) {
          patch.seconds = prevSet.seconds;
        } else if (
          template.trackingMode === 'duration_min' &&
          current.minutes == null &&
          prevSet.minutes != null
        ) {
          patch.minutes = prevSet.minutes;
        }
      }
    }

    updateSet(idx, patch, nextDone);
  };

  const handleAddSet = () => {
    const last = log.sets[log.sets.length - 1];
    const newId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const newSet: SetLog = {
      id: newId,
      weight: last?.weight ?? template.defaultWeight ?? null,
      reps: last?.reps ?? null,
      tillFailure: last?.tillFailure ?? false,
      seconds: last?.seconds ?? null,
      minutes: last?.minutes ?? null,
      completed: false,
    };
    onChangeSets([...log.sets, newSet]);
  };

  const handleRemoveSet = (idx: number) => {
    if (log.sets.length <= 1) return;
    onChangeSets(log.sets.filter((_, i) => i !== idx));
  };

  const handleCopyPrevious = () => {
    if (!previous) return;
    const copied = previous.log.sets.map((s) => ({
      ...s,
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      completed: false,
    }));
    onChangeSets(copied);
  };

  const getSuggestedTimerSeconds = () => {
    const match = template.targetRange.match(/(\d+)/);
    return match ? Number(match[1]) : 30;
  };

  return (
    <article
      className={`exercise-card ${isAllDone ? 'is-completed' : ''}`}
      aria-labelledby={`ex-title-${template.id}`}
    >
      <div className="exercise-card__header">
        <div className="exercise-card__title-wrap">
          <div className="exercise-card__badges">
            <span className="badge badge-target">
              {template.targetSets} {template.targetSets === 1 ? 'set' : 'sets'} ×{' '}
              {template.targetRange}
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

          <h3 id={`ex-title-${template.id}`} className="exercise-card__title">
            {template.name}
          </h3>

          {template.cue && (
            <p className="exercise-card__cue">{template.cue}</p>
          )}
        </div>

        <div className="exercise-card__actions">
          {template.trackingMode === 'timed_sec' && (
            <button
              type="button"
              className="btn-ghost-sm"
              onClick={() =>
                onStartTimer(getSuggestedTimerSeconds(), template.name)
              }
              aria-label={`Start ${getSuggestedTimerSeconds()} second hold timer for ${template.name}`}
            >
              <Timer size={15} aria-hidden="true" />
              <span>Timer</span>
            </button>
          )}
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
          <button
            type="button"
            className="btn-ghost-sm"
            onClick={() => onOpenHistory(template.id)}
            aria-label={`View history for ${template.name}`}
          >
            <History size={15} aria-hidden="true" />
            <span>History</span>
          </button>
        </div>
      </div>

      {previous && (
        <div className="exercise-card__prev">
          <span className="exercise-card__prev-text">
            <strong>Last ({previous.date}):</strong>{' '}
            {formatSetSummary(previous.log, previous.unit)}
          </span>
          <button
            type="button"
            className="btn-chip"
            onClick={handleCopyPrevious}
            aria-label={`Copy last weights and reps for ${template.name}`}
          >
            <Copy size={13} aria-hidden="true" />
            <span>Copy Last</span>
          </button>
        </div>
      )}

      <div className="sets-list">
        {log.sets.map((set, idx) => {
          const prevSet = previous?.log.sets[idx];
          const setNum = idx + 1;
          const isCustomReps =
            !set.tillFailure &&
            set.reps != null &&
            !(REP_PRESETS as readonly number[]).includes(set.reps);

          return (
            <div
              key={set.id}
              className={`set-row ${set.completed ? 'is-done' : ''}`}
            >
              <span className="set-row__num" aria-hidden="true">
                #{setNum}
              </span>

              {template.trackingMode === 'weight_reps' && (
                <>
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
                        onClick={() => adjustNumber(idx, 'weight', -weightStep)}
                        aria-label={`Decrease set ${setNum} weight by ${weightStep} ${unit}`}
                      >
                        <Minus size={14} aria-hidden="true" />
                      </button>
                      <input
                        id={`${template.id}-w-${idx}`}
                        type="text"
                        inputMode="decimal"
                        enterKeyHint="done"
                        placeholder={
                          prevSet?.weight != null
                            ? String(prevSet.weight)
                            : 'BW / 0'
                        }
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
                        onClick={() => adjustNumber(idx, 'weight', weightStep)}
                        aria-label={`Increase set ${setNum} weight by ${weightStep} ${unit}`}
                      >
                        <Plus size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="rep-presets-field">
                    <span
                      id={`${template.id}-rep-lbl-${idx}`}
                      className="stepper-field__label"
                    >
                      {template.perSide ? 'Reps / side' : 'Reps'}
                      {isCustomReps ? ` (${set.reps})` : ''}
                    </span>
                    <div
                      className="rep-presets-group"
                      role="group"
                      aria-labelledby={`${template.id}-rep-lbl-${idx}`}
                    >
                      {REP_PRESETS.map((val) => {
                        const selected = !set.tillFailure && set.reps === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            className={`rep-btn ${selected ? 'is-selected' : ''}`}
                            aria-pressed={selected}
                            onClick={() =>
                              updateSet(idx, {
                                reps: val,
                                tillFailure: false,
                              })
                            }
                          >
                            {val}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        className={`rep-btn rep-btn--failure ${
                          set.tillFailure ? 'is-selected' : ''
                        }`}
                        aria-pressed={Boolean(set.tillFailure)}
                        onClick={() =>
                          updateSet(idx, {
                            reps: null,
                            tillFailure: true,
                          })
                        }
                      >
                        Till failure
                      </button>
                    </div>
                  </div>
                </>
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
                      onClick={() => adjustNumber(idx, 'seconds', -5)}
                      aria-label={`Decrease set ${setNum} duration by 5 seconds`}
                    >
                      <Minus size={14} aria-hidden="true" />
                    </button>
                    <input
                      id={`${template.id}-s-${idx}`}
                      type="text"
                      inputMode="numeric"
                      enterKeyHint="done"
                      placeholder={
                        prevSet?.seconds != null ? String(prevSet.seconds) : '30'
                      }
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
                      onClick={() => adjustNumber(idx, 'seconds', 5)}
                      aria-label={`Increase set ${setNum} duration by 5 seconds`}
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
                      onClick={() => adjustNumber(idx, 'minutes', -5)}
                      aria-label="Decrease duration by 5 minutes"
                    >
                      <Minus size={14} aria-hidden="true" />
                    </button>
                    <input
                      id={`${template.id}-m-${idx}`}
                      type="text"
                      inputMode="numeric"
                      enterKeyHint="done"
                      placeholder={
                        prevSet?.minutes != null ? String(prevSet.minutes) : '20'
                      }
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
                      onClick={() => adjustNumber(idx, 'minutes', 5)}
                      aria-label="Increase duration by 5 minutes"
                    >
                      <Plus size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              <div className="set-row__end-actions">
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
        <button
          type="button"
          className="btn-add-set"
          onClick={handleAddSet}
        >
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
            Exercise note (band color, RPE, form cue)
          </label>
          <input
            id={`${template.id}-note`}
            type="text"
            value={log.note ?? ''}
            onChange={(e) => onChangeNote(e.target.value)}
            placeholder="e.g. Green band assisted, felt strong"
            className="text-input"
          />
        </div>
      )}
    </article>
  );
}
