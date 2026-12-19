import { ArrowRight, Dumbbell, Leaf, Settings } from 'lucide-react';

interface ProgramSelectorProps {
  weightUpNextTitle: string;
  fertilityUpNextTitle: string;
  fertilityLocation: 'home' | 'gym';
  onSelectProgram: (program: 'fertility' | 'weight') => void;
  onOpenSettings: () => void;
}

export function ProgramSelector({
  weightUpNextTitle,
  fertilityUpNextTitle,
  fertilityLocation,
  onSelectProgram,
  onOpenSettings,
}: ProgramSelectorProps) {
  return (
    <div className="app-shell">
      <a href="#program-heading" className="skip-link visually-hidden">
        Skip to program selection
      </a>

      <header className="app-header">
        <div className="app-header__inner">
          <div className="brand">
            <span className="brand__logo" aria-hidden="true">
              <Dumbbell size={20} />
            </span>
            <div>
              <span className="brand__name">Healthy</span>
              <span className="brand__tag">Daily Training &amp; Wellness</span>
            </div>
          </div>

          <div className="header-actions">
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

      <main className="app-main landing-main">
        <section className="landing-hero" aria-labelledby="program-heading">
          <p className="landing-hero__kicker">Select Your Program</p>
          <h1 id="program-heading" tabIndex={-1} className="landing-hero__title">
            What would you like to train today?
          </h1>
          <p className="landing-hero__subtitle">
            Each section keeps its own independent schedule, rotation, and log
            history.
          </p>
        </section>

        <div className="program-grid">
          <article className="program-card program-card--fertility">
            <div className="program-card__top">
              <span className="program-card__icon program-card__icon--fertility" aria-hidden="true">
                <Leaf size={24} />
              </span>
              <span className="badge badge-progress">
                {fertilityLocation === 'gym' ? 'Gym Plan' : 'Home Plan'}
              </span>
            </div>

            <h2 className="program-card__title">Fertility Exercise</h2>
            <p className="program-card__desc">
              5-day workout + 2-day rest &amp; slow down structure with Home and
              Gym tracks, daily morning pranayama breathing, and workday movement
              reminders.
            </p>

            <ul className="program-card__highlights">
              <li>Up next: <strong>{fertilityUpNextTitle}</strong></li>
              <li>Morning breathing: Bhramari, Nadi Shodhana &amp; Sheetali</li>
              <li>Home &amp; Gym workouts + Workday movement breaks</li>
            </ul>

            <button
              type="button"
              className="btn-primary program-card__cta program-card__cta--fertility"
              onClick={() => onSelectProgram('fertility')}
            >
              <span>Open Fertility Exercise</span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </article>

          <article className="program-card program-card--weight">
            <div className="program-card__top">
              <span className="program-card__icon program-card__icon--weight" aria-hidden="true">
                <Dumbbell size={24} />
              </span>
              <span className="badge badge-target">7-Workout Split</span>
            </div>

            <h2 className="program-card__title">Weight Training</h2>
            <p className="program-card__desc">
              Your strength and mobility rotation with weight inputs, quick rep
              presets (5–25 &amp; Till failure), rest timer, PR tracking, and
              customizable plan.
            </p>

            <ul className="program-card__highlights">
              <li>Up next: <strong>{weightUpNextTitle}</strong></li>
              <li>Upper/Lower A &amp; B + Mobility &amp; Conditioning</li>
              <li>Weights, reps, rest timer, and progress charts</li>
            </ul>

            <button
              type="button"
              className="btn-primary program-card__cta"
              onClick={() => onSelectProgram('weight')}
            >
              <span>Open Weight Training</span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </article>
        </div>
      </main>
    </div>
  );
}
