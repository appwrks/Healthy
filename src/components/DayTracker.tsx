import { useRef } from 'react';
import {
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
  getDayIdFromDate,
  getTodayDateStr,
  makeSessionKey,
  shiftDateStr,
} from '../utils/workoutHelpers';
import { ExerciseCard } from './ExerciseCard';

interface DayTrackerProps {
  plan: DayPlan[];
  selectedDayId: DayId;
  selectedDate: string;
  sessions: Record<string, WorkoutSession>;
  unit: UnitPreference;
  onSelectDay: (dayId: DayId) => void;
  onSelectDate: (date: string, syncDay?: boolean) => void;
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
  selectedDayId,
  selectedDate,
  sessions,
  unit,
  onSelectDay,
  onSelectDate,
  onUpdateExerciseSets,
  onUpdateExerciseNote,
  onUpdateSessionNote,
  onStartTimer,
  onOpenHistory,
}: DayTrackerProps) {
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const todayStr = getTodayDateStr();
  const dateWeekday = getDayIdFromDate(selectedDate);
  const activeDayPlan =
    plan.find((d) => d.id === selectedDayId) ?? plan[0];

  const sessionKey = makeSessionKey(selectedDate, activeDayPlan.id);
  const currentSession = sessions[sessionKey];
  const stats = computeSessionStats(activeDayPlan, currentSession);

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % plan.length;
    else if (e.key === 'ArrowLeft')
      nextIdx = (idx - 1 + plan.length) % plan.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = plan.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const targetDay = plan[nextIdx];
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
      {/* Date Navigation Bar */}
      <section className="date-bar" aria-label="Workout date">
        <div className="date-bar__nav">
          <button
            type="button"
            className="btn-icon"
            onClick={() => onSelectDate(shiftDateStr(selectedDate, -1), true)}
            aria-label="Previous day"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>

          <div className="date-bar__input-wrap">
            <label htmlFor="workout-date" className="visually-hidden">
              Workout date
            </label>
            <Calendar size={16} aria-hidden="true" className="date-bar__icon" />
            <input
              id="workout-date"
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onSelectDate(e.target.value, true);
              }}
              className="date-input"
            />
          </div>

          <button
            type="button"
            className="btn-icon"
            onClick={() => onSelectDate(shiftDateStr(selectedDate, 1), true)}
            aria-label="Next day"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="date-bar__meta">
          <span className="date-bar__readable">
            {formatReadableDate(selectedDate)}
          </span>
          {selectedDate !== todayStr && (
            <button
              type="button"
              className="btn-chip btn-accent-chip"
              onClick={() => onSelectDate(todayStr, true)}
            >
              Jump to Today
            </button>
          )}
        </div>
      </section>

      {/* Mon-Sun Day Tabs */}
      <div
        className="day-tablist"
        role="tablist"
        aria-label="Weekly training split"
      >
        {plan.map((day, idx) => {
          const isSelected = day.id === activeDayPlan.id;
          const isDateDay = day.id === dateWeekday;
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
                {day.shortLabel}
                {isDateDay && (
                  <span
                    className="day-tab__today-dot"
                    title="Matches selected date"
                    aria-label="(selected date weekday)"
                  />
                )}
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

      {/* Mismatch helper banner */}
      {dateWeekday !== activeDayPlan.id && (
        <div className="mismatch-banner" role="status">
          <span>
            Logging <strong>{activeDayPlan.label}&apos;s</strong> routine on{' '}
            <strong>{formatReadableDate(selectedDate)}</strong>.
          </span>
          <button
            type="button"
            className="btn-chip"
            onClick={() => onSelectDay(dateWeekday)}
          >
            Switch to {plan.find((d) => d.id === dateWeekday)?.label}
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
                {activeDayPlan.label} · {activeDayPlan.subtitle}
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
