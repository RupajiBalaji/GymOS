'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Dumbbell,
  QrCode,
  ArrowRightLeft,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import { listActiveGyms } from '@/lib/api';
import { useHydrated } from '@/hooks/use-gymos';
import { Button } from '@/components/ui/button';

export default function LiveDemoStudioPage() {
  const hydrated = useHydrated();
  const deskRef = useRef<HTMLIFrameElement>(null);
  const memberRef = useRef<HTMLIFrameElement>(null);

  const [deskSrc, setDeskSrc] = useState('/gym/ironforge-kukatpally');
  const [memberSrc, setMemberSrc] = useState('/app');
  const [nonce, setNonce] = useState(0);
  const [ironforgeSlug, setIronforgeSlug] = useState('ironforge-kukatpally');

  useEffect(() => {
    void listActiveGyms().then((gyms) => {
      if (gyms[0]?.slug) setIronforgeSlug(gyms[0].slug);
    });
  }, []);

  if (!hydrated) {
    return <div className="min-h-screen bg-bg" />;
  }

  const navigateDesk = (path: string) => {
    setDeskSrc(path);
    setNonce((n) => n + 1);
  };

  const navigateMember = (path: string) => {
    setMemberSrc(path);
    setNonce((n) => n + 1);
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      {/* Top Scenario Strip */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              Exit Studio
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-accent text-accent-contrast">
              <Dumbbell className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-bold tracking-wider">
              Live Demo Studio
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigateMember('/app/scan')}
          >
            <QrCode className="h-3.5 w-3.5 text-accent" />
            1. Member Scan
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigateMember('/app/shift')}
          >
            <ArrowRightLeft className="h-3.5 w-3.5 text-info" />
            2. Request shift
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              navigateDesk(`/gym/${ironforgeSlug}/shifts`)
            }
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-success" />
            3. Desk shifts
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigateMember('/app/workouts/new')}
          >
            <Dumbbell className="h-3.5 w-3.5 text-ember" />
            4. Log workout
          </Button>
        </div>
      </header>

      {/* Dual Frame Split Screen */}
      <main id="main-content" className="flex flex-1 flex-col gap-4 p-4 lg:flex-row">
        {/* Left: Staff Desk (≈65%) */}
        <section className="flex flex-1 flex-col overflow-hidden rounded-[14px] border border-border bg-surface lg:w-[65%]">
          <div className="flex items-center justify-between border-b border-border bg-surface-2 px-3 py-2 text-xs text-muted">
            <span className="font-semibold text-text">Staff Desk · IronForge Fitness</span>
            <span className="font-mono text-[11px]">desk.ironforge@gymos.test</span>
          </div>
          <iframe
            key={`desk-${nonce}-${deskSrc}`}
            ref={deskRef}
            src={deskSrc}
            title="Staff Desk Live Preview"
            className="min-h-[680px] w-full flex-1 bg-bg"
          />
        </section>

        {/* Right: Phone Frame (390×800) */}
        <section className="flex items-center justify-center lg:w-[410px] shrink-0">
          <div className="flex h-[780px] w-[390px] max-w-full flex-col overflow-hidden rounded-[36px] border-4 border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-center border-b border-border bg-surface-2 py-2">
              <div className="h-1.5 w-16 rounded-full bg-border" />
            </div>
            <iframe
              key={`member-${nonce}-${memberSrc}`}
              ref={memberRef}
              src={memberSrc}
              title="Member App Live Preview"
              className="w-full flex-1 bg-bg"
            />
          </div>
        </section>
      </main>
    </div>
  );
}
