'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  getClientAuthContext,
  getDbRevision,
  initFrameSession,
  subscribeAuth,
  subscribeDb,
  type ClientAuthContext,
} from '@/lib/api';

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
    initFrameSession();
    setHydrated(true);
  }, []);
  return hydrated;
}

export function useDbVersion(): number {
  return useSyncExternalStore(subscribeDb, getDbRevision, () => 0);
}

export function useAuth(): { hydrated: boolean; ctx: ClientAuthContext } {
  const hydrated = useHydrated();
  useDbVersion();
  const [ctx, setCtx] = useState<ClientAuthContext>(EMPTY_AUTH);

  useEffect(() => {
    const refresh = () => {
      setCtx(getClientAuthContext());
    };
    refresh();
    return subscribeAuth(refresh);
  }, []);

  return { hydrated, ctx };
}
