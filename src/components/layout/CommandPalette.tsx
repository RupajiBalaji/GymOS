'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import {
  LayoutDashboard,
  Users,
  UserPlus,
  QrCode,
  CalendarClock,
  ArrowLeftRight,
  Search,
  User,
} from 'lucide-react';
import { useDebouncedCallback } from 'use-debounce';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { listMembers } from '@/lib/api';
import { StatusBadge } from '@/components/shared/StatusBadge';
import type { MemberOverview } from '@/types/domain';

export function CommandPalette({
  gymId,
  slug,
}: {
  gymId?: string;
  slug?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [members, setMembers] = useState<MemberOverview[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const searchMembers = useDebouncedCallback(async (q: string) => {
    if (!gymId || q.trim().length < 2) {
      setMembers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await listMembers({ gymId, q: q.trim(), page: 1, pageSize: 8 });
      setMembers(res.members);
    } catch {
      setMembers([]);
    } finally {
      setLoading(false);
    }
  }, 150);

  const navigate = (href: string) => {
    setOpen(false);
    setQuery('');
    router.push(href);
  };

  const base = slug ? `/gym/${slug}` : '/admin';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden h-9 items-center gap-2 rounded-[10px] border border-border bg-surface-2 px-3 text-xs text-muted transition hover:text-text sm:inline-flex cursor-pointer"
        aria-label="Open quick search"
      >
        <Search className="h-3.5 w-3.5" />
        <span>Search members or jump…</span>
        <kbd className="ml-2 rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted">
          ⌘K
        </kbd>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="p-0 overflow-hidden max-w-xl">
          <DialogTitle className="sr-only">Command palette</DialogTitle>
          <Command shouldFilter={false} className="bg-surface text-text">
            <div className="flex items-center border-b border-border px-3">
              <Search className="mr-2 h-4 w-4 shrink-0 text-muted" />
              <Command.Input
                value={query}
                onValueChange={(v) => {
                  setQuery(v);
                  searchMembers(v);
                }}
                placeholder={gymId ? 'Search members by name or phone, or jump to page…' : 'Jump to page…'}
                className="flex h-12 w-full bg-transparent text-sm text-text placeholder:text-muted focus:outline-none"
              />
            </div>

            <Command.List className="max-h-80 overflow-y-auto p-2 space-y-2">
              {loading && (
                <p className="px-3 py-2 text-xs text-muted">Searching members…</p>
              )}

              {members.length > 0 && (
                <Command.Group heading="Members" className="text-xs font-semibold text-muted px-1">
                  {members.map((m) => (
                    <Command.Item
                      key={m.id}
                      onSelect={() => navigate(`${base}/members/${m.id}`)}
                      className="flex cursor-pointer items-center justify-between rounded-[8px] px-3 py-2 text-sm text-text aria-selected:bg-surface-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <User className="h-4 w-4 text-muted" />
                        <div>
                          <p className="font-medium">{m.full_name}</p>
                          {m.phone && <p className="font-mono text-xs text-muted">{m.phone}</p>}
                        </div>
                      </div>
                      <StatusBadge status={m.membership_state} />
                    </Command.Item>
                  ))}
                </Command.Group>
              )}

              {slug && (
                <Command.Group heading="Quick Actions" className="text-xs font-semibold text-muted px-1">
                  <Command.Item
                    onSelect={() => navigate(`${base}`)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-sm text-text aria-selected:bg-surface-2"
                  >
                    <LayoutDashboard className="h-4 w-4 text-muted" />
                    <span>Dashboard</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => navigate(`${base}/members/new`)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-sm text-text aria-selected:bg-surface-2"
                  >
                    <UserPlus className="h-4 w-4 text-accent" />
                    <span>Add member</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => navigate(`${base}/members`)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-sm text-text aria-selected:bg-surface-2"
                  >
                    <Users className="h-4 w-4 text-muted" />
                    <span>Members directory</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => navigate(`${base}/renewals`)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-sm text-text aria-selected:bg-surface-2"
                  >
                    <CalendarClock className="h-4 w-4 text-muted" />
                    <span>Renewals due</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => navigate(`${base}/shifts`)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-sm text-text aria-selected:bg-surface-2"
                  >
                    <ArrowLeftRight className="h-4 w-4 text-muted" />
                    <span>Gym shifts</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => navigate(`${base}/qr`)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-sm text-text aria-selected:bg-surface-2"
                  >
                    <QrCode className="h-4 w-4 text-muted" />
                    <span>Open QR poster</span>
                  </Command.Item>
                </Command.Group>
              )}
            </Command.List>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
