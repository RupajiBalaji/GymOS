'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  getClientAuthContext,
  getDbRevision,
  getGymBySlug,
  subscribeAuth,
  subscribeDb,
  type ClientAuthContext,
} from '@/lib/api';
import type { AppRole, Gym } from '@/types/domain';

const EMPTY_AUTH: ClientAuthContext = {
  user: null,
  profile: null,
  isPlatformAdmin: false,
  staffRoles: [],
  memberships: [],
};

export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
  }, []);
  return hydrated;
}

export function useDbVersion(): number {
  return useSyncExternalStore(subscribeDb, getDbRevision, () => 0);
}

export function useAuth(): { hydrated: boolean; ctx: ClientAuthContext } {
  useDbVersion();
  const [hydrated, setHydrated] = useState(false);
  const [ctx, setCtx] = useState<ClientAuthContext>(EMPTY_AUTH);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const next = await getClientAuthContext();
        if (active) {
          setCtx(next);
          setHydrated(true);
        }
      } catch {
        if (active) {
          setCtx(EMPTY_AUTH);
          setHydrated(true);
        }
      }
    };
    void refresh();
    const unsub = subscribeAuth(() => {
      void refresh();
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  return { hydrated, ctx };
}

export function useGym(slug: string): {
  gym: Gym | null;
  role: AppRole | null;
  loading: boolean;
} {
  const { hydrated, ctx } = useAuth();
  const version = useDbVersion();
  const [state, setState] = useState<{
    gym: Gym | null;
    role: AppRole | null;
    loading: boolean;
  }>({ gym: null, role: null, loading: true });

  useEffect(() => {
    let active = true;
    if (!slug) {
      setState({ gym: null, role: null, loading: false });
      return;
    }
    if (!hydrated) {
      setState((prev) => ({ ...prev, loading: true }));
      return;
    }
    if (!ctx.user) {
      setState({ gym: null, role: null, loading: false });
      return;
    }
    setState((prev) => ({ ...prev, loading: true }));
    void getGymBySlug(slug)
      .then((res) => {
        if (active) {
          setState({
            gym: res?.gym ?? null,
            role: res?.role ?? null,
            loading: false,
          });
        }
      })
      .catch(() => {
        if (active) {
          setState({ gym: null, role: null, loading: false });
        }
      });
    return () => {
      active = false;
    };
  }, [slug, hydrated, ctx.user?.id, version]);

  return state;
}
