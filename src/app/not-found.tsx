import Link from 'next/link';
import { Dumbbell } from 'lucide-react';

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 text-center"
    >
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface">
        <Dumbbell className="h-7 w-7 text-accent" />
      </div>
      <p className="font-mono text-xs uppercase tracking-widest text-muted">404</p>
      <h1 className="mt-1 font-display text-4xl font-bold tracking-wide text-text">
        Page Not Found
      </h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        The page you&apos;re looking for doesn&apos;t exist or has moved.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-[10px] bg-accent px-5 py-2.5 text-sm font-semibold text-accent-contrast transition hover:opacity-90"
      >
        Back to GymOS
      </Link>
    </main>
  );
}
