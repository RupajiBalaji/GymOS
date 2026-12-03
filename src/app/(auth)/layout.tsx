import Link from 'next/link';
import { Dumbbell, CheckCircle2 } from 'lucide-react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-bg lg:grid-cols-2">
      {/* Desktop Left Brand Panel */}
      <div className="hidden flex-col justify-between border-r border-border bg-surface bg-gym-hatch p-10 lg:flex">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-accent text-accent-contrast">
            <Dumbbell className="h-5 w-5" />
          </div>
          <span className="font-display text-2xl font-bold tracking-wider text-text">GymOS</span>
        </Link>

        <div className="max-w-md space-y-6">
          <h1 className="font-display text-6xl font-bold leading-[0.95] tracking-wide text-text">
            TRAIN.
            <br />
            TRACK.
            <br />
            <span className="text-accent">REPEAT.</span>
          </h1>
          <ul className="space-y-3 text-sm text-muted">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
              <span>5-second wall QR check-ins with streak tracking</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
              <span>Personal workouts, PRs &amp; Indian diet diary — strictly private</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
              <span>Seamless gym shifting with full history preserved</span>
            </li>
          </ul>
        </div>

        <p className="text-xs text-muted">
          Multi-gym ERP &amp; Member Companion · Asia/Kolkata
        </p>
      </div>

      {/* Right Form Column */}
      <main id="main-content" className="flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="mb-8 flex items-center gap-2 lg:hidden">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-accent text-accent-contrast">
              <Dumbbell className="h-5 w-5" />
            </div>
            <span className="font-display text-2xl font-bold tracking-wider text-text">GymOS</span>
          </Link>
        </div>
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
