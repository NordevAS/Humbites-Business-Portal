'use client';
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
  type ReactNode,
} from 'react';
import {
  api,
  ApiError,
  errorMessage,
  watchOwnerAccess,
} from '@/lib/booking/client';
import type { AboutTranslations } from './truck-about';
import { businessTrucks } from './business-trucks';
import { managedBusinesses } from './managed-businesses';

export type BusinessOption = Option & {
  approvedAt?: string | null;
  commissionBps?: number;
  organizationNumber: string;
  email?: string;
  phoneNumber?: string;
  foodtruckCount?: number;
  canManage?: boolean;
  delegated?: boolean;
  limitedTrucks?: boolean;
};

export type Option = {
  aboutTranslations?: AboutTranslations;
  shortDescription?: string | null;
  description?: string | null;
  uuid: string;
  isDraft?: boolean;
  isDeactivated?: boolean;
  isSuspended?: boolean;
  id: string | number;
  name?: string;
  businessName?: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  logoUrl?: string | null;
};
export type User = { id: string | number; email: string; firstName?: string };

async function fetchBusinesses() {
  try {
    const result = await api<{ data: BusinessOption[] }>('owner/businesses');
    return await managedBusinesses(result.data);
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 404) return [];
    throw cause;
  }
}

function useSessionState() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');
  const [businesses, setBusinesses] = useState<BusinessOption[]>([]);
  const [fleet, setFleet] = useState<{
    business: string;
    trucks: Option[];
  } | null>(null);
  const fleetBusiness = useRef(fleet?.business);
  useLayoutEffect(() => {
    fleetBusiness.current = fleet?.business;
  }, [fleet?.business]);
  const clearSession = useCallback(() => {
    setUser(null);
    setBusinesses([]);
    setFleet(null);
    setError('');
  }, []);
  const startSession = useCallback(
    async (account: User, isActive: () => boolean = () => true) => {
      try {
        const items = await fetchBusinesses();
        if (!isActive()) return;
        setError('');
        setBusinesses(items);
      } catch (cause) {
        if (!isActive()) return;
        if (cause instanceof ApiError && cause.status === 401) throw cause;
        setError(errorMessage(cause));
        setBusinesses([]);
      }
      setUser(account);
    },
    [],
  );

  useLayoutEffect(() => {
    if (!user) return;
    let active = true;
    let refreshing = false;
    function expire() {
      active = false;
      clearSession();
    }
    async function recheck() {
      refreshing = true;
      try {
        const session = await api<{ data: User }>('owner/session');
        if (!active) return;
        if (String(session.data.id) !== String(user?.id)) {
          expire();
          return;
        }
        const allowed = await fetchBusinesses();
        if (!active) return;
        setError('');
        setBusinesses(allowed);
        const current = fleetBusiness.current;
        if (!current) return;
        if (!allowed.some((item) => String(item.id) === current)) {
          setFleet(null);
          return;
        }
        try {
          const trucks = await businessTrucks<Option>(current);
          if (active && current === fleetBusiness.current)
            setFleet({ business: current, trucks });
        } catch (cause) {
          if (!active) return;
          if (!(cause instanceof ApiError && [403, 404].includes(cause.status)))
            throw cause;
          setBusinesses((items) =>
            items.filter((item) => String(item.id) !== current),
          );
          setFleet((previous) =>
            previous?.business === current ? null : previous,
          );
        }
      } catch (cause) {
        if (!active) return;
        if (cause instanceof ApiError && cause.status === 403) {
          setBusinesses([]);
          setFleet(null);
        }
        setError(errorMessage(cause));
      } finally {
        refreshing = false;
      }
    }
    const unsubscribe = watchOwnerAccess((status) => {
      if (!active) return;
      if (status === 401) expire();
      else if (!refreshing) void recheck();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user, clearSession]);

  useEffect(() => {
    let alive = true;
    void api<{ data: User }>('owner/session')
      .then((result) => {
        if (alive) return startSession(result.data, () => alive);
      })
      .catch((e) => {
        if (!alive) return;
        if (e instanceof ApiError && e.status === 401) clearSession();
        else setError(errorMessage(e));
      })
      .finally(() => {
        if (alive) setChecking(false);
      });
    return () => {
      alive = false;
    };
  }, [clearSession, startSession]);

  return {
    user,
    setUser,
    checking,
    error,
    businesses,
    setBusinesses,
    startSession,
    clearSession,
    fleet,
    setFleet,
  };
}

const Session = createContext<ReturnType<typeof useSessionState> | null>(null);

export function OwnerSessionProvider({ children }: { children: ReactNode }) {
  const session = useSessionState();
  return <Session.Provider value={session}>{children}</Session.Provider>;
}

export function useOwnerSession() {
  const session = useContext(Session);
  if (!session) throw new Error('Missing OwnerSessionProvider');
  return session;
}
