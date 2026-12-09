import { useEffect, useState } from 'react';
import {
  Dumbbell,
  History,
  ListChecks,
  Settings,
  SlidersHorizontal,
  Timer,
} from 'lucide-react';
import { DayTracker } from './components/DayTracker';
import { HistoryView } from './components/HistoryView';
import { PlanEditor } from './components/PlanEditor';
import { RestTimerBar } from './components/RestTimerBar';
import { SettingsDialog } from './components/SettingsDialog';
import { DEFAULT_PLAN } from './data/defaultPlan';
import {
  AppSettings,
  DayId,
  DayPlan,
  ExerciseTemplate,
  PersistedState,
  SetLog,
  WorkoutSession,
} from './types';
import { playTimerChime } from './utils/sound';
import { loadPersistedState, savePersistedState } from './utils/storage';
import {
  createInitialExerciseLog,
  getDayIdFromDate,
  getTodayDateStr,
  makeSessionKey,
} from './utils/workoutHelpers';

type AppView = 'tracker' | 'history' | 'plan';

export function App() {
  const [state, setState] = useState<PersistedState>(() => loadPersistedState());
  const [view, setView] = useState<AppView>('tracker');
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayDateStr()
  );
  const [selectedDayId, setSelectedDayId] = useState<DayId>(() =>
    getDayIdFromDate(getTodayDateStr())
  );
  const [historyExerciseId, setHistoryExerciseId] = useState<string | null>(
    null
  );
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Rest / Hold Timer State
  const [timerVisible, setTimerVisible] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerRemaining, setTimerRemaining] = useState(90);
  const [timerTotal, setTimerTotal] = useState(90);
  const [timerLabel, setTimerLabel] = useState('Rest Timer');

  // Persist to localStorage
  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  // Apply theme
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', state.settings.theme);
    }
  }, [state.settings.theme]);

  // Timer tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerRemaining((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          if (state.settings.soundEnabled) {
            playTimerChime();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, state.settings.soundEnabled]);

  const startTimer = (seconds: number, label = 'Rest Timer') => {
    if (seconds <= 0) return;
    setTimerLabel(label);
    setTimerTotal(seconds);
    setTimerRemaining(seconds);
    setTimerRunning(true);
    setTimerVisible(true);
  };

  const upsertSession = (
    date: string,
    dayId: DayId,
    updater: (existing: WorkoutSession) => WorkoutSession
  ) => {
    const key = makeSessionKey(date, dayId);
    const dayPlan =
      state.plan.find((d) => d.id === dayId) ?? state.plan[0];

    setState((prev) => {
      const existing: WorkoutSession = prev.sessions[key] ?? {
        id: key,
        date,
        dayId,
        dayTitle: dayPlan.title,
        unit: prev.settings.unit,
        exercises: {},
        sessionNote: '',
        updatedAt: new Date().toISOString(),
      };
      const updated = updater(existing);
      return {
        ...prev,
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
    template: ExerciseTemplate,
    sets: SetLog[],
    triggerRest = false
  ) => {
    upsertSession(selectedDate, selectedDayId, (session) => {
      const prevEx =
        session.exercises[template.id] ?? createInitialExerciseLog(template);
      return {
        ...session,
        unit: state.settings.unit,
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
    });

    if (triggerRest && state.settings.restSeconds > 0) {
      startTimer(state.settings.restSeconds, 'Rest Timer');
    }
  };

  const handleUpdateExerciseNote = (
    template: ExerciseTemplate,
    note: string
  ) => {
    upsertSession(selectedDate, selectedDayId, (session) => {
      const prevEx =
        session.exercises[template.id] ?? createInitialExerciseLog(template);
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
    });
  };

  const handleUpdateSessionNote = (sessionNote: string) => {
    upsertSession(selectedDate, selectedDayId, (session) => ({
      ...session,
      sessionNote,
    }));
  };

  const handleSelectDate = (date: string, syncDay = true) => {
    setSelectedDate(date);
    if (syncDay) {
      setSelectedDayId(getDayIdFromDate(date));
    }
  };

  const handleJumpToSession = (date: string, dayId: DayId) => {
    setSelectedDate(date);
    setSelectedDayId(dayId);
    setView('tracker');
  };

  const handleDeleteSession = (sessionKey: string) => {
    setState((prev) => {
      const next = { ...prev.sessions };
      delete next[sessionKey];
      return { ...prev, sessions: next };
    });
  };

  const handleOpenExerciseHistory = (exerciseId: string) => {
    setHistoryExerciseId(exerciseId);
    setView('history');
  };

  const handleUpdatePlan = (nextPlan: DayPlan[]) => {
    setState((prev) => ({ ...prev, plan: nextPlan }));
  };

  const handleResetPlan = () => {
    setState((prev) => ({
      ...prev,
      plan: structuredClone(DEFAULT_PLAN),
    }));
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleImportState = (imported: PersistedState) => {
    setState({
      version: 1,
      plan: imported.plan,
      sessions: imported.sessions,
      settings: { ...state.settings, ...imported.settings },
    });
  };

  const handleClearHistory = () => {
    setState((prev) => ({ ...prev, sessions: {} }));
  };

  return (
    <div className={`app-shell ${timerVisible ? 'has-timer-bar' : ''}`}>
      <a href="#main-heading" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <header className="app-header">
        <div className="app-header__inner">
          <div className="brand">
            <span className="brand__logo" aria-hidden="true">
              <Dumbbell size={20} />
            </span>
            <div>
              <span className="brand__name">Healthy</span>
              <span className="brand__tag">Strength &amp; Mobility</span>
            </div>
          </div>

          <nav className="primary-nav" aria-label="Primary">
            <button
              type="button"
              className="nav-btn"
              aria-current={view === 'tracker' ? 'page' : undefined}
              onClick={() => setView('tracker')}
            >
              <ListChecks size={17} aria-hidden="true" />
              <span>Workout</span>
            </button>
            <button
              type="button"
              className="nav-btn"
              aria-current={view === 'history' ? 'page' : undefined}
              onClick={() => setView('history')}
            >
              <History size={17} aria-hidden="true" />
              <span>Progress</span>
            </button>
            <button
              type="button"
              className="nav-btn"
              aria-current={view === 'plan' ? 'page' : undefined}
              onClick={() => setView('plan')}
            >
              <SlidersHorizontal size={17} aria-hidden="true" />
              <span>Plan</span>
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
                  startTimer(state.settings.restSeconds || 90, 'Rest Timer');
                }
              }}
              aria-label={timerVisible ? 'Hide rest timer' : 'Open rest timer'}
              aria-pressed={timerVisible}
            >
              <Timer size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings and backup"
            >
              <Settings size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        <h1 id="main-heading" tabIndex={-1} className="visually-hidden">
          {view === 'tracker'
            ? 'Daily Workout Tracker'
            : view === 'history'
              ? 'Workout Progress and History'
              : 'Customize Weekly Workout Plan'}
        </h1>

        {view === 'tracker' && (
          <DayTracker
            plan={state.plan}
            selectedDayId={selectedDayId}
            selectedDate={selectedDate}
            sessions={state.sessions}
            unit={state.settings.unit}
            onSelectDay={setSelectedDayId}
            onSelectDate={handleSelectDate}
            onUpdateExerciseSets={handleUpdateExerciseSets}
            onUpdateExerciseNote={handleUpdateExerciseNote}
            onUpdateSessionNote={handleUpdateSessionNote}
            onStartTimer={startTimer}
            onOpenHistory={handleOpenExerciseHistory}
          />
        )}

        {view === 'history' && (
          <HistoryView
            plan={state.plan}
            sessions={state.sessions}
            unit={state.settings.unit}
            initialExerciseId={historyExerciseId}
            onJumpToSession={handleJumpToSession}
            onDeleteSession={handleDeleteSession}
          />
        )}

        {view === 'plan' && (
          <PlanEditor
            plan={state.plan}
            onUpdatePlan={handleUpdatePlan}
            onResetPlan={handleResetPlan}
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

      <SettingsDialog
        open={settingsOpen}
        state={state}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onImportState={handleImportState}
        onClearHistory={handleClearHistory}
      />
    </div>
  );
}

export default App;
