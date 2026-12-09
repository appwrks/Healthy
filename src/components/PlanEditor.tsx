import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { DayId, DayPlan, ExerciseTemplate, TrackingMode } from '../types';

interface PlanEditorProps {
  plan: DayPlan[];
  onUpdatePlan: (nextPlan: DayPlan[]) => void;
  onResetPlan: () => void;
}

export function PlanEditor({
  plan,
  onUpdatePlan,
  onResetPlan,
}: PlanEditorProps) {
  const [selectedDayId, setSelectedDayId] = useState<DayId>('monday');
  const [confirmReset, setConfirmReset] = useState(false);

  const day = plan.find((d) => d.id === selectedDayId) ?? plan[0];

  const updateDay = (updater: (d: DayPlan) => DayPlan) => {
    onUpdatePlan(plan.map((d) => (d.id === day.id ? updater(d) : d)));
  };

  const updateExercise = (
    exId: string,
    patch: Partial<ExerciseTemplate>
  ) => {
    updateDay((d) => ({
      ...d,
      exercises: d.exercises.map((ex) =>
        ex.id === exId ? { ...ex, ...patch } : ex
      ),
    }));
  };

  const moveExercise = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= day.exercises.length) return;
    updateDay((d) => {
      const copy = [...d.exercises];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return { ...d, exercises: copy };
    });
  };

  const removeExercise = (exId: string) => {
    updateDay((d) => ({
      ...d,
      exercises: d.exercises.filter((ex) => ex.id !== exId),
    }));
  };

  const addExercise = () => {
    const newEx: ExerciseTemplate = {
      id: `custom-${Date.now()}`,
      name: 'New Exercise',
      targetSets: 3,
      targetRange: '10–12 reps',
      cue: '',
      trackingMode: 'weight_reps',
    };
    updateDay((d) => ({
      ...d,
      exercises: [...d.exercises, newEx],
    }));
  };

  return (
    <div className="plan-editor">
      <section className="panel-card" aria-labelledby="plan-editor-heading">
        <div className="panel-card__head">
          <div>
            <h2 id="plan-editor-heading" className="panel-card__title">
              Customize Rotation Program
            </h2>
            <p className="panel-card__subtitle">
              Edit exercises, set counts, target rep ranges, or coaching cues.
              Past workout history stays intact.
            </p>
          </div>

          <div>
            {confirmReset ? (
              <div className="confirm-row">
                <button
                  type="button"
                  className="btn-chip btn-danger-chip"
                  onClick={() => {
                    onResetPlan();
                    setConfirmReset(false);
                  }}
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  className="btn-chip"
                  onClick={() => setConfirmReset(false)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn-ghost-sm"
                onClick={() => setConfirmReset(true)}
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Reset Default Plan</span>
              </button>
            )}
          </div>
        </div>

        <div className="field-group">
          <label htmlFor="editor-day-select" className="field-label">
            Select Workout to Edit
          </label>
          <select
            id="editor-day-select"
            className="select-input"
            value={day.id}
            onChange={(e) => setSelectedDayId(e.target.value as DayId)}
          >
            {plan.map((d, idx) => (
              <option key={d.id} value={d.id}>
                Workout #{idx + 1}: {d.title} ({d.exercises.length} exercises)
              </option>
            ))}
          </select>
        </div>

        <div className="editor-day-meta">
          <div className="field-group">
            <label htmlFor="day-title-input" className="field-label">
              Workout Title
            </label>
            <input
              id="day-title-input"
              type="text"
              className="text-input"
              value={day.title}
              onChange={(e) => updateDay((d) => ({ ...d, title: e.target.value }))}
            />
          </div>
          <div className="field-group">
            <label htmlFor="day-subtitle-input" className="field-label">
              Focus Subtitle
            </label>
            <input
              id="day-subtitle-input"
              type="text"
              className="text-input"
              value={day.subtitle}
              onChange={(e) =>
                updateDay((d) => ({ ...d, subtitle: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="editor-list">
          {day.exercises.map((ex, idx) => (
            <div key={ex.id} className="editor-item">
              <div className="editor-item__top">
                <span className="editor-item__num">#{idx + 1}</span>
                <div className="editor-item__reorder">
                  <button
                    type="button"
                    className="btn-icon-sm"
                    disabled={idx === 0}
                    onClick={() => moveExercise(idx, -1)}
                    aria-label={`Move ${ex.name} up`}
                  >
                    <ArrowUp size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn-icon-sm"
                    disabled={idx === day.exercises.length - 1}
                    onClick={() => moveExercise(idx, 1)}
                    aria-label={`Move ${ex.name} down`}
                  >
                    <ArrowDown size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn-icon-sm"
                    onClick={() => removeExercise(ex.id)}
                    aria-label={`Delete ${ex.name}`}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="editor-fields">
                <div className="field-group editor-field-wide">
                  <label htmlFor={`ed-name-${ex.id}`} className="field-label">
                    Exercise Name
                  </label>
                  <input
                    id={`ed-name-${ex.id}`}
                    type="text"
                    className="text-input"
                    value={ex.name}
                    onChange={(e) =>
                      updateExercise(ex.id, { name: e.target.value })
                    }
                  />
                </div>

                <div className="field-group">
                  <label htmlFor={`ed-sets-${ex.id}`} className="field-label">
                    Target Sets
                  </label>
                  <input
                    id={`ed-sets-${ex.id}`}
                    type="number"
                    min={1}
                    max={10}
                    className="text-input"
                    value={ex.targetSets}
                    onChange={(e) =>
                      updateExercise(ex.id, {
                        targetSets: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                  />
                </div>

                <div className="field-group">
                  <label htmlFor={`ed-range-${ex.id}`} className="field-label">
                    Target Reps / Time
                  </label>
                  <input
                    id={`ed-range-${ex.id}`}
                    type="text"
                    className="text-input"
                    value={ex.targetRange}
                    onChange={(e) =>
                      updateExercise(ex.id, { targetRange: e.target.value })
                    }
                  />
                </div>

                <div className="field-group">
                  <label htmlFor={`ed-mode-${ex.id}`} className="field-label">
                    Tracking Mode
                  </label>
                  <select
                    id={`ed-mode-${ex.id}`}
                    className="select-input"
                    value={ex.trackingMode}
                    onChange={(e) =>
                      updateExercise(ex.id, {
                        trackingMode: e.target.value as TrackingMode,
                      })
                    }
                  >
                    <option value="weight_reps">Weight &amp; Reps</option>
                    <option value="timed_sec">Hold (Seconds)</option>
                    <option value="duration_min">Duration (Minutes)</option>
                  </select>
                </div>

                <div className="field-group editor-field-wide">
                  <label htmlFor={`ed-cue-${ex.id}`} className="field-label">
                    Coaching Cue
                  </label>
                  <input
                    id={`ed-cue-${ex.id}`}
                    type="text"
                    className="text-input"
                    value={ex.cue ?? ''}
                    placeholder="Form cue or tempo note..."
                    onChange={(e) =>
                      updateExercise(ex.id, { cue: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="editor-checkboxes">
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={Boolean(ex.perSide)}
                    onChange={(e) =>
                      updateExercise(ex.id, { perSide: e.target.checked })
                    }
                  />
                  <span>Per side / per leg</span>
                </label>
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={Boolean(ex.optional)}
                    onChange={(e) =>
                      updateExercise(ex.id, { optional: e.target.checked })
                    }
                  />
                  <span>Optional exercise</span>
                </label>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={addExercise}
        >
          <Plus size={16} aria-hidden="true" />
          <span>Add Exercise to {day.title}</span>
        </button>
      </section>
    </div>
  );
}
