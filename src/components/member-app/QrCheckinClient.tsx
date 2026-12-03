'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  Flame,
  AlertCircle,
  Clock,
  MapPin,
  Phone,
  QrCode,
  RefreshCw,
  Dumbbell,
  UserX,
} from 'lucide-react';
import { checkinViaQr, getSimulatedLocation } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { formatDateIST } from '@/lib/format';
import { Button } from '@/components/ui/button';
import type { MyStats, QrCheckinResult } from '@/types/domain';

interface QrPayload {
  result: QrCheckinResult;
  stats: MyStats | null;
  crowd: number | null;
  gymPhone: string | null;
  userEmail: string | null;
}

export function QrCheckinClient({
  slug,
  gymName,
  checkinKey,
  geofenceEnforced,
  isAuthenticated,
}: {
  slug: string;
  gymName: string | null;
  checkinKey: string;
  geofenceEnforced: boolean;
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const [payload, setPayload] = useState<QrPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const runCheckin = useCallback(async () => {
    if (!isAuthenticated) {
      const nextUrl = `/g/${slug}/checkin${checkinKey ? `?k=${encodeURIComponent(checkinKey)}` : ''}`;
      router.replace(`/login?next=${encodeURIComponent(nextUrl)}`);
      return;
    }

    setLoading(true);
    setErrorMsg('');

    let lat: number | null = null;
    let lng: number | null = null;

    // Only attempt browser geolocation if simulated location is 'near' and geofence is enforced
    if (
      geofenceEnforced &&
      getSimulatedLocation() === 'near' &&
      typeof navigator !== 'undefined' &&
      'geolocation' in navigator
    ) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 4000,
            maximumAge: 15000,
          });
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } catch {
        // Mock API handles fallback when simulated location is 'near'
      }
    }

    try {
      const res = await checkinViaQr({ slug, key: checkinKey, lat, lng });
      setLoading(false);

      if (res.result.status === 'unauthenticated') {
        const nextUrl = `/g/${slug}/checkin${checkinKey ? `?k=${encodeURIComponent(checkinKey)}` : ''}`;
        router.replace(`/login?next=${encodeURIComponent(nextUrl)}`);
        return;
      }

      if (res.result.status === 'ok' && typeof navigator !== 'undefined') {
        try {
          const canVibrate =
            !('userActivation' in navigator) ||
            (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;
          if (canVibrate) navigator.vibrate?.(30);
        } catch {
          // ignore vibration intervention
        }
      }

      setPayload(res);
    } catch (err) {
      setLoading(false);
      setErrorMsg(toUserMessage(err));
    }
  }, [slug, checkinKey, geofenceEnforced, isAuthenticated, router]);

  useEffect(() => {
    void runCheckin();
  }, [runCheckin]);

  if (loading) {
    return (
      <main
        id="main-content"
        className="flex min-h-screen flex-col items-center justify-center bg-bg px-6 text-center"
      >
        <div className="flex h-20 w-20 animate-pulse items-center justify-center rounded-full border-2 border-accent bg-accent-soft text-accent">
          <Dumbbell className="h-9 w-9" />
        </div>
        <h1 className="mt-6 font-display text-2xl font-bold tracking-wide text-text">
          Checking you in{gymName ? ` at ${gymName}` : ''}…
        </h1>
        <p className="mt-1 text-sm text-muted">Verifying your pass</p>
      </main>
    );
  }

  if (errorMsg) {
    return (
      <main
        id="main-content"
        className="flex min-h-screen flex-col items-center justify-center bg-bg px-6 text-center"
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-danger-soft text-danger">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h1 className="mt-4 font-display text-3xl font-bold text-text">Check-in failed</h1>
        <p className="mt-2 max-w-xs text-sm text-muted">{errorMsg}</p>
        <Button onClick={runCheckin} className="mt-6" size="touch">
          <RefreshCw className="h-4 w-4" />
          Try again
        </Button>
      </main>
    );
  }

  const r = payload?.result;
  if (!r) return null;

  const firstName = r.member_name?.split(' ')[0] ?? 'Member';

  if (r.status === 'ok' || r.status === 'already') {
    const isOk = r.status === 'ok';
    return (
      <main
        id="main-content"
        className="flex min-h-screen flex-col items-center justify-between bg-bg bg-gym-hatch px-6 py-12 text-center"
      >
        <div />
        <div className="w-full max-w-sm space-y-6">
          <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border-4 border-accent bg-accent-soft text-accent shadow-lg">
            <Check className="h-12 w-12 stroke-[3]" />
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">{r.gym}</p>
            <h1 className="mt-1 font-display text-4xl font-bold tracking-wide text-text">
              {isOk ? `WELCOME, ${firstName}` : `ALREADY CHECKED IN`}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {isOk
                ? 'Have a great session on the floor.'
                : `You're already checked in today, ${firstName}.`}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-[14px] border border-border bg-surface p-3">
              <div className="flex items-center justify-center gap-1 text-ember">
                <Flame className="h-4 w-4 animate-flame" />
                <span className="font-mono text-2xl font-bold">
                  {payload?.stats?.current_streak ?? 1}
                </span>
              </div>
              <p className="mt-1 text-[11px] uppercase tracking-wider text-muted">Streak</p>
            </div>
            <div className="rounded-[14px] border border-border bg-surface p-3">
              <p className="font-mono text-2xl font-bold text-text">{r.days_left ?? 0}</p>
              <p className="mt-1 text-[11px] uppercase tracking-wider text-muted">Days Left</p>
            </div>
            <div className="rounded-[14px] border border-border bg-surface p-3">
              <p className="font-mono text-2xl font-bold text-accent">{payload?.crowd ?? 1}</p>
              <p className="mt-1 text-[11px] uppercase tracking-wider text-muted">In Gym</p>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <Button size="touch" className="w-full" asChild>
              <Link href="/app/workouts/new?from=checkin">
                <Dumbbell className="h-4 w-4" />
                Log Today&apos;s Workout
              </Link>
            </Button>
            <Button size="touch" variant="outline" className="w-full" asChild>
              <Link href="/app">Done</Link>
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted">GymOS · {formatDateIST(r.ends_on)} pass valid</p>
      </main>
    );
  }

  const renderIssue = () => {
    switch (r.status) {
      case 'expired':
        return {
          icon: <AlertCircle className="h-9 w-9 text-danger" />,
          bg: 'bg-danger-soft',
          title: 'Plan Expired',
          desc: r.last_ends_on
            ? `Your plan at ${r.gym} ended on ${formatDateIST(r.last_ends_on)}. Please renew at the front desk.`
            : `You don't have an active plan at ${r.gym}. Please renew at the front desk.`,
        };
      case 'pending_activation':
        return {
          icon: <Clock className="h-9 w-9 text-info" />,
          bg: 'bg-info-soft',
          title: 'Waiting for Activation',
          desc: `Your shift to ${r.gym} is approved. Ask the front desk to activate your plan.`,
        };
      case 'not_member':
        return {
          icon: <UserX className="h-9 w-9 text-ember" />,
          bg: 'bg-ember-soft',
          title: `Not a Member of ${r.gym}`,
          desc: `Ask the front desk to add your email (${payload?.userEmail ?? 'your account email'}) to link your pass.`,
        };
      case 'bad_key':
        return {
          icon: <QrCode className="h-9 w-9 text-danger" />,
          bg: 'bg-danger-soft',
          title: 'Outdated QR Poster',
          desc: 'This QR code has been rotated. Please scan the latest poster at the entrance.',
        };
      case 'location_required':
        return {
          icon: <MapPin className="h-9 w-9 text-ember" />,
          bg: 'bg-ember-soft',
          title: 'Location Required',
          desc: 'This gym requires location verification to check in. Allow location access and try again.',
        };
      case 'too_far':
        return {
          icon: <MapPin className="h-9 w-9 text-danger" />,
          bg: 'bg-danger-soft',
          title: 'Too Far From Gym',
          desc: `You appear to be ${r.distance_m ?? '?'} m away. Move closer to the gym entrance and try again.`,
        };
      default:
        return {
          icon: <AlertCircle className="h-9 w-9 text-danger" />,
          bg: 'bg-danger-soft',
          title: 'Gym Not Found',
          desc: 'This check-in link is invalid or the gym is inactive.',
        };
    }
  };

  const issue = renderIssue();

  return (
    <main
      id="main-content"
      className="flex min-h-screen flex-col items-center justify-center bg-bg px-6 text-center"
    >
      <div className="w-full max-w-sm space-y-5">
        <div className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full ${issue.bg}`}>
          {issue.icon}
        </div>
        <h1 className="font-display text-3xl font-bold text-text">{issue.title}</h1>
        <p className="text-sm text-muted leading-relaxed">{issue.desc}</p>

        <div className="space-y-2.5 pt-2">
          {(r.status === 'location_required' || r.status === 'too_far') && (
            <Button size="touch" className="w-full" onClick={runCheckin}>
              <RefreshCw className="h-4 w-4" />
              Try Again
            </Button>
          )}
          {payload?.gymPhone && (
            <Button size="touch" variant="outline" className="w-full" asChild>
              <a href={`tel:${payload.gymPhone}`}>
                <Phone className="h-4 w-4" />
                Call Front Desk
              </a>
            </Button>
          )}
          <Button size="touch" variant="ghost" className="w-full" asChild>
            <Link href="/app">Go to Member Home</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
