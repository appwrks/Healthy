import { useRef } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  Sparkles,
} from 'lucide-react';
import {
  DayId,
  DayPlan,
  ExerciseSessionLog,
  ExerciseTemplate,
  SetLog,
  UnitPreference,
  WorkoutSession,
} from '../types';
import {
  computeSessionStats,
  createInitialExerciseLog,
  findPreviousExerciseLog,
  formatReadableDate,
  getTodayDateStr,
  makeSessionKey,
  shiftDateStr,
} from '../utils/workoutHelpers';
import { ExerciseCard } from './ExerciseCard';

interface DayTrackerProps {
  plan: DayPlan[];
  rotationQueue: DayId[];
  selectedDayId: DayId;
  selectedDate: string;
  sessions: Record<string, WorkoutSession>;
  unit: UnitPreference;
  onSelectDay: (dayId: DayId) => void;
  onMoveWorkoutToToday: (dayId: DayId) => void;
  onCompleteAndAdvance: (dayId: DayId) => void;
  onSelectDate: (date: string) => void;
  onUpdateExerciseSets: (
    template: ExerciseTemplate,
    sets: SetLog[],
    triggerRest?: boolean
  ) => void;
  onUpdateExerciseNote: (template: ExerciseTemplate, note: string) => void;
  onUpdateSessionNote: (note: string) => void;
  onStartTimer: (seconds: number, label: string) => void;
  onOpenHistory: (exerciseId: string) => void;
}

export function DayTracker({
  plan,
  rotationQueue,
  selectedDayId,
  selectedDate,
  sessions,
  unit,
  onSelectDay,
  onMoveWorkoutToToday,
  onCompleteAndAdvance,
  onSelectDate,
  onUpdateExerciseSets,
  onUpdateExerciseNote,
  onUpdateSessionNote,
  onStartTimer,
  onOpenHistory,
}: DayTrackerProps) {
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const todayStr = getTodayDateStr();
  const orderedPlans = rotationQueue
    .map((id) => plan.find((p) => p.id === id))
    .filter((p): p is DayPlan => Boolean(p));

  const upNextWorkout = orderedPlans[0] ?? plan[0];
  const activeDayPlan =
    plan.find((d) => d.id === selectedDayId) ?? upNextWorkout;

  const sessionKey = makeSessionKey(selectedDate, activeDayPlan.id);
  const currentSession = sessions[sessionKey];
  const stats = computeSessionStats(activeDayPlan, currentSession);

  const isViewingToday = selectedDate === todayStr;
  const isUpNext = activeDayPlan.id === upNextWorkout.id;

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % orderedPlans.length;
    else if (e.key === 'ArrowLeft')
      nextIdx = (idx - 1 + orderedPlans.length) % orderedPlans.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = orderedPlans.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const targetDay = orderedPlans[nextIdx];
      onSelectDay(targetDay.id);
      const btn = tabRefs.current[targetDay.id];
      btn?.focus();
      btn?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };

  // Group exercises by optional section while preserving order
  const sections: { title: string | null; items: ExerciseTemplate[] }[] = [];
  for (const ex of activeDayPlan.exercises) {
    const secTitle = ex.section ?? null;
    const last = sections[sections.length - 1];
    if (last && last.title === secTitle) {
      last.items.push(ex);
    } else {
      sections.push({ title: secTitle, items: [ex] });
    }
  }

  return (
    <div className="tracker">
      {/* Date + Today's Workout Picker Bar */}
      <section className="date-bar" aria-label="Session date and workout selection">
        <div className="date-bar__nav">
          <button
            type="button"
            className="btn-icon"
            onClick={() => onSelectDate(shiftDateStr(selectedDate, -1))}
            aria-label="Previous calendar date"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>

          <div className="date-bar__input-wrap">
            <label htmlFor="workout-date" className="visually-hidden">
              Session date
            </label>
            <Calendar size={16} aria-hidden="true" className="date-bar__icon" />
            <input
              id="workout-date"
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onSelectDate(e.target.value);
              }}
              className="date-input"
            />
          </div>

          <button
            type="button"
            className="btn-icon"
            onClick={() => onSelectDate(shiftDateStr(selectedDate, 1))}
            aria-label="Next calendar date"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>

          {selectedDate !== todayStr && (
            <button
              type="button"
              className="btn-chip btn-accent-chip"
              onClick={() => onSelectDate(todayStr)}
            >
              Today
            </button>
          )}
        </div>

        <div className="workout-override-picker">
          <label
            htmlFor="today-workout-select"
            className="workout-override-picker__label"
          >
            {isViewingToday ? "Today's workout:" : `${formatReadableDate(selectedDate)}:`}
          </label>
          <select
            id="today-workout-select"
            className="select-input select-input--compact"
            value={activeDayPlan.id}
            onChange={(e) => {
              const chosen = e.target.value as DayId;
              if (isViewingToday) {
                onMoveWorkoutToToday(chosen);
              } else {
                onSelectDay(chosen);
              }
            }}
          >
            {orderedPlans.map((w, i) => (
              <option key={w.id} value={w.id}>
                {i === 0 ? `Up Next: ${w.title}` : `#${i + 1}: ${w.title}`}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Queue-ordered Workout Tabs */}
      <div
        className="day-tablist"
        role="tablist"
        aria-label="Workout rotation queue"
      >
        {orderedPlans.map((day, idx) => {
          const isSelected = day.id === activeDayPlan.id;
          const isFirstInQueue = idx === 0;
          const daySession = sessions[makeSessionKey(selectedDate, day.id)];
          const dayStats = computeSessionStats(day, daySession);
          const hasActivity = dayStats.completedSets > 0;

          return (
            <button
              key={day.id}
              ref={(el) => {
                tabRefs.current[day.id] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${day.id}`}
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              className={`day-tab ${hasActivity ? 'has-activity' : ''}`}
              onClick={() => {
                onSelectDay(day.id);
                tabRefs.current[day.id]?.scrollIntoView({
                  block: 'nearest',
                  inline: 'nearest',
                });
              }}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              <span className="day-tab__short">
                <span
                  className={`queue-badge ${
                    isFirstInQueue ? 'is-up-next' : ''
                  }`}
                >
                  {isFirstInQueue ? 'Up Next' : `#${idx + 1}`}
                </span>
              </span>
              <span className="day-tab__focus">{day.title}</span>
              {hasActivity && (
                <span className="day-tab__count">
                  {dayStats.completedSets}/{dayStats.totalTargetSets}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Override helper banner when previewing a different workout on today's date */}
      {isViewingToday && !isUpNext && (
        <div className="mismatch-banner" role="status">
          <span>
            <strong>{upNextWorkout.title}</strong> is currently Up Next. Want to
            do <strong>{activeDayPlan.title}</strong> today and keep the rest of
            your queue order?
          </span>
          <button
            type="button"
            className="btn-chip btn-accent-chip"
            onClick={() => onMoveWorkoutToToday(activeDayPlan.id)}
          >
            Move {activeDayPlan.title} to Today
          </button>
        </div>
      )}

      {/* Active Tab Panel */}
      <div
        role="tabpanel"
        aria-labelledby={`tab-${activeDayPlan.id}`}
        className="day-panel"
      >
        {/* Summary Hero Card */}
        <section className="summary-card" aria-label="Session summary">
          <div className="summary-card__top">
            <div>
              <p className="summary-card__kicker">
                {formatReadableDate(selectedDate)} ·{' '}
                {isUpNext ? 'Up Next in Rotation' : 'Custom Selection'} ·{' '}
                {activeDayPlan.subtitle}
              </p>
              <h2 className="summary-card__title">{activeDayPlan.title}</h2>
            </div>

            <div className="summary-card__stats">
              <div className="stat-pill">
                <Flame size={16} aria-hidden="true" />
                <div>
                  <span className="stat-pill__val">
                    {stats.completedSets}/{stats.totalTargetSets}
                  </span>
                  <span className="stat-pill__lbl">Sets</span>
                </div>
              </div>
              {stats.totalVolume > 0 && (
                <div className="stat-pill">
                  <Dumbbell size={16} aria-hidden="true" />
                  <div>
                    <span className="stat-pill__val">
                      {stats.totalVolume.toLocaleString()} {unit}
                    </span>
                    <span className="stat-pill__lbl">Volume</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="progress-wrap">
            <progress
              className="session-progress"
              value={stats.pct}
              max={100}
              aria-label={`Workout completion ${stats.pct}%`}
            />
            <span className="progress-pct">{stats.pct}%</span>
          </div>

          <div className="summary-card__bottom">
            <div className="session-note-wrap">
              <label htmlFor="session-note" className="visually-hidden">
                Daily session note
              </label>
              <input
                id="session-note"
                type="text"
                className="text-input text-input--subtle"
                placeholder="Session notes (energy, sleep, warm-up, soreness)..."
                value={currentSession?.sessionNote ?? ''}
                onChange={(e) => onUpdateSessionNote(e.target.value)}
              />
            </div>

            {isViewingToday && isUpNext && stats.completedSets > 0 && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onCompleteAndAdvance(activeDayPlan.id)}
              >
                <span>Done — Queue Next</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </section>

        {/* Exercise Sections */}
        {sections.map((section, sIdx) => (
          <section
            key={section.title ?? `sec-${sIdx}`}
            className="exercise-section"
          >
            {section.title && (
              <h3 className="section-heading">
                <Sparkles size={16} aria-hidden="true" />
                <span>{section.title}</span>
              </h3>
            )}

            <div className="exercise-grid">
              {section.items.map((template) => {
                const log: ExerciseSessionLog =
                  currentSession?.exercises[template.id] ??
                  createInitialExerciseLog(template);
                const previous = findPreviousExerciseLog(
                  sessions,
                  template.id,
                  selectedDate
                );

                return (
                  <ExerciseCard
                    key={template.id}
                    template={template}
                    log={log}
                    unit={unit}
                    previous={previous}
                    onChangeSets={(sets, triggerRest) =>
                      onUpdateExerciseSets(template, sets, triggerRest)
                    }
                    onChangeNote={(note) =>
                      onUpdateExerciseNote(template, note)
                    }
                    onStartTimer={onStartTimer}
                    onOpenHistory={onOpenHistory}
                  />
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
