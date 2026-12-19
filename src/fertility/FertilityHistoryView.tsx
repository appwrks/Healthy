import { useMemo, useState } from 'react';
import { CalendarCheck, Trash2 } from 'lucide-react';
import {
  FERTILITY_PLAN,
  MORNING_BREATHING_EXERCISES,
} from './fertilityPlan';
import {
  computeFertilityStats,
  fertilitySessionHasActivity,
  getFertilityDayPlan,
} from './fertilityStorage';
import { FertilityDayId, FertilityLocation, FertilitySession } from './types';
import {
  formatReadableDate,
  getStartOfWeekDateStr,
  getTodayDateStr,
  shiftDateStr,
} from '../utils/workoutHelpers';

const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface FertilityHistoryViewProps {
  sessions: Record<string, FertilitySession>;
  dailyBreathing: Record<string, Record<string, boolean>>;
  dailyWorkdayMovement: Record<string, Record<string, number>>;
  onJumpToSession: (
    date: string,
    dayId: FertilityDayId,
    location: FertilityLocation
  ) => void;
  onDeleteSession: (sessionKey: string) => void;
}

export function FertilityHistoryView({
  sessions,
  dailyBreathing,
  dailyWorkdayMovement,
  onJumpToSession,
  onDeleteSession,
}: FertilityHistoryViewProps) {
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const todayStr = getTodayDateStr();
  const weekStart = getStartOfWeekDateStr(todayStr);

  const weekDays = useMemo(
    () =>
      WEEKDAY_NAMES.map((weekdayLabel, idx) => {
        const dateStr = shiftDateStr(weekStart, idx);
        const daySessions = Object.values(sessions).filter(
          (s) => s.date === dateStr && fertilitySessionHasActivity(s)
        );
        const primary = daySessions[0];
        const bDone = Object.values(dailyBreathing[dateStr] ?? {}).filter(
          Boolean
        ).length;
        return {
          weekdayLabel,
          dateStr,
          primary,
          hasLogged: daySessions.length > 0 || bDone > 0,
          label: primary
            ? `${getFertilityDayPlan(primary.dayId).label}`
            : bDone > 0
              ? `Breath ${bDone}/3`
              : null,
        };
      }),
    [weekStart, sessions, dailyBreathing]
  );

  const recentSessions = useMemo(
    () =>
      Object.entries(sessions)
        .map(([key, session]) => {
          const day = getFertilityDayPlan(session.dayId);
          const stats = computeFertilityStats(day, session.location, session);
          return { key, session, day, stats };
        })
        .filter(
          (item) =>
            item.stats.completedSets > 0 ||
            Boolean(item.session.sessionNote?.trim())
        )
        .sort((a, b) => (a.session.date > b.session.date ? -1 : 1)),
    [sessions]
  );

  return (
    <div className="history-view">
      <section className="panel-card" aria-labelledby="f-week-heading">
        <div className="panel-card__head">
          <h2 id="f-week-heading" className="panel-card__title">
            <CalendarCheck size={18} aria-hidden="true" />
            <span>This Week&apos;s Fertility Routine</span>
          </h2>
          <span className="panel-card__meta">
            {weekDays.filter((w) => w.hasLogged).length}/7 active days
          </span>
        </div>

        <div className="week-strip">
          {weekDays.map(
            ({ weekdayLabel, dateStr, primary, hasLogged, label }) => {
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
                      primary?.dayId ?? FERTILITY_PLAN[0].id,
                      primary?.location ?? 'home'
                    )
                  }
                >
                  <span className="week-pill__day">{weekdayLabel}</span>
                  <span className="week-pill__date">{dateStr.slice(5)}</span>
                  <span className="week-pill__status">
                    {label ? label : isToday ? 'Today' : '—'}
                  </span>
                </button>
              );
            }
          )}
        </div>
      </section>

      <section className="panel-card" aria-labelledby="f-recent-heading">
        <div className="panel-card__head">
          <h2 id="f-recent-heading" className="panel-card__title">
            Logged Fertility Sessions
          </h2>
          <span className="panel-card__meta">
            {recentSessions.length} total
          </span>
        </div>

        {recentSessions.length === 0 ? (
          <p className="empty-state">
            Your logged Fertility workouts will appear here chronologically.
          </p>
        ) : (
          <ul className="session-list">
            {recentSessions.map(({ key, session, day, stats }) => {
              const breathingCount = MORNING_BREATHING_EXERCISES.filter(
                (b) => dailyBreathing[session.date]?.[b.id]
              ).length;
              const movementTotal = Object.values(
                dailyWorkdayMovement[session.date] ?? {}
              ).reduce((acc, v) => acc + v, 0);

              return (
                <li key={key} className="session-item">
                  <div className="session-item__main">
                    <div className="session-item__title-row">
                      <strong>{formatReadableDate(session.date)}</strong>
                      <span className="badge badge-target">
                        {day.label}: {day.title}
                      </span>
                      <span className="badge badge-muted">
                        {session.location === 'gym' ? 'Gym' : 'Home'}
                      </span>
                    </div>
                    <p className="session-item__meta">
                      {stats.completedSets}/{stats.totalTargetSets} sets
                      completed
                      {breathingCount > 0
                        ? ` · ${breathingCount}/3 morning breathing`
                        : ''}
                      {movementTotal > 0
                        ? ` · ${movementTotal} workday breaks`
                        : ''}
                      {session.sessionNote
                        ? ` · "${session.sessionNote}"`
                        : ''}
                    </p>
                  </div>

                  <div className="session-item__actions">
                    <button
                      type="button"
                      className="btn-chip"
                      onClick={() =>
                        onJumpToSession(
                          session.date,
                          session.dayId,
                          session.location
                        )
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
                        aria-label={`Delete fertility log from ${session.date}`}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
