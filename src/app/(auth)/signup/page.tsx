'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { signUp } from '@/lib/api';
import { sanitizeNextPath } from '@/lib/safe-redirect';
import { signupSchema } from '@/lib/validation/schemas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get('next');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const parsed = signupSchema.safeParse({
      fullName,
      email,
      password,
      phone: phone || undefined,
      consent,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid input');
      return;
    }

    const res = await signUp({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      password: parsed.data.password,
      phone: parsed.data.phone,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }

    toast.success('Account created! Any matching gym pass was linked automatically.');
    router.push(sanitizeNextPath(nextParam, '/app'));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Member Sign Up</CardTitle>
        <CardDescription>
          Use the same email you gave your gym desk to link your pass automatically.
        </CardDescription>
      </CardHeader>
      <CardContent>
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
            <Label htmlFor="signup-name">Full Name</Label>
            <Input
              id="signup-name"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Priya Sharma"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-email">Email</Label>
            <Input
              id="signup-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="demo.new@gymos.test"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-phone">Mobile Number (optional)</Label>
            <Input
              id="signup-phone"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              placeholder="9876543210"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-password">Password</Label>
            <div className="relative">
              <Input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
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

          <div className="flex items-start gap-2.5 pt-1">
            <Checkbox
              id="signup-consent"
              checked={consent}
              onCheckedChange={(v) => setConsent(v === true)}
            />
            <label htmlFor="signup-consent" className="text-xs leading-relaxed text-muted cursor-pointer">
              I agree to the{' '}
              <Link href="/terms" className="text-text underline" target="_blank">
                Terms
              </Link>{' '}
              &amp;{' '}
              <Link href="/privacy" className="text-text underline" target="_blank">
                Privacy Policy
              </Link>
              . My workout and diet data stays private to me.
            </label>
          </div>

          <Button type="submit" className="w-full" size="touch">
            Create account
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          Already have an account?{' '}
          <Link
            href={nextParam ? `/login?next=${encodeURIComponent(nextParam)}` : '/login'}
            className="font-semibold text-accent hover:underline"
          >
            Log in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<Card className="h-96 animate-pulse" />}>
      <SignupForm />
    </Suspense>
  );
}
