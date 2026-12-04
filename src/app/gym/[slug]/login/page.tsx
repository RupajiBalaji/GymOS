'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Building2, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { getClientAuthContext, getGymPublicInfo, signIn, signOut } from '@/lib/api';
import { sanitizeNextPath } from '@/lib/safe-redirect';
import type { Gym } from '@/types/domain';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function GymStaffLoginPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const sp = useSearchParams();
  const slug = params.slug;
  const nextParam = sp.get('next');

  const [gym, setGym] = useState<Gym | null>(null);
  const [gymLoading, setGymLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void getGymPublicInfo(slug)
      .then((g) => {
        if (active) {
          setGym(g);
          setGymLoading(false);
        }
      })
      .catch(() => {
        if (active) setGymLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gym) return;
    setError('');
    setLoading(true);
    try {
      const res = await signIn(email, password);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const ctx = await getClientAuthContext();
      const hasGymAccess =
        ctx.isPlatformAdmin || ctx.staffRoles.some((r) => r.gym_id === gym.id);

      if (!hasGymAccess) {
        await signOut();
        setError(`This account does not have staff or owner access to ${gym.name}.`);
        return;
      }

      if (res.user.must_change_password) {
        router.push('/account/password');
        return;
      }

      const fallback = `/gym/${slug}`;
      const safeNext = sanitizeNextPath(nextParam, fallback);
      toast.success(`Signed in to ${gym.name}`);
      router.push(safeNext.startsWith(`/gym/${slug}`) ? safeNext : fallback);
    } catch {
      setError('Unable to sign in right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-bg bg-gym-hatch px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-text"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to GymOS
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-text">
            <Building2 className="h-3 w-3 text-accent" />
            Gym Staff Portal
          </span>
        </div>

        <Card className="border-border-strong shadow-xl">
          <CardHeader>
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-[12px] bg-accent/15 text-accent">
              <Building2 className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl">
              {gymLoading ? 'Loading gym…' : gym ? gym.name : 'Gym Not Found'}
            </CardTitle>
            <CardDescription>
              {gymLoading
                ? 'Loading gym portal…'
                : gym
                  ? `${gym.city ?? 'Partner Gym'} · Owner & Front Desk Sign In`
                  : `No active gym found for "${slug}".`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!gymLoading && !gym ? (
              <Button variant="outline" className="w-full" asChild>
                <Link href="/">Return Home</Link>
              </Button>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="rounded-[10px] border border-danger/30 bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
                  >
                    {error}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="gym-staff-email">Staff / Owner Email</Label>
                  <Input
                    id="gym-staff-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@gym.in"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="gym-staff-password">Password</Label>
                    <Link href="/forgot" className="text-xs text-accent hover:underline">
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Input
                      id="gym-staff-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-text"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Button type="submit" className="w-full" size="touch" disabled={loading || gymLoading}>
                  {loading ? 'Signing in…' : `Sign In to ${gym?.name ?? 'Gym'}`}
                </Button>

                <p className="text-center text-xs text-muted">
                  Are you a gym member?{' '}
                  <Link href="/login" className="text-accent hover:underline">
                    Use Member Sign In
                  </Link>
                </p>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
