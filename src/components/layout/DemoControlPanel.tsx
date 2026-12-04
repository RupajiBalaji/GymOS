'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Sliders,
  ChevronDown,
  ChevronUp,
  MapPin,
  EyeOff,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  getClientAuthContext,
  getDefaultLandingPath,
  getSimulatedLocation,
  setSimulatedLocation,
  signInAsDemo,
} from '@/lib/api';
import { useAuth } from '@/hooks/use-gymos';
import type { SimulatedLocationMode } from '@/types/domain';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const PANEL_OPEN_KEY = 'gymos.demo_panel_open';

const DEMO_ACCOUNTS = [
  { email: 'admin@gymos.test', label: 'Platform Admin' },
  { email: 'owner.ironforge@gymos.test', label: 'Owner · IronForge' },
  { email: 'desk.ironforge@gymos.test', label: 'Desk · IronForge' },
  { email: 'owner.pulse@gymos.test', label: 'Owner · Pulse Arena' },
  { email: 'desk.pulse@gymos.test', label: 'Desk · Pulse Arena' },
  { email: 'member1@gymos.test', label: 'Member · Priya (Active)' },
  { email: 'expired.ironforge@gymos.test', label: 'Member · Vikram (Expired)' },
  { email: 'pending.ironforge@gymos.test', label: 'Member · Neha (Pending)' },
];

export function DemoControlPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const { hydrated, ctx } = useAuth();

  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [simLoc, setSimLoc] = useState<SimulatedLocationMode>('near');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setOpen(window.localStorage.getItem(PANEL_OPEN_KEY) === 'true');
    setSimLoc(getSimulatedLocation());
  }, []);

  const isEmbedded = typeof window !== 'undefined' && window.self !== window.top;
  if (!hydrated || isEmbedded || pathname === '/demo') return null;

  const toggleOpen = () => {
    const next = !open;
    setOpen(next);
    window.localStorage.setItem(PANEL_OPEN_KEY, String(next));
  };

  const handleSwitchUser = async (email: string) => {
    if (!email) return;
    const res = await signInAsDemo(email);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    const nextCtx = await getClientAuthContext();
    const target = getDefaultLandingPath(nextCtx);
    toast.success(`Signed in as ${email}`);
    router.push(target);
  };

  const handleLocChange = (mode: SimulatedLocationMode) => {
    setSimulatedLocation(mode);
    setSimLoc(mode);
    toast.success(`Simulated location: ${mode}`);
  };

  const bottomOffset = pathname.startsWith('/app') ? 'bottom-18 sm:bottom-3' : 'bottom-3';

  if (hidden) {
    return (
      <button
        type="button"
        onClick={() => setHidden(false)}
        className={cn(
          'no-print fixed right-3 z-50 flex h-9 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3 text-xs font-medium text-muted shadow-lg hover:text-text',
          bottomOffset
        )}
      >
        <Sliders className="h-3.5 w-3.5 text-accent" />
        Demo
      </button>
    );
  }

  return (
    <div
      className={cn(
        'no-print fixed right-3 z-50 w-72 rounded-[14px] border border-border-strong bg-surface/95 shadow-2xl backdrop-blur-md',
        bottomOffset
      )}
    >
      <div className="flex items-center justify-between px-3 py-2">
        <button
          type="button"
          onClick={toggleOpen}
          className="flex items-center gap-1.5 text-xs font-semibold text-text"
        >
          <Sliders className="h-3.5 w-3.5 text-accent" />
          <span>Demo Controls</span>
          {open ? <ChevronDown className="h-3.5 w-3.5 text-muted" /> : <ChevronUp className="h-3.5 w-3.5 text-muted" />}
        </button>
        <button
          type="button"
          onClick={() => setHidden(true)}
          aria-label="Hide demo controls"
          className="rounded p-1 text-muted hover:text-text"
        >
          <EyeOff className="h-3.5 w-3.5" />
        </button>
      </div>

      {open && (
        <div className="space-y-3 border-t border-border p-3 text-xs">
          <div className="space-y-1">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
              Switch Demo Account
            </p>
            <select
              aria-label="Switch demo account"
              value={ctx.user?.email ?? ''}
              onChange={(e) => void handleSwitchUser(e.target.value)}
              className="w-full rounded-[8px] border border-border bg-elevated px-2.5 py-1.5 text-xs text-text"
            >
              <option value="">Select account…</option>
              {DEMO_ACCOUNTS.map((acc) => (
                <option key={acc.email} value={acc.email}>
                  {acc.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-muted">
              <MapPin className="h-3 w-3" />
              Simulated GPS (QR Scan)
            </p>
            <div className="grid grid-cols-3 gap-1">
              {(['near', 'far', 'denied'] as const).map((mode) => (
                <Button
                  key={mode}
                  type="button"
                  size="sm"
                  variant={simLoc === mode ? 'default' : 'outline'}
                  className="h-7 text-[11px] capitalize"
                  onClick={() => handleLocChange(mode)}
                >
                  {mode}
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
