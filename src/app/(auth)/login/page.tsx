'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Eye,
  EyeOff,
  Shield,
  Crown,
  UserCheck,
  Smartphone,
  ChevronDown,
  ChevronUp,
  ArrowRight,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  getClientAuthContext,
  getDefaultLandingPath,
  mockSignIn,
  mockSignInAsEmail,
} from '@/lib/api';
import { sanitizeNextPath } from '@/lib/safe-redirect';
import { useHydrated } from '@/hooks/use-gymos';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const GYM_OPTIONS = [
  { short: 'ironforge', label: 'IronForge Fitness' },
  { short: 'pulse', label: 'Pulse Arena' },
  { short: 'titan', label: 'Titan Strength Club' },
  { short: 'zenith', label: 'Zenith Fitness Hub' },
  { short: 'atlas', label: 'Atlas Gym' },
];

const MEMBER_OPTIONS = [
  { email: 'member1@gymos.test', label: 'Priya · IronForge (Active)' },
  { email: 'member2@gymos.test', label: 'Rohan · Pulse Arena (Active)' },
  { email: 'member3@gymos.test', label: 'Arjun · Titan Club (Active)' },
  { email: 'expired.ironforge@gymos.test', label: 'Vikram · IronForge (Expired)' },
  { email: 'pending.ironforge@gymos.test', label: 'Neha · IronForge (Pending)' },
];

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hydrated = useHydrated();
  const nextParam = searchParams.get('next');

  const [ownerGym, setOwnerGym] = useState('ironforge');
  const [deskGym, setDeskGym] = useState('ironforge');
  const [memberEmail, setMemberEmail] = useState('member1@gymos.test');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showDemoList, setShowDemoList] = useState(false);
  const [error, setError] = useState('');

  const completeLogin = (mustChangePassword: boolean) => {
    if (mustChangePassword) {
      router.push('/account/password');
      return;
    }
    const nextSafe = sanitizeNextPath(nextParam, '');
    if (nextSafe) {
      router.push(nextSafe);
      return;
    }
    const ctx = getClientAuthContext();
    router.push(getDefaultLandingPath(ctx));
  };

  const handleQuickEnter = (targetEmail: string) => {
    if (!hydrated) return;
    const res = mockSignInAsEmail(targetEmail);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Signed in as ${targetEmail}`);
    completeLogin(res.user.must_change_password);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = mockSignIn(email, password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast.success('Welcome back');
    completeLogin(res.user.must_change_password);
  };

  return (
    <div className="space-y-6">
      {/* 4 Demo Access Cards */}
      <div className="space-y-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-wide text-text">
            One-Click Demo Access
          </h2>
          <p className="text-xs text-muted">
            Jump straight into any role — all data persists in your browser.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {/* Platform Admin */}
          <div className="flex flex-col justify-between rounded-[14px] border border-border bg-surface p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-info-soft text-info">
                <Shield className="h-4 w-4" />
              </div>
              <div>
                <p className="font-display text-base font-bold">Platform Admin</p>
                <p className="text-[11px] text-muted">Compare gyms &amp; onboard new locations</p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              className="w-full"
              onClick={() => handleQuickEnter('admin@gymos.test')}
            >
              Enter as Admin
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Gym Owner */}
          <div className="flex flex-col justify-between rounded-[14px] border border-border bg-surface p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-accent-soft text-accent">
                <Crown className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-base font-bold">Gym Owner</p>
                <select
                  value={ownerGym}
                  onChange={(e) => setOwnerGym(e.target.value)}
                  aria-label="Select gym for owner login"
                  className="mt-1 w-full rounded-[6px] border border-border bg-surface-2 px-2 py-1 text-xs text-text"
                >
                  {GYM_OPTIONS.map((g) => (
                    <option key={g.short} value={g.short}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              className="w-full"
              onClick={() => handleQuickEnter(`owner.${ownerGym}@gymos.test`)}
            >
              Enter as Owner
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Front Desk */}
          <div className="flex flex-col justify-between rounded-[14px] border border-border bg-surface p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-success-soft text-success">
                <UserCheck className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-base font-bold">Front Desk</p>
                <select
                  value={deskGym}
                  onChange={(e) => setDeskGym(e.target.value)}
                  aria-label="Select gym for desk login"
                  className="mt-1 w-full rounded-[6px] border border-border bg-surface-2 px-2 py-1 text-xs text-text"
                >
                  {GYM_OPTIONS.map((g) => (
                    <option key={g.short} value={g.short}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              className="w-full"
              onClick={() => handleQuickEnter(`desk.${deskGym}@gymos.test`)}
            >
              Enter as Desk
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Member */}
          <div className="flex flex-col justify-between rounded-[14px] border border-border bg-surface p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-ember-soft text-ember">
                <Smartphone className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-base font-bold">Member App</p>
                <select
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  aria-label="Select member account"
                  className="mt-1 w-full rounded-[6px] border border-border bg-surface-2 px-2 py-1 text-xs text-text"
                >
                  {MEMBER_OPTIONS.map((m) => (
                    <option key={m.email} value={m.email}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              className="w-full"
              onClick={() => handleQuickEnter(memberEmail)}
            >
              Enter as Member
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Email / Password Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Sign In With Email</CardTitle>
          <CardDescription>Or log in with a newly created staff/member account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && (
              <div
                role="alert"
                className="rounded-[10px] border border-danger/30 bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
              >
                {error}
              </div>
            )}

            <div className="space-y-1">
              <Label htmlFor="login-email">Email</Label>
              <Input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="desk.ironforge@gymos.test"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label htmlFor="login-password">Password</Label>
                <Link href="/forgot" className="text-xs text-accent hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pr-10"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted hover:text-text"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" variant="outline" className="w-full" size="touch">
              Log in
            </Button>
          </form>

          <div className="border-t border-border pt-3">
            <button
              type="button"
              onClick={() => setShowDemoList((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold text-muted hover:text-text cursor-pointer"
            >
              <span>Demo accounts (password: Demo@12345)</span>
              {showDemoList ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {showDemoList && (
              <div className="mt-2 rounded-[10px] bg-surface-2 p-3 font-mono text-[11px] text-muted space-y-1">
                <p>admin@gymos.test · Platform Admin</p>
                <p>owner.ironforge@gymos.test · Owner (also pulse, titan, zenith, atlas)</p>
                <p>desk.ironforge@gymos.test · Desk (also pulse, titan, zenith, atlas)</p>
                <p>member1@gymos.test · member2@gymos.test · member3@gymos.test</p>
              </div>
            )}
          </div>

          <p className="text-center text-sm text-muted">
            New member?{' '}
            <Link
              href={nextParam ? `/signup?next=${encodeURIComponent(nextParam)}` : '/signup'}
              className="font-semibold text-accent hover:underline"
            >
              Create member account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<Card className="h-96 animate-pulse" />}>
      <LoginContent />
    </Suspense>
  );
}
