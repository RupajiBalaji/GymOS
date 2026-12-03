'use client';

import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/hooks/use-gymos';
import { getDefaultLandingPath } from '@/lib/api';
import { Button } from '@/components/ui/button';

export function Forbidden403({
  title = '403 — Access Denied',
  description = "You don't have permission to view this page.",
}: {
  title?: string;
  description?: string;
}) {
  const { ctx } = useAuth();
  const homePath = ctx.user ? getDefaultLandingPath(ctx) : '/login';

  return (
    <main
      id="main-content"
      className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center"
    >
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-danger/30 bg-danger-soft text-danger">
        <ShieldAlert className="h-8 w-8" />
      </div>
      <p className="font-mono text-xs uppercase tracking-widest text-danger">403 Forbidden</p>
      <h1 className="mt-1 font-display text-3xl font-bold tracking-wide text-text">{title}</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">{description}</p>
      <div className="mt-6 flex gap-3">
        <Button asChild>
          <Link href={homePath}>Go to My Home</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/login">Switch Account</Link>
        </Button>
      </div>
    </main>
  );
}
