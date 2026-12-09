import { useMemo, useState } from 'react';
import { Award, CalendarCheck, Trash2, TrendingUp } from 'lucide-react';
import { DayId, DayPlan, UnitPreference, WorkoutSession } from '../types';
import {
  computeExerciseHistory,
  computeSessionStats,
  formatReadableDate,
  getStartOfWeekDateStr,
  getTodayDateStr,
  sessionHasActivity,
  shiftDateStr,
} from '../utils/workoutHelpers';

const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface HistoryViewProps {
  plan: DayPlan[];
  sessions: Record<string, WorkoutSession>;
  unit: UnitPreference;
  initialExerciseId?: string | null;
  onJumpToSession: (date: string, dayId: DayId) => void;
  onDeleteSession: (sessionKey: string) => void;
}

export function HistoryView({
  plan,
  sessions,
  unit,
  initialExerciseId,
  onJumpToSession,
  onDeleteSession,
}: HistoryViewProps) {
  const allExercises = useMemo(
    () =>
      plan.flatMap((day) =>
        day.exercises.map((ex) => ({
          ...ex,
          dayId: day.id,
          dayTitle: day.title,
        }))
      ),
    [plan]
  );

  const [selectedExId, setSelectedExId] = useState<string>(() => {
    if (
      initialExerciseId &&
      allExercises.some((e) => e.id === initialExerciseId)
    ) {
      return initialExerciseId;
    }
    return allExercises[0]?.id ?? '';
  });

  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const activeEx =
    allExercises.find((e) => e.id === selectedExId) ?? allExercises[0];

  const historyPoints = useMemo(
    () => (activeEx ? computeExerciseHistory(sessions, activeEx.id) : []),
    [sessions, activeEx]
  );

  const todayStr = getTodayDateStr();
  const weekStart = getStartOfWeekDateStr(todayStr);

  const weekDays = useMemo(
    () =>
      WEEKDAY_NAMES.map((weekdayLabel, idx) => {
        const dateStr = shiftDateStr(weekStart, idx);
        const daySessions = Object.values(sessions).filter(
          (s) => s.date === dateStr && sessionHasActivity(s)
        );
        const primarySession = daySessions[0];
        const matchedPlan = primarySession
          ? plan.find((p) => p.id === primarySession.dayId)
          : undefined;
        return {
          weekdayLabel,
          dateStr,
          hasLogged: daySessions.length > 0,
          primarySession,
          workoutTitle: matchedPlan?.title ?? primarySession?.dayTitle ?? null,
        };
      }),
    [plan, weekStart, sessions]
  );

  const recentSessions = useMemo(
    () =>
      Object.entries(sessions)
        .map(([key, session]) => {
          const day = plan.find((d) => d.id === session.dayId);
          const stats = day ? computeSessionStats(day, session) : null;
          return { key, session, day, stats };
        })
        .filter((item) => {
          if (!item.stats) return Object.keys(item.session.exercises).length > 0;
          return (
            item.stats.completedSets > 0 ||
            Boolean(item.session.sessionNote?.trim())
          );
        })
        .sort((a, b) => (a.session.date > b.session.date ? -1 : 1)),
    [sessions, plan]
  );

  const bestWeight = historyPoints.reduce((m, p) => Math.max(m, p.maxWeight), 0);
  const best1RM = historyPoints.reduce((m, p) => Math.max(m, p.est1RM), 0);
  const bestVolume = historyPoints.reduce((m, p) => Math.max(m, p.totalVolume), 0);
  const bestSeconds = historyPoints.reduce((m, p) => Math.max(m, p.maxSeconds), 0);
  const bestMinutes = historyPoints.reduce((m, p) => Math.max(m, p.totalMinutes), 0);

  const chartMetricValues = historyPoints.map((p) => {
    if (!activeEx) return 0;
    if (activeEx.trackingMode === 'timed_sec') return p.maxSeconds;
    if (activeEx.trackingMode === 'duration_min') return p.totalMinutes;
    return p.maxWeight > 0 ? p.maxWeight : p.totalReps;
  });

  const chartLabel = (() => {
    if (!activeEx) return '';
    if (activeEx.trackingMode === 'timed_sec') return 'Best Hold (seconds)';
    if (activeEx.trackingMode === 'duration_min') return 'Duration (minutes)';
    return bestWeight > 0 ? `Top Weight (${unit})` : 'Total Reps';
  })();

  const renderChart = () => {
    if (historyPoints.length < 2) return null;

    const width = 600;
    const height = 180;
    const padX = 36;
    const padY = 24;
    const minVal = Math.min(...chartMetricValues);
    const maxVal = Math.max(...chartMetricValues);
    const range = maxVal - minVal || 1;

    const coords = chartMetricValues.map((val, idx) => {
      const x =
        padX +
        (idx / Math.max(1, chartMetricValues.length - 1)) *
          (width - padX * 2);
      const y =
        height - padY - ((val - minVal) / range) * (height - padY * 2);
      return { x, y, val, date: historyPoints[idx].date };
    });

    const pathD = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');

    return (
      <figure className="chart-figure">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="trend-svg"
          role="img"
          aria-label={`${activeEx?.name ?? 'Exercise'} ${chartLabel} trend over ${historyPoints.length} sessions`}
        >
          <line
            x1={padX}
            y1={height - padY}
            x2={width - padX}
            y2={height - padY}
            className="chart-axis"
          />
          <line
            x1={padX}
            y1={padY}
            x2={width - padX}
            y2={padY}
            className="chart-grid"
          />
          <text x={padX - 6} y={padY + 4} textAnchor="end" className="chart-tick">
            {maxVal}
          </text>
          <text
            x={padX - 6}
            y={height - padY + 4}
            textAnchor="end"
            className="chart-tick"
          >
            {minVal}
          </text>
          <path d={pathD} fill="none" className="chart-line" />
          {coords.map((c, idx) => (
            <g key={`${c.date}-${idx}`}>
              <circle cx={c.x} cy={c.y} r={5} className="chart-dot">
                <title>
                  {c.date}: {c.val}
                </title>
              </circle>
            </g>
          ))}
        </svg>
        <figcaption className="chart-caption">
          {chartLabel} across {historyPoints.length} logged sessions (from{' '}
          {historyPoints[0].date} to {historyPoints[historyPoints.length - 1].date})
        </figcaption>
      </figure>
    );
  };

  return (
    <div className="history-view">
      {/* Weekly Adherence */}
      <section className="panel-card" aria-labelledby="week-heading">
        <div className="panel-card__head">
          <h2 id="week-heading" className="panel-card__title">
            <CalendarCheck size={18} aria-hidden="true" />
            <span>This Week&apos;s Adherence</span>
          </h2>
          <span className="panel-card__meta">
            {weekDays.filter((w) => w.hasLogged).length}/7 days logged
          </span>
        </div>

        <div className="week-strip">
          {weekDays.map(
            ({
              weekdayLabel,
              dateStr,
              hasLogged,
              primarySession,
              workoutTitle,
            }) => {
              const isToday = dateStr === todayStr;
              return (
                <button
                  key={dateStr}
                  type="button"
                  className={`week-pill ${hasLogged ? 'is-logged' : ''} ${
                    isToday ? 'is-today' : ''
                  }`}
                  onClick={() =>
                    onJumpToSession(
                      dateStr,
                      primarySession?.dayId ?? plan[0].id
                    )
                  }
                >
                  <span className="week-pill__day">{weekdayLabel}</span>
                  <span className="week-pill__date">{dateStr.slice(5)}</span>
                  <span className="week-pill__status">
                    {workoutTitle ? workoutTitle : isToday ? 'Today' : '—'}
                  </span>
                </button>
              );
            }
          )}
        </div>
      </section>

      {/* Exercise Progression */}
      <section className="panel-card" aria-labelledby="progress-heading">
        <div className="panel-card__head">
          <h2 id="progress-heading" className="panel-card__title">
            <TrendingUp size={18} aria-hidden="true" />
            <span>Exercise Progress &amp; Personal Records</span>
          </h2>
        </div>

        <div className="field-group">
          <label htmlFor="history-exercise-select" className="field-label">
            Select Exercise
          </label>
          <select
            id="history-exercise-select"
            className="select-input"
            value={activeEx?.id ?? ''}
            onChange={(e) => setSelectedExId(e.target.value)}
          >
            {plan.map((day) => (
              <optgroup key={day.id} label={day.title}>
                {day.exercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        {historyPoints.length === 0 ? (
          <p className="empty-state">
            No completed sessions logged yet for{' '}
            <strong>{activeEx?.name}</strong>. Log a set in the Workout tracker
            to start seeing progression trends and PRs.
          </p>
        ) : (
          <>
            <div className="pr-grid">
              <div className="pr-card">
                <span className="pr-card__label">Sessions</span>
                <span className="pr-card__value">{historyPoints.length}</span>
              </div>

              {activeEx?.trackingMode === 'weight_reps' && (
                <>
                  <div className="pr-card">
                    <span className="pr-card__label">
                      <Award size={14} aria-hidden="true" /> Best Weight
                    </span>
                    <span className="pr-card__value">
                      {bestWeight > 0 ? `${bestWeight} ${unit}` : 'BW'}
                    </span>
                  </div>
                  <div className="pr-card">
                    <span className="pr-card__label">Est. 1RM</span>
                    <span className="pr-card__value">
                      {best1RM > 0 ? `${best1RM} ${unit}` : '—'}
                    </span>
                  </div>
                  <div className="pr-card">
                    <span className="pr-card__label">Best Volume</span>
                    <span className="pr-card__value">
                      {bestVolume > 0 ? `${bestVolume} ${unit}` : '—'}
                    </span>
                  </div>
                </>
              )}

              {activeEx?.trackingMode === 'timed_sec' && (
                <div className="pr-card">
                  <span className="pr-card__label">Best Hold</span>
                  <span className="pr-card__value">{bestSeconds}s</span>
                </div>
              )}

              {activeEx?.trackingMode === 'duration_min' && (
                <div className="pr-card">
                  <span className="pr-card__label">Longest Session</span>
                  <span className="pr-card__value">{bestMinutes} min</span>
                </div>
              )}
            </div>

            {renderChart()}

            <div
              className="table-scroll"
              role="region"
              aria-label={`${activeEx?.name} history table`}
              tabIndex={0}
            >
              <table className="data-table">
                <caption>Logged sessions for {activeEx?.name}</caption>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Sets</th>
                    {activeEx?.trackingMode === 'weight_reps' && (
                      <th scope="col">Volume</th>
                    )}
                    <th scope="col">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {[...historyPoints].reverse().map((pt) => (
                    <tr key={pt.date}>
                      <td>{pt.date}</td>
                      <td>{pt.setsSummary}</td>
                      {activeEx?.trackingMode === 'weight_reps' && (
                        <td>
                          {pt.totalVolume > 0
                            ? `${pt.totalVolume} ${pt.unit}`
                            : '—'}
                        </td>
                      )}
                      <td>{pt.note || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Recent Workout Log */}
      <section className="panel-card" aria-labelledby="recent-heading">
        <div className="panel-card__head">
          <h2 id="recent-heading" className="panel-card__title">
            Recent Workout Sessions
          </h2>
          <span className="panel-card__meta">
            {recentSessions.length} total
          </span>
        </div>

        {recentSessions.length === 0 ? (
          <p className="empty-state">
            Your completed workouts will appear here chronologically.
          </p>
        ) : (
          <ul className="session-list">
            {recentSessions.map(({ key, session, day, stats }) => (
              <li key={key} className="session-item">
                <div className="session-item__main">
                  <div className="session-item__title-row">
                    <strong>{formatReadableDate(session.date)}</strong>
                    <span className="badge badge-target">
                      {day ? day.title : session.dayTitle}
                    </span>
                  </div>
                  <p className="session-item__meta">
                    {stats
                      ? `${stats.completedSets}/${stats.totalTargetSets} sets completed`
                      : 'Logged'}
                    {stats && stats.totalVolume > 0
                      ? ` · ${stats.totalVolume.toLocaleString()} ${session.unit} total volume`
                      : ''}
                    {session.sessionNote ? ` · "${session.sessionNote}"` : ''}
                  </p>
                </div>

                <div className="session-item__actions">
                  <button
                    type="button"
                    className="btn-chip"
                    onClick={() =>
                      onJumpToSession(session.date, session.dayId)
                    }
                  >
                    Open
                  </button>

                  {confirmDeleteKey === key ? (
                    <button
                      type="button"
                      className="btn-chip btn-danger-chip"
                      onClick={() => {
                        onDeleteSession(key);
                        setConfirmDeleteKey(null);
                      }}
                    >
                      Confirm Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-icon-sm"
                      onClick={() => setConfirmDeleteKey(key)}
                      aria-label={`Delete workout log from ${session.date}`}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
