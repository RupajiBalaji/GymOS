'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { Maximize2, Minimize2, ArrowLeft, Flame, Megaphone } from 'lucide-react';
import { formatRelative } from '@/lib/format';
import { CrowdMeter } from '@/components/shared/CrowdMeter';
import { Button } from '@/components/ui/button';
import type { Announcement } from '@/types/domain';

interface LobbyCheckin {
  id: string;
  checked_in_at: string;
  members: { full_name: string } | null;
}

export function LobbyClient({
  slug,
  gymName,
  capacity,
  checkinKey,
  checkins,
  crowd,
  announcements,
}: {
  slug: string;
  gymName: string;
  capacity: number;
  checkinKey: string;
  checkins: LobbyCheckin[];
  crowd: number;
  announcements: Announcement[];
}) {
  const [svgMarkup, setSvgMarkup] = useState('');
  const [nowClock, setNowClock] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const checkinUrl = `${origin}/g/${slug}/checkin?k=${checkinKey}`;

  useEffect(() => {
    QRCode.toString(checkinUrl, {
      type: 'svg',
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 280,
      color: { dark: '#14161A', light: '#FFFFFF' },
    }).then(setSvgMarkup);
  }, [checkinUrl]);

  useEffect(() => {
    const updateClock = () => {
      setNowClock(
        new Date().toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
        }),
      );
    };
    updateClock();
    const t = setInterval(updateClock, 10_000);
    return () => clearInterval(t);
  }, []);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0B0C0E] text-[#F2F0EA] overflow-y-auto">
      <div className="flex items-center justify-between border-b border-[#262A32] px-6 py-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild className="text-[#8B909A] hover:text-white">
            <Link href={`/gym/${slug}`}>
              <ArrowLeft className="h-4 w-4" />
              Exit Lobby
            </Link>
          </Button>
          <h1 className="font-display text-2xl font-bold tracking-wider text-[#C8F031]">
            {gymName}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="font-mono text-2xl font-bold tabular-nums">{nowClock}</span>
          <Button
            variant="outline"
            size="icon"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen"
            className="border-[#262A32] bg-[#121418] text-white"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      <div className="grid flex-1 gap-6 p-6 lg:grid-cols-3">
        <div className="flex flex-col items-center justify-center rounded-[14px] border border-[#262A32] bg-[#121418] p-8 text-center">
          <p className="font-display text-2xl font-bold tracking-widest text-[#C8F031]">
            SCAN TO CHECK IN
          </p>
          <div className="my-6 rounded-2xl bg-white p-4">
            {svgMarkup && (
              <img
                src={`data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`}
                alt="Check-in QR"
                className="h-60 w-60"
              />
            )}
          </div>
          <p className="text-sm text-[#8B909A]">Point your phone camera at the QR code</p>
        </div>

        <div className="flex flex-col gap-6">
          <div className="rounded-[14px] border border-[#262A32] bg-[#121418] p-6">
            <p className="font-display text-sm font-semibold tracking-wider text-[#8B909A]">
              FLOOR CAPACITY
            </p>
            <p className="mt-2 font-mono text-6xl font-bold text-[#C8F031] tabular-nums">
              {crowd}
              <span className="text-2xl text-[#8B909A]"> / {capacity}</span>
            </p>
            <CrowdMeter inGym={crowd} capacity={capacity} className="mt-4" />
          </div>

          <div className="flex-1 rounded-[14px] border border-[#262A32] bg-[#121418] p-6">
            <div className="flex items-center gap-2 text-[#C8F031]">
              <Megaphone className="h-4 w-4" />
              <p className="font-display text-sm font-semibold tracking-wider">ANNOUNCEMENTS</p>
            </div>
            {announcements.length === 0 ? (
              <p className="mt-6 text-sm text-[#8B909A]">No announcements today. Have a great workout!</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {announcements.slice(0, 3).map((a) => (
                  <li key={a.id} className="border-l-2 border-[#C8F031] pl-3">
                    <p className="font-semibold text-white">{a.title}</p>
                    {a.body && <p className="mt-0.5 text-sm text-[#8B909A]">{a.body}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="rounded-[14px] border border-[#262A32] bg-[#121418] p-6">
          <p className="font-display text-sm font-semibold tracking-wider text-[#8B909A]">
            JUST CHECKED IN
          </p>
          {checkins.length === 0 ? (
            <p className="mt-8 text-center text-sm text-[#8B909A]">Waiting for check-ins…</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {checkins.map((c, idx) => (
                <li
                  key={c.id}
                  className={`flex items-center justify-between rounded-[10px] border p-3.5 ${
                    idx === 0
                      ? 'border-[#C8F031]/50 bg-[#25300A]/40'
                      : 'border-[#262A32] bg-[#1A1D23]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Flame className="h-4 w-4 text-[#FF6B35]" />
                    <span className="font-semibold text-white">
                      Welcome, {c.members?.full_name?.split(' ')[0] ?? 'Member'}
                    </span>
                  </div>
                  <span className="text-xs text-[#8B909A]">{formatRelative(c.checked_in_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
