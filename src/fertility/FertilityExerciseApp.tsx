import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  History,
  Home,
  Leaf,
  ListChecks,
  Settings,
  Sparkles,
  Timer,
  Wind,
} from 'lucide-react';
import { RestTimerBar } from '../components/RestTimerBar';
import { UnitPreference } from '../types';
import { playTimerChime } from '../utils/sound';
import {
  formatReadableDate,
  getTodayDateStr,
  shiftDateStr,
} from '../utils/workoutHelpers';
import { BreathingAndMovementView } from './BreathingAndMovementView';
import { FertilityExerciseCard } from './FertilityExerciseCard';
import { FertilityHistoryView } from './FertilityHistoryView';
import {
  FERTILITY_PLAN,
  MORNING_BREATHING_EXERCISES,
} from './fertilityPlan';
import {
  computeFertilityStats,
  createInitialFertilityExerciseLog,
  getExercisesForLocation,
  getFertilityDayPlan,
  loadFertilityState,
  makeFertilitySessionKey,
  moveFertilityDayToBack,
  moveFertilityDayToFront,
  saveFertilityState,
} from './fertilityStorage';
import {
  FertilityDayId,
  FertilityExerciseTemplate,
  FertilityLocation,
  FertilityPersistedState,
  FertilitySession,
  FertilitySetLog,
} from './types';

type FertilityView = 'workout' | 'breathing' | 'history';

interface FertilityExerciseAppProps {
  unit: UnitPreference;
  restSeconds: number;
  soundEnabled: boolean;
  onBackToPrograms: () => void;
  onOpenSettings: () => void;
}

export function FertilityExerciseApp({
  unit,
  restSeconds,
  soundEnabled,
  onBackToPrograms,
  onOpenSettings,
}: FertilityExerciseAppProps) {
  const [state, setState] = useState<FertilityPersistedState>(() =>
    loadFertilityState()
  );
  const [view, setView] = useState<FertilityView>('workout');
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayDateStr()
  );
  const [selectedDayId, setSelectedDayId] = useState<FertilityDayId>(
    () => state.rotationQueue[0] ?? 'day1'
  );

  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Timer state
  const [timerVisible, setTimerVisible] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerRemaining, setTimerRemaining] = useState(60);
  const [timerTotal, setTimerTotal] = useState(60);
  const [timerLabel, setTimerLabel] = useState('Timer');

  useEffect(() => {
    saveFertilityState(state);
  }, [state]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerRemaining((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          if (soundEnabled) playTimerChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, soundEnabled]);

  const startTimer = (seconds: number, label = 'Timer') => {
    if (seconds <= 0) return;
    setTimerLabel(label);
    setTimerTotal(seconds);
    setTimerRemaining(seconds);
    setTimerRunning(true);
    setTimerVisible(true);
  };

  const todayStr = getTodayDateStr();
  const orderedDays = state.rotationQueue.map((id) => getFertilityDayPlan(id));
  const upNextDay = orderedDays[0] ?? FERTILITY_PLAN[0];
  const activeDay = getFertilityDayPlan(selectedDayId);

  const sessionKey = makeFertilitySessionKey(
    selectedDate,
    activeDay.id,
    state.location
  );
  const currentSession = state.sessions[sessionKey];
  const stats = computeFertilityStats(activeDay, state.location, currentSession);

  const isViewingToday = selectedDate === todayStr;
  const isUpNext = activeDay.id === upNextDay.id;

  const todayBreathing = state.dailyBreathing[selectedDate] ?? {};
  const todayWorkday = state.dailyWorkdayMovement[selectedDate] ?? {};
  const breathingDoneCount = MORNING_BREATHING_EXERCISES.filter(
    (b) => todayBreathing[b.id]
  ).length;

  const handleSetLocation = (location: FertilityLocation) => {
    setState((prev) => ({ ...prev, location }));
  };

  const handleMoveToToday = (dayId: FertilityDayId) => {
    setSelectedDayId(dayId);
    setState((prev) => ({
      ...prev,
      rotationQueue: moveFertilityDayToFront(prev.rotationQueue, dayId),
    }));
  };

  const handleCompleteAndAdvance = (dayId: FertilityDayId) => {
    const key = makeFertilitySessionKey(selectedDate, dayId, state.location);
    setState((prev) => {
      const nextQueue = moveFertilityDayToBack(prev.rotationQueue, dayId);
      setSelectedDayId(nextQueue[0] ?? 'day1');
      return {
        ...prev,
        rotationQueue: nextQueue,
        lastRotatedSessionKey: key,
      };
    });
  };

  const upsertSession = (
    date: string,
    dayId: FertilityDayId,
    location: FertilityLocation,
    promoteOnToday: boolean,
    updater: (existing: FertilitySession) => FertilitySession
  ) => {
    const key = makeFertilitySessionKey(date, dayId, location);
    const dayPlan = getFertilityDayPlan(dayId);

    setState((prev) => {
      const existing: FertilitySession = prev.sessions[key] ?? {
        id: key,
        date,
        dayId,
        dayTitle: dayPlan.title,
        location,
        exercises: {},
        breathingDone: prev.dailyBreathing[date] ?? {},
        workdayMovementCounts: prev.dailyWorkdayMovement[date] ?? {},
        sessionNote: '',
        updatedAt: new Date().toISOString(),
      };

      const updated = updater(existing);
      const shouldPromote =
        promoteOnToday &&
        date === getTodayDateStr() &&
        prev.rotationQueue[0] !== dayId;

      return {
        ...prev,
        rotationQueue: shouldPromote
          ? moveFertilityDayToFront(prev.rotationQueue, dayId)
          : prev.rotationQueue,
        sessions: {
          ...prev.sessions,
          [key]: {
            ...updated,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const handleUpdateExerciseSets = (
    template: FertilityExerciseTemplate,
    sets: FertilitySetLog[],
    triggerRest = false
  ) => {
    const hasData = sets.some(
      (s) =>
        s.completed ||
        (s.reps != null && s.reps > 0) ||
        (s.seconds != null && s.seconds > 0) ||
        (s.minutes != null && s.minutes > 0) ||
        (s.rounds != null && s.rounds > 0)
    );

    upsertSession(
      selectedDate,
      selectedDayId,
      state.location,
      hasData,
      (session) => {
        const prevEx =
          session.exercises[template.id] ??
          createInitialFertilityExerciseLog(template);
        return {
          ...session,
          exercises: {
            ...session.exercises,
            [template.id]: {
              ...prevEx,
              exerciseName: template.name,
              trackingMode: template.trackingMode,
              sets,
            },
          },
        };
      }
    );

    if (triggerRest && restSeconds > 0) {
      startTimer(restSeconds, 'Rest Timer');
    }
  };

  const handleUpdateExerciseNote = (
    template: FertilityExerciseTemplate,
    note: string
  ) => {
    upsertSession(
      selectedDate,
      selectedDayId,
      state.location,
      false,
      (session) => {
        const prevEx =
          session.exercises[template.id] ??
          createInitialFertilityExerciseLog(template);
        return {
          ...session,
          exercises: {
            ...session.exercises,
            [template.id]: {
              ...prevEx,
              exerciseName: template.name,
              trackingMode: template.trackingMode,
              note,
            },
          },
        };
      }
    );
  };

  const handleUpdateSessionNote = (sessionNote: string) => {
    upsertSession(
      selectedDate,
      selectedDayId,
      state.location,
      false,
      (session) => ({
        ...session,
        sessionNote,
      })
    );
  };

  const handleToggleBreathing = (breathingId: string) => {
    setState((prev) => {
      const prevForDate = prev.dailyBreathing[selectedDate] ?? {};
      const nextForDate = {
        ...prevForDate,
        [breathingId]: !prevForDate[breathingId],
      };
      return {
        ...prev,
        dailyBreathing: {
          ...prev.dailyBreathing,
          [selectedDate]: nextForDate,
        },
      };
    });
  };

  const handleIncrementWorkday = (itemId: string, delta: number) => {
    setState((prev) => {
      const prevForDate = prev.dailyWorkdayMovement[selectedDate] ?? {};
      const nextVal = Math.max(0, (prevForDate[itemId] ?? 0) + delta);
      return {
        ...prev,
        dailyWorkdayMovement: {
          ...prev.dailyWorkdayMovement,
          [selectedDate]: {
            ...prevForDate,
            [itemId]: nextVal,
          },
        },
      };
    });
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % orderedDays.length;
    else if (e.key === 'ArrowLeft')
      nextIdx = (idx - 1 + orderedDays.length) % orderedDays.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = orderedDays.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const target = orderedDays[nextIdx];
      setSelectedDayId(target.id);
      const btn = tabRefs.current[target.id];
      btn?.focus();
      btn?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };

  const exercises = getExercisesForLocation(activeDay, state.location);
  const sections: { title: string | null; items: FertilityExerciseTemplate[] }[] = [];
  for (const ex of exercises) {
    const secTitle = ex.section ?? null;
    const last = sections[sections.length - 1];
    if (last && last.title === secTitle) {
      last.items.push(ex);
    } else {
      sections.push({ title: secTitle, items: [ex] });
    }
  }

  return (
    <div className={`app-shell ${timerVisible ? 'has-timer-bar' : ''}`}>
      <a href="#fertility-main-heading" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <header className="app-header">
        <div className="app-header__inner">
          <div className="brand">
            <button
              type="button"
              className="btn-ghost-sm back-program-btn"
              onClick={onBackToPrograms}
              aria-label="Back to program selector"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Programs</span>
            </button>

            <span className="brand__logo brand__logo--fertility" aria-hidden="true">
              <Leaf size={19} />
            </span>
            <div>
              <span className="brand__name">Fertility Exercise</span>
              <span className="brand__tag">5 Days Workout · 2 Days Slow Down</span>
            </div>
          </div>

          <nav className="primary-nav" aria-label="Fertility section">
            <button
              type="button"
              className="nav-btn"
              aria-current={view === 'workout' ? 'page' : undefined}
              onClick={() => setView('workout')}
            >
              <ListChecks size={17} aria-hidden="true" />
              <span>Workout</span>
            </button>
            <button
              type="button"
              className="nav-btn"
              aria-current={view === 'breathing' ? 'page' : undefined}
              onClick={() => setView('breathing')}
            >
              <Wind size={17} aria-hidden="true" />
              <span>Breathing &amp; Desk</span>
            </button>
            <button
              type="button"
              className="nav-btn"
              aria-current={view === 'history' ? 'page' : undefined}
              onClick={() => setView('history')}
            >
              <History size={17} aria-hidden="true" />
              <span>History</span>
            </button>
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="btn-icon"
              onClick={() => {
                if (timerVisible) {
                  setTimerVisible(false);
                  setTimerRunning(false);
                } else {
                  startTimer(restSeconds || 60, 'Timer');
                }
              }}
              aria-label={timerVisible ? 'Hide timer' : 'Open timer'}
              aria-pressed={timerVisible}
            >
              <Timer size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={onOpenSettings}
              aria-label="Open settings"
            >
              <Settings size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        <h1 id="fertility-main-heading" tabIndex={-1} className="visually-hidden">
          {view === 'workout'
            ? 'Fertility Workout Tracker'
            : view === 'breathing'
              ? 'Morning Breathing and Workday Movement'
              : 'Fertility Workout History'}
        </h1>

        {view === 'workout' && (
          <div className="tracker">
            {/* Date + Home/Gym + Day Picker */}
            <section className="date-bar" aria-label="Session date and track">
              <div className="date-bar__nav">
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() =>
                    setSelectedDate(shiftDateStr(selectedDate, -1))
                  }
                  aria-label="Previous date"
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>

                <div className="date-bar__input-wrap">
                  <label htmlFor="f-workout-date" className="visually-hidden">
                    Session date
                  </label>
                  <Calendar
                    size={16}
                    aria-hidden="true"
                    className="date-bar__icon"
                  />
                  <input
                    id="f-workout-date"
                    type="date"
                    value={selectedDate}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDate(e.target.value);
                    }}
                    className="date-input"
                  />
                </div>

                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => setSelectedDate(shiftDateStr(selectedDate, 1))}
                  aria-label="Next date"
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </button>

                {selectedDate !== todayStr && (
                  <button
                    type="button"
                    className="btn-chip btn-accent-chip"
                    onClick={() => {
                      setSelectedDate(todayStr);
                      setSelectedDayId(state.rotationQueue[0] ?? 'day1');
                    }}
                  >
                    Today
                  </button>
                )}
              </div>

              <div className="fertility-controls-right">
                <div
                  className="location-switch"
                  role="group"
                  aria-label="Workout setting"
                >
                  <button
                    type="button"
                    className={`location-btn ${
                      state.location === 'home' ? 'is-active' : ''
                    }`}
                    aria-pressed={state.location === 'home'}
                    onClick={() => handleSetLocation('home')}
                  >
                    <Home size={15} aria-hidden="true" />
                    <span>Home</span>
                  </button>
                  <button
                    type="button"
                    className={`location-btn ${
                      state.location === 'gym' ? 'is-active' : ''
                    }`}
                    aria-pressed={state.location === 'gym'}
                    onClick={() => handleSetLocation('gym')}
                  >
                    <Building2 size={15} aria-hidden="true" />
                    <span>Gym</span>
                  </button>
                </div>

                <div className="workout-override-picker">
                  <label
                    htmlFor="f-today-select"
                    className="visually-hidden"
                  >
                    Select Fertility workout day
                  </label>
                  <select
                    id="f-today-select"
                    className="select-input select-input--compact"
                    value={activeDay.id}
                    onChange={(e) => {
                      const chosen = e.target.value as FertilityDayId;
                      if (isViewingToday) handleMoveToToday(chosen);
                      else setSelectedDayId(chosen);
                    }}
                  >
                    {orderedDays.map((d, idx) => (
                      <option key={d.id} value={d.id}>
                        {idx === 0
                          ? `Up Next: ${d.label} — ${d.title}`
                          : `${d.label}: ${d.title}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Quick Morning Breathing Strip */}
            <section
              className="morning-strip"
              aria-label="Daily morning breathing check-in"
            >
              <div className="morning-strip__head">
                <span className="morning-strip__title">
                  <Wind size={16} aria-hidden="true" />
                  <strong>Morning Breathing</strong> ({breathingDoneCount}/3)
                </span>
                <button
                  type="button"
                  className="btn-ghost-sm"
                  onClick={() => setView('breathing')}
                >
                  Instructions &amp; Desk Breaks →
                </button>
              </div>
              <div className="morning-strip__pills">
                {MORNING_BREATHING_EXERCISES.map((b) => {
                  const done = Boolean(todayBreathing[b.id]);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className={`breath-pill ${done ? 'is-done' : ''}`}
                      aria-pressed={done}
                      onClick={() => handleToggleBreathing(b.id)}
                    >
                      <Check size={14} aria-hidden="true" />
                      <span>{b.name.split(' (')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Day 1-7 Tabs */}
            <div
              className="day-tablist"
              role="tablist"
              aria-label="Fertility workout days"
            >
              {orderedDays.map((day, idx) => {
                const isSelected = day.id === activeDay.id;
                const isFirst = idx === 0;
                const dSession =
                  state.sessions[
                    makeFertilitySessionKey(selectedDate, day.id, state.location)
                  ];
                const dStats = computeFertilityStats(
                  day,
                  state.location,
                  dSession
                );
                const hasAct = dStats.completedSets > 0;

                return (
                  <button
                    key={day.id}
                    ref={(el) => {
                      tabRefs.current[day.id] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`f-tab-${day.id}`}
                    aria-selected={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                    className={`day-tab ${hasAct ? 'has-activity' : ''}`}
                    onClick={() => {
                      setSelectedDayId(day.id);
                      tabRefs.current[day.id]?.scrollIntoView({
                        block: 'nearest',
                        inline: 'nearest',
                      });
                    }}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    <span className="day-tab__short">
                      <span
                        className={`queue-badge ${isFirst ? 'is-up-next' : ''}`}
                      >
                        {isFirst ? 'Up Next' : day.label}
                      </span>
                    </span>
                    <span className="day-tab__focus">{day.title}</span>
                    {hasAct && (
                      <span className="day-tab__count">
                        {dStats.completedSets}/{dStats.totalTargetSets}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {isViewingToday && !isUpNext && (
              <div className="mismatch-banner" role="status">
                <span>
                  <strong>
                    {upNextDay.label}: {upNextDay.title}
                  </strong>{' '}
                  is currently Up Next. Move{' '}
                  <strong>
                    {activeDay.label}: {activeDay.title}
                  </strong>{' '}
                  to today?
                </span>
                <button
                  type="button"
                  className="btn-chip btn-accent-chip"
                  onClick={() => handleMoveToToday(activeDay.id)}
                >
                  Move to Today
                </button>
              </div>
            )}

            {/* Active Panel */}
            <div
              role="tabpanel"
              aria-labelledby={`f-tab-${activeDay.id}`}
              className="day-panel"
            >
              <section className="summary-card" aria-label="Session summary">
                <div className="summary-card__top">
                  <div>
                    <p className="summary-card__kicker">
                      {formatReadableDate(selectedDate)} ·{' '}
                      {state.location === 'gym' ? 'Gym Plan' : 'Home Plan'} ·{' '}
                      {activeDay.duration}
                    </p>
                    <h2 className="summary-card__title">
                      {activeDay.label}: {activeDay.title}
                    </h2>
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
                    <label htmlFor="f-session-note" className="visually-hidden">
                      Daily session note
                    </label>
                    <input
                      id="f-session-note"
                      type="text"
                      className="text-input text-input--subtle"
                      placeholder="Cycle phase / energy / session notes..."
                      value={currentSession?.sessionNote ?? ''}
                      onChange={(e) => handleUpdateSessionNote(e.target.value)}
                    />
                  </div>

                  {isViewingToday && isUpNext && stats.completedSets > 0 && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => handleCompleteAndAdvance(activeDay.id)}
                    >
                      <span>Done — Queue Next</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </section>

              {sections.map((section, sIdx) => (
                <section
                  key={section.title ?? `f-sec-${sIdx}`}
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
                      const log =
                        currentSession?.exercises[template.id] ??
                        createInitialFertilityExerciseLog(template);
                      return (
                        <FertilityExerciseCard
                          key={template.id}
                          template={template}
                          log={log}
                          unit={unit}
                          onChangeSets={(sets, triggerRest) =>
                            handleUpdateExerciseSets(
                              template,
                              sets,
                              triggerRest
                            )
                          }
                          onChangeNote={(note) =>
                            handleUpdateExerciseNote(template, note)
                          }
                          onStartTimer={startTimer}
                        />
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </div>
        )}

        {view === 'breathing' && (
          <BreathingAndMovementView
            selectedDate={selectedDate}
            breathingDone={todayBreathing}
            workdayCounts={todayWorkday}
            onToggleBreathing={handleToggleBreathing}
            onIncrementWorkday={handleIncrementWorkday}
            onStartTimer={startTimer}
          />
        )}

        {view === 'history' && (
          <FertilityHistoryView
            sessions={state.sessions}
            dailyBreathing={state.dailyBreathing}
            dailyWorkdayMovement={state.dailyWorkdayMovement}
            onJumpToSession={(date, dayId, location) => {
              setSelectedDate(date);
              setSelectedDayId(dayId);
              handleSetLocation(location);
              setView('workout');
            }}
            onDeleteSession={(key) => {
              setState((prev) => {
                const next = { ...prev.sessions };
                delete next[key];
                return { ...prev, sessions: next };
              });
            }}
          />
        )}
      </main>

      <RestTimerBar
        remaining={timerRemaining}
        total={timerTotal}
        running={timerRunning}
        visible={timerVisible}
        label={timerLabel}
        onToggleRun={() => {
          if (timerRemaining === 0) {
            setTimerRemaining(timerTotal);
            setTimerRunning(true);
          } else {
            setTimerRunning((r) => !r);
          }
        }}
        onAddSeconds={(delta) => {
          setTimerRemaining((r) => r + delta);
          setTimerTotal((t) => Math.max(t, timerRemaining + delta));
        }}
        onReset={(sec) => {
          setTimerTotal(sec);
          setTimerRemaining(sec);
          setTimerRunning(true);
        }}
        onClose={() => {
          setTimerVisible(false);
          setTimerRunning(false);
        }}
      />
    </div>
  );
}
