'use client';

import Link from 'next/link';
import {
  Dumbbell,
  QrCode,
  LineChart,
  Building2,
  ArrowRight,
  CheckCircle2,
  PlaySquare,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-gymos';
import { getDefaultLandingPath } from '@/lib/api';
import { Button } from '@/components/ui/button';

export default function HomePage() {
  const { hydrated, ctx } = useAuth();
  const landingHref = hydrated && ctx.user ? getDefaultLandingPath(ctx) : '/login';

  return (
    <div className="min-h-screen bg-bg text-text">
      <header className="sticky top-0 z-30 border-b border-border bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-accent text-accent-contrast">
              <Dumbbell className="h-5 w-5" />
            </div>
            <span className="font-display text-2xl font-bold tracking-wider">GymOS</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="ghost" asChild>
              <Link href="/demo">
                <PlaySquare className="h-4 w-4 text-accent" />
                Live Demo Studio
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/login">Log in</Link>
            </Button>
            {hydrated && ctx.user ? (
              <Button asChild>
                <Link href={landingHref}>Open App</Link>
              </Button>
            ) : (
              <Button asChild>
                <Link href="/signup">Sign up</Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border bg-gym-hatch py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
                  Built for Indian Gyms · Interactive Demo Ready
                </span>
                <h1 className="mt-4 font-display text-5xl font-bold leading-[0.95] tracking-wide sm:text-7xl">
                  TRAIN. TRACK. <span className="text-accent">REPEAT.</span>
                </h1>
                <p className="mt-4 max-w-xl text-base text-muted sm:text-lg">
                  The multi-gym ERP and member companion. 5-second wall QR check-ins, manual
                  subscription ledger with full audit trail, and private workout &amp; Indian diet
                  tracking.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Button size="lg" asChild>
                    <Link href="/demo">
                      <PlaySquare className="h-4 w-4" />
                      Try the Live Demo Studio
                    </Link>
                  </Button>
                  <Button size="lg" variant="outline" asChild>
                    <Link href="/login">
                      Enter as Admin / Staff / Member
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>

              {/* Member Pass Preview */}
              <div className="lg:col-span-5">
                <div className="rounded-[14px] border border-border bg-surface p-5 shadow-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        IronForge Fitness · Hyderabad
                      </p>
                      <p className="mt-0.5 font-display text-2xl font-bold">Member Pass</p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Active
                    </span>
                  </div>
                  <div className="my-4 ticket-divider" />
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-[10px] bg-surface-2 p-3">
                      <p className="font-mono text-2xl font-bold text-accent">12</p>
                      <p className="text-[11px] uppercase tracking-wider text-muted">Day Streak</p>
                    </div>
                    <div className="rounded-[10px] bg-surface-2 p-3">
                      <p className="font-mono text-2xl font-bold text-text">24</p>
                      <p className="text-[11px] uppercase tracking-wider text-muted">Days Left</p>
                    </div>
                    <div className="rounded-[10px] bg-surface-2 p-3">
                      <p className="font-mono text-2xl font-bold text-ember">18</p>
                      <p className="text-[11px] uppercase tracking-wider text-muted">In Gym Now</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3 Feature Sections */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-[14px] border border-border bg-surface p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-[10px] bg-accent-soft text-accent">
                <Building2 className="h-5 w-5" />
              </div>
              <h2 className="font-display text-2xl font-bold">Gym ERP</h2>
              <p className="mt-2 text-sm text-muted">
                Manual cash, UPI &amp; card subscription ledger, renewal alerts with one-tap
                WhatsApp reminders, peak-hour heatmaps, and immutable audit logs.
              </p>
            </div>

            <div className="rounded-[14px] border border-border bg-surface p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-[10px] bg-ember-soft text-ember">
                <QrCode className="h-5 w-5" />
              </div>
              <h2 className="font-display text-2xl font-bold">QR Attendance</h2>
              <p className="mt-2 text-sm text-muted">
                Print an A4 wall poster or run the Lobby Display. Members scan and check in under
                5 seconds — idempotent per day, with optional geofence protection.
              </p>
            </div>

            <div className="rounded-[14px] border border-border bg-surface p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-[10px] bg-info-soft text-info">
                <LineChart className="h-5 w-5" />
              </div>
              <h2 className="font-display text-2xl font-bold">Member Tracker</h2>
              <p className="mt-2 text-sm text-muted">
                Log sets with automatic PR detection, track Indian meals &amp; water, earn
                consistency badges, and keep your data private even if you shift gyms.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-muted sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} GymOS. Multi-gym platform.</p>
          <div className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-text">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-text">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
