'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Sliders,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Download,
  Upload,
  MapPin,
  QrCode,
  Zap,
  EyeOff,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  demoAddWalkInCheckins,
  exportDemoState,
  getDb,
  getDefaultLandingPath,
  getClientAuthContext,
  getSimulatedLocation,
  importDemoState,
  mockSignInAsEmail,
  resetDemoDb,
  setSimulatedLocation,
} from '@/lib/api';
import { useAuth } from '@/hooks/use-gymos';
import type { SimulatedLocationMode } from '@/types/domain';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const PANEL_OPEN_KEY = 'gymos.demo_panel_open';

export function DemoControlPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const { hydrated, ctx } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [simLoc, setSimLoc] = useState<SimulatedLocationMode>('near');
  const [selectedScanMember, setSelectedScanMember] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setOpen(window.localStorage.getItem(PANEL_OPEN_KEY) === 'true');
    setSimLoc(getSimulatedLocation());
  }, []);

  // Hide inside /demo iframes to keep iframes clean, and hide when printing
  const isEmbedded = typeof window !== 'undefined' && window.self !== window.top;
  if (!hydrated || isEmbedded || pathname === '/demo') return null;

  const db = getDb();
  const ironforge = db.gyms[0];
  const scanCandidates = db.members
    .filter((m) => m.gym_id === ironforge?.id && m.user_id !== null)
    .slice(0, 10);

  const toggleOpen = () => {
    const next = !open;
    setOpen(next);
    window.localStorage.setItem(PANEL_OPEN_KEY, String(next));
  };

  const handleSwitchUser = (email: string) => {
    if (!email) return;
    const res = mockSignInAsEmail(email);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    const nextCtx = getClientAuthContext();
    const target = getDefaultLandingPath(nextCtx);
    toast.success(`Viewing as ${email}`);
    router.push(target);
  };

  const handleLocChange = (mode: SimulatedLocationMode) => {
    setSimulatedLocation(mode);
    setSimLoc(mode);
    toast.success(`Simulated location: ${mode}`);
  };

  const handleSimulateScan = () => {
    const m = scanCandidates.find((c) => c.id === selectedScanMember) ?? scanCandidates[0];
    if (!m || !ironforge) return;
    const usr = db.users.find((u) => u.id === m.user_id);
    if (usr) {
      mockSignInAsEmail(usr.email);
    }
    const secret = db.gym_secrets.find((s) => s.gym_id === ironforge.id)?.checkin_key ?? '';
    router.push(`/g/${ironforge.slug}/checkin?k=${encodeURIComponent(secret)}`);
  };

  const handleAddWalkins = () => {
    const targetGym =
      db.gyms.find((g) => pathname.includes(g.slug)) ?? ironforge;
    if (!targetGym) return;
    const added = demoAddWalkInCheckins(targetGym.id, 5);
    if (added === 0) {
      toast.info('All eligible active members are already checked in today.');
    } else {
      toast.success(`Added ${added} walk-in check-ins at ${targetGym.name}`);
    }
  };

  const handleReset = () => {
    resetDemoDb();
    toast.success('Demo data reset to fresh seed');
    router.refresh();
  };

  const handleExport = () => {
    const json = exportDemoState();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gymos-demo-state.json';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported demo state');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importDemoState(String(reader.result ?? ''));
      if (!res.ok) {
        toast.error(res.error ?? 'Import failed');
        return;
      }
      toast.success('Demo state imported');
      router.refresh();
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const bottomOffset = pathname.startsWith('/app') ? 'bottom-18 sm:bottom-3' : 'bottom-3';

  if (hidden) {
    return (
      <button
        type="button"
        onClick={() => setHidden(false)}
        className={`print:hidden fixed ${bottomOffset} left-3 z-50 rounded-full border border-border bg-surface/90 px-2.5 py-1 text-[11px] font-medium text-muted shadow-md hover:text-text cursor-pointer`}
        aria-label="Show Demo Controls"
      >
        Demo
      </button>
    );
  }

  return (
    <div className={`print:hidden fixed ${bottomOffset} left-3 z-50 max-w-[320px]`}>
      {!open ? (
        <button
          type="button"
          onClick={toggleOpen}
          className="flex items-center gap-2 rounded-full border border-accent/40 bg-surface/95 px-3.5 py-2 text-xs font-semibold text-text shadow-lg backdrop-blur-md hover:border-accent cursor-pointer"
        >
          <Sliders className="h-3.5 w-3.5 text-accent" />
          <span>Demo: {ctx.user ? ctx.user.email.split('@')[0] : 'Guest'}</span>
          <ChevronUp className="h-3.5 w-3.5 text-muted" />
        </button>
      ) : (
        <div className="rounded-[14px] border border-border bg-surface/95 p-3.5 text-xs shadow-2xl backdrop-blur-md space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="flex items-center gap-1.5 font-display text-sm font-bold tracking-wide text-accent">
              <Sliders className="h-3.5 w-3.5" />
              Demo Controls
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setHidden(true)}
                aria-label="Hide panel"
                className="rounded p-1 text-muted hover:text-text cursor-pointer"
              >
                <EyeOff className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleOpen}
                aria-label="Collapse panel"
                className="rounded p-1 text-muted hover:text-text cursor-pointer"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Viewing as */}
          <div className="space-y-1">
            <label htmlFor="demo-user-select" className="text-[11px] font-semibold uppercase text-muted">
              Viewing as
            </label>
            <select
              id="demo-user-select"
              value={ctx.user?.email ?? ''}
              onChange={(e) => handleSwitchUser(e.target.value)}
              className="w-full rounded-[8px] border border-border bg-surface-2 px-2.5 py-1.5 text-xs text-text"
            >
              <option value="" disabled>Select demo user…</option>
              <option value="admin@gymos.test">Platform Admin (admin@gymos.test)</option>
              <option value="owner.ironforge@gymos.test">Owner · IronForge</option>
              <option value="desk.ironforge@gymos.test">Desk · IronForge</option>
              <option value="owner.pulse@gymos.test">Owner · Pulse Arena</option>
              <option value="desk.pulse@gymos.test">Desk · Pulse Arena</option>
              <option value="member1@gymos.test">Member · Priya (IronForge)</option>
              <option value="member2@gymos.test">Member · Rohan (Pulse)</option>
              <option value="expired.ironforge@gymos.test">Member · Vikram (Expired)</option>
              <option value="pending.ironforge@gymos.test">Member · Neha (Pending)</option>
            </select>
          </div>

          {/* Simulate Location */}
          <div className="space-y-1">
            <span className="flex items-center gap-1 text-[11px] font-semibold uppercase text-muted">
              <MapPin className="h-3 w-3" />
              Simulate Location (Geofence)
            </span>
            <div className="grid grid-cols-3 gap-1">
              {(['near', 'far', 'denied'] as SimulatedLocationMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleLocChange(mode)}
                  className={cn(
                    'rounded-[6px] border py-1 text-[11px] font-semibold capitalize cursor-pointer',
                    simLoc === mode
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border bg-surface-2 text-muted',
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Simulate Scan */}
          <div className="space-y-1">
            <span className="flex items-center gap-1 text-[11px] font-semibold uppercase text-muted">
              <QrCode className="h-3 w-3" />
              Simulate QR Scan (IronForge)
            </span>
            <div className="flex gap-1.5">
              <select
                value={selectedScanMember || scanCandidates[0]?.id || ''}
                onChange={(e) => setSelectedScanMember(e.target.value)}
                aria-label="Member to simulate scan as"
                className="flex-1 min-w-0 rounded-[8px] border border-border bg-surface-2 px-2 py-1 text-[11px] text-text"
              >
                {scanCandidates.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
              <Button size="sm" onClick={handleSimulateScan} className="h-7 px-2.5 text-[11px]">
                Scan
              </Button>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={handleAddWalkins} className="h-8 text-[11px]">
              <Zap className="h-3 w-3 text-accent" />
              +5 Check-ins
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleReset} className="h-8 text-[11px]">
              <RotateCcw className="h-3 w-3 text-ember" />
              Reset Data
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={handleExport} className="h-8 text-[11px]">
              <Download className="h-3 w-3" />
              Export JSON
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="h-8 text-[11px]"
            >
              <Upload className="h-3 w-3" />
              Import JSON
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImport}
              className="hidden"
            />
          </div>
        </div>
      )}
    </div>
  );
}
