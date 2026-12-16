'use client';
import { AccountAvatar, AccountSettings } from './AccountSettings';
import { publishTruck } from './publish-truck';
import { OwnerContext } from './OwnerContext';
import { captureInvitation } from './invitation-link';
import { AcceptInvitation } from './AcceptInvitation';
import { BusinessMembers } from './BusinessMembers';
import { EditBusiness } from './EditBusiness';
import { BusinessFields } from './BusinessFields';
import { SocialLogin, ConfirmLink } from './SocialLogin';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import {
  businessUrl,
  ownerRoute,
  permittedByUuid,
  portalDestination,
} from './business-url';
import { businessTrucks } from './business-trucks';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Info,
  Building2,
  Trash2,
  Plus,
  ChartNoAxesColumn,
  LayoutDashboard,
  Inbox,
  MessagesSquare,
  CalendarDays,
  UtensilsCrossed,
  ImageIcon,
  Settings2,
  ArrowLeft,
  ArrowUpRight,
  ArrowRight,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Truck,
  Clock3,
  MapPin,
  Users,
  Check,
  Coins,
  Menu,
  X,
} from 'lucide-react';
import { bookingCancellation } from '@/lib/confirmation';
import { useConfirmation } from '@/components/ConfirmationProvider';
import Link from '@/components/AppLink';
import { useDemo } from '@/components/DemoProvider';
import { api, post, ApiError, errorMessage } from '@/lib/booking/client';
import {
  type BookingRecord,
  type Settings,
  type Payment,
  type OwnerOverview,
} from '@/lib/booking/types';
import { formatNok } from '@/domain';
import { dateLabel } from '@/features/booking/QuoteSummary';
import { SettingsForm } from './SettingsForm';
import { TruckWizard } from './TruckWizard';
import { TruckLocationForm, initialLocation } from './TruckLocationForm';
import { BookingTravelDetails } from './BookingTravelDetails';
import { BookingAgenda } from './BookingAgenda';
import { RoutePlanner } from './RoutePlanner';
import { OpeningHoursEditor } from './OpeningHoursEditor';
import { SellerInbox, type InboxHandle } from './SellerInbox';
import { MenuBuilder } from './MenuBuilder';
import { emptyMenu } from './menu-builder';
import { ImageManager } from './ImageManager';
import {
  paymentLabel,
  canCapture,
  canRelease,
} from '@/lib/booking/payment-state';
import './owner-dashboard.css';
import {
  inboxTabs,
  inboxLabel,
  bookingTab,
  paymentPage,
  type InboxTab,
} from '@/lib/booking/inbox';
import { ownerStatus } from '@/lib/booking/owner-status';
import { paymentIds, loadPayments } from '@/lib/booking/owner-payments';
import { useBookingStatuses } from './useBookingStatuses';
import { DateTile, Status } from './BookingPresentation';

import {
  useOwnerSession,
  type BusinessOption,
  type Option,
  type User,
} from './OwnerSession';
import { BookingStatistics } from './BookingStatistics';

type Tab =
  | 'messages'
  | 'overview'
  | 'inbox'
  | 'statistics'
  | 'calendar'
  | 'hours'
  | 'routes'
  | 'menu'
  | 'images'
  | 'settings';
const navigation = [
  { id: 'overview', label: 'Oversikt', icon: LayoutDashboard },
  { id: 'inbox', label: 'Forespørsler', icon: Inbox },
  { id: 'messages', label: 'Meldinger', icon: MessagesSquare },
  { id: 'calendar', label: 'Kalender', icon: CalendarDays },
  { id: 'statistics', label: 'Statistikk', icon: ChartNoAxesColumn },
  { id: 'hours', label: 'Åpningstider', icon: Clock3 },
  { id: 'routes', label: 'Ruteplanlegger', icon: MapPin },
  { id: 'menu', label: 'Meny', icon: UtensilsCrossed },
  { id: 'images', label: 'Bilder', icon: ImageIcon },
  { id: 'settings', label: 'Innstillinger', icon: Settings2 },
] as const;
const tabTitles: Record<Tab, { title: string; description: string }> = {
  overview: {
    title: 'Full oversikt. God flyt.',
    description:
      'Fra første forespørsel til gjennomført arrangement. Her er statusen for trucken din.',
  },
  inbox: {
    title: 'Neste gode samling.',
    description:
      'Se hvem som vil ha deg på besøk. Du bestemmer hvilke forespørsler du tar.',
  },
  messages: {
    title: 'Meldinger',
    description: 'Samtaler med kunder som har kontaktet deg fra menyen.',
  },
  calendar: {
    title: 'Kalender',
    description: 'Se bookinger og følg opp kundene dine.',
  },
  statistics: {
    title: 'Statistikk',
    description: 'Følg bookingene, se hvilke retter som er populære og beregn fortjenesten.',
  },
  hours: {
    title: 'Åpningstider',
    description: 'Tilpass ukeplan, fridager og bestillingsfrister.',
  },
  routes: {
    title: 'Ruteplanlegger',
    description: 'Velg hvor trucken tar oppdrag i ulike perioder.',
  },
  menu: {
    title: 'Meny',
    description:
      'Administrer priser og valggrupper, og se menyen slik kunden ser den.',
  },
  images: {
    title: 'Vis hva du byr på.',
    description: 'Gi kundene en smakebit på matvognen med gode bilder.',
  },
  settings: {
    title: 'Din truck. Dine rammer.',
    description: 'Kapasitet og arbeidsområde samlet på ett sted.',
  },
};
export function OwnerDashboard({ appleEnabled }: { appleEnabled: boolean }) {
  const pathname = usePathname();
  const { user, checking } = useOwnerSession();
  const router = useRouter();
  const params = useSearchParams();
  const destination = checking
    ? null
    : portalDestination(
        pathname,
        !!user,
        params.get('next'),
        params.get('tab') === 'messages',
      );
  useEffect(() => {
    // Capture before a signed-in recipient is redirected away from /login.
    captureInvitation();
    if (destination) router.replace(destination);
    window.addEventListener('hashchange', captureInvitation);
    return () => window.removeEventListener('hashchange', captureInvitation);
  }, [destination, router, pathname]);
  if (destination) return null;
  return (
    <Dashboard
      key={pathname + ':' + (user?.id ?? 'guest')}
      appleEnabled={appleEnabled}
      route={ownerRoute(pathname)}
    />
  );
}

function Dashboard({
  route,
  appleEnabled,
}: {
  appleEnabled: boolean;
  route: ReturnType<typeof ownerRoute>;
}) {
  const confirm = useConfirmation();
  const router = useRouter();
  const { reloadCatalogue, catalogue } = useDemo();
  const {
    user,
    checking,
    error: sessionError,
    businesses,
    setBusinesses,
    startSession,
    clearSession,
    fleet,
    setFleet,
  } = useOwnerSession();
  const params = useSearchParams();
  const pathname = usePathname();
  const registering = pathname === '/register';
  const resetting = pathname === '/forgot-password';
  const linking = resetting ? null : params.get('confirm');
  const [email, setEmail] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [code, setCode] = useState('');
  function sendCode() {
    return action(async () => {
      await post('owner/reset/request', { email });
      setCode('');
      setResetStep('confirm');
      setNotice(
        'Hvis kontoen finnes, får du en sekssifret kode på e-post. Den nyeste koden gjelder i 15 minutter.',
      );
    });
  }
  function reset(e: React.FormEvent) {
    e.preventDefault();
    if (resetStep === 'request') return void sendCode();
    void action(async () => {
      await post('owner/reset/confirm', {
        email,
        token: code,
        newPassword: password,
      });
      router.replace('/login?passwordChanged=1');
    });
  }
  const [password, setPassword] = useState('');
  const [businessFormKey, setBusinessFormKey] = useState(0);
  const businessDialog = useRef<HTMLDialogElement>(null);

  const selectedBusiness = permittedByUuid(businesses, route.business);
  const delegated = selectedBusiness?.delegated === true;
  const limited = selectedBusiness?.limitedTrucks === true;
  const pendingApproval = selectedBusiness?.approvedAt === null;
  const approvalNotice = pendingApproval && (
    <div className="business-approval" role="status">
      <strong>Bedriften venter på godkjenning</strong>
      Du kan legge til matvogner og gjøre klar menyen mens du venter.
    </div>
  );
  const business = selectedBusiness ? String(selectedBusiness.id) : '';
  const [creatingTruck, setCreatingTruck] = useState(false);
  const hasFleet = !!business && fleet?.business === business;
  const trucks = hasFleet ? fleet.trucks : [];
  const setTrucks = useCallback(
    (update: React.SetStateAction<Option[]>) => {
      setFleet((current) => {
        const previous = current?.business === business ? current.trucks : [];
        return {
          business,
          trucks: typeof update === 'function' ? update(previous) : update,
        };
      });
    },
    [business, setFleet],
  );
  const routedTruck = selectedBusiness && permittedByUuid(trucks, route.truck);
  const truck = routedTruck ? String(routedTruck.id) : '';
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [overview, setOverview] = useState<OwnerOverview | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [tab, setTab] = useState<Tab>(
    !limited && params.get('tab') === 'messages' ? 'messages' : 'overview',
  );
  const [messageRefresh, setMessageRefresh] = useState(0);
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [tab]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [coreLoading, setLoading] = useState(false);
  const loading = coreLoading || (!!business && !hasFleet && !error);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxError, setInboxError] = useState('');
  const [notice, setNotice] = useState('');
  const [dirty, setDirty] = useState(false);
  const [editorBusy, setEditorBusy] = useState(false);
  const [previewMinutes, setPreviewMinutes] = useState(60);
  const [locationDirty, setLocationDirty] = useState(false);
  const [locationBusy, setLocationBusy] = useState(false);
  const hasUnsavedEditorChanges = dirty || locationDirty;
  const anyEditorBusy = editorBusy || locationBusy;
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<InboxTab>('Ubesvart');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  // Separate generations prevent stale truck/filter responses from replacing current data.
  const coreSequence = useRef(0);
  const inboxSequence = useRef(0);
  const inboxRequest = useRef<AbortController | null>(null);
  const linkedBooking = useRef<string | null>(null);
  const [hasUnrefunded, setHasUnrefunded] = useState<boolean>();
  const inboxHandle = useRef<InboxHandle>(null);
  const [statisticsRevision, setStatisticsRevision] = useState(0);
  const [calendarRevision, setCalendarRevision] = useState(0);
  const actionRunning = useRef(false);
  const [payment, setPayment] = useState<{
    booking: BookingRecord;
    value: Payment | null;
  } | null>(null);
  const paymentKeys = useRef<Record<string, string>>({});
  const paymentHeading = useRef<HTMLHeadingElement | null>(null);
  const base =
    business && truck ? `owner/businesses/${business}/trucks/${truck}` : '';
  const selectedTruck = catalogue.find((item) => item.id === truck);
  const truckName =
    trucks.find((item) => String(item.id) === truck)?.name ?? 'Din foodtruck';
  useEffect(() => {
    if (!business || hasFleet) return;
    let alive = true;
    void businessTrucks<Option>(business)
      .then((items) => {
        if (!alive) return;
        setTrucks(items);
        setBusinesses((current) =>
          current.map((item) =>
            String(item.id) === business
              ? { ...item, foodtruckCount: items.length }
              : item,
          ),
        );
      })
      .catch((e) => {
        if (!alive) return;
        setError(errorMessage(e));
      });
    return () => {
      alive = false;
    };
  }, [business, hasFleet, setTrucks, setBusinesses]);
  const loadCore = useCallback(async () => {
    if (!base) return;
    const sequence = ++coreSequence.current;
    const [summary, configuration] = await Promise.all([
      api<{ data: OwnerOverview }>(`${base}/overview`),
      api<{ data: Settings | null }>(`${base}/booking-settings`),
    ]);
    if (sequence !== coreSequence.current) return;
    setOverview(summary.data);
    setSettings(configuration.data);
    reloadCatalogue();
  }, [base, reloadCatalogue, setSettings, setOverview]);
  const loadInbox = useCallback(async () => {
    if (!base) return;
    const sequence = ++inboxSequence.current;
    inboxRequest.current?.abort();
    const controller = new AbortController();
    inboxRequest.current = controller;
    const { signal } = controller;
    const group = inboxTabs[status];
    const split = group === 'UPCOMING' || group === 'CANCELLED';
    const fetchPage = (number: number) =>
      api<{
        data: BookingRecord[];
        pagination?: { totalPages: number; total: number };
      }>(
        `${base}/bookings?page=${number}&limit=${split ? 100 : 10}&status=${group}${query ? `&q=${encodeURIComponent(query)}` : ''}`,
        { signal },
      );
    let result = await fetchPage(split ? 1 : page);
    if (split) {
      const rows = result.data.slice();
      for (let n = 2; n <= (result.pagination?.totalPages ?? 1); n++) {
        if (signal.aborted) return;
        rows.push(...(await fetchPage(n)).data);
      }
      const payments = await loadPayments(
        delegated ? [] : paymentIds(rows, Date.now()),
        signal,
      );
      const enriched = rows.map((row) => ({
        ...row,
        paymentSummary: row.paymentSummary ?? payments.get(row.id) ?? null,
      }));
      if (signal.aborted) return;
      if (linkedBooking.current === query) {
        const linked = enriched.find((row) => row.id === query);
        linkedBooking.current = null;
        if (linked) {
          const actual = ownerStatus(linked, linked.paymentSummary);
          if (actual !== status) {
            setStatus(actual);
            return;
          }
        }
      }
      const filtered = paymentPage(enriched, status, page);
      result = filtered;
      if (group === 'CANCELLED' && !query)
        setHasUnrefunded(
          enriched.some(
            (row) => ownerStatus(row, row.paymentSummary) === 'Avlyst',
          ),
        );
      if (page > filtered.pagination.totalPages)
        setPage(filtered.pagination.totalPages);
    }
    if (sequence !== inboxSequence.current) return;
    setBookings(result.data);
    setTotalPages(result.pagination?.totalPages ?? 1);
    setTotal(result.pagination?.total ?? result.data.length);
  }, [base, page, status, query, delegated, setPage, setStatus]);
  const reloadCompleted = useCallback(() => {
    void loadInbox().catch((error) => setInboxError(errorMessage(error)));
  }, [loadInbox]);
  const displayStatus = useBookingStatuses(
    tab === 'inbox'
      ? bookings
      : tab === 'overview' && overview
        ? [...overview.recent, ...overview.upcoming]
        : [],
    calendarRevision,
    delegated,
    tab === 'inbox' && inboxTabs[status] === 'UPCOMING'
      ? reloadCompleted
      : undefined,
  );
  useEffect(() => {
    setPayment(null);
    setError('');
    setOverview(null);
    setHasUnrefunded(undefined);
    setSettings(null);
    if (!base) return;
    let alive = true;
    setLoading(true);
    void loadCore()
      .catch((e) => {
        if (!alive) return;
        setError(errorMessage(e));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      coreSequence.current++;
    };
  }, [base, loadCore]);
  useEffect(() => {
    if (!base || tab !== 'inbox') {
      setInboxLoading(false);
      return;
    }
    let alive = true;
    setInboxLoading(true);
    setInboxError('');
    void loadInbox()
      .catch((e) => {
        if (!alive) return;
        setInboxError(errorMessage(e));
      })
      .finally(() => {
        if (alive) setInboxLoading(false);
      });
    return () => {
      alive = false;
      inboxRequest.current?.abort();
      inboxSequence.current++;
    };
  }, [base, loadInbox, tab]);
  useEffect(() => {
    if (payment) paymentHeading.current?.focus();
  }, [payment]);
  async function refresh() {
    if (tab === 'messages') {
      setMessageRefresh((value) => value + 1);
      return;
    }
    setCalendarRevision((value) => value + 1);
    if (tab === 'statistics') setStatisticsRevision((value) => value + 1);
    await Promise.all([loadCore(), tab === 'inbox' && loadInbox()]);
    setInboxError('');
  }
  // The ref blocks double clicks before React renders the disabled button state.
  async function action(task: () => Promise<void>) {
    if (actionRunning.current) return;
    actionRunning.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      actionRunning.current = false;
      setBusy(false);
    }
  }
  // In-portal navigation must settle unsaved edits before unmounting the editor.
  async function guard(task: () => void) {
    if (busy || anyEditorBusy) return;
    if (
      hasUnsavedEditorChanges &&
      !(await confirm({
        title: 'Forkaste endringene?',
        message:
          'Du har endringer som ikke er lagret. Bli her for å lagre, eller forkast dem og gå videre.',
        tone: 'danger',
        confirmLabel: 'Forkast og gå videre',
      }))
    )
      return;
    setDirty(false);
    setLocationDirty(false);
    task();
  }
  function linkGuard(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (
      (!hasUnsavedEditorChanges && !anyEditorBusy) ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    void guard(() => router.push(href));
  }
  function changeTab(next: Tab) {
    setMobileMenuOpen(false);
    if (next === tab) return;
    void guard(() => {
      if (next === 'overview') {
        void loadCore().catch((e) => setError(errorMessage(e)));
      }
      setTab(next);
      setPayment(null);
      setNotice('');
    });
  }
  function showInbox(nextStatus: InboxTab = 'Ubesvart') {
    if (busy) return;
    linkedBooking.current = null;
    setStatus(nextStatus);
    setPage(1);
    setQuery('');
    setSearch('');
    setTab('inbox');
  }
  async function authenticate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    await action(async () => {
      if (registering) {
        await post('owner/register', {
          firstName: String(fields.get('firstName')).trim(),
          lastName: String(fields.get('lastName')).trim(),
          email,
          password,
        });
      }
      try {
        const result = await post<{ data: User }>('owner/login', {
          email,
          password,
        });
        setPassword('');
        await startSession(result.data);
      } catch (error) {
        if (!registering) throw error;
        router.replace('/login?registered=1');
      }
    });
  }
  function switchContext(item?: BusinessOption, foodtruck?: Option) {
    void guard(() => {
      setMobileMenuOpen(false);
      selectBusiness(item, foodtruck);
    });
  }
  function selectBusiness(item?: BusinessOption, foodtruck?: Option) {
    const href = businessUrl(item, foodtruck);
    if (!href) {
      setError(
        'Mangler gyldig UUID fra serveren. Last siden på nytt og prøv igjen.',
      );
      return;
    }
    router.push(href);
  }
  const truckActionDisabled =
    busy || loading || anyEditorBusy || hasUnsavedEditorChanges;
  const deactivated = routedTruck?.isDeactivated;
  const suspended = routedTruck?.isSuspended;
  const bookable =
    !suspended &&
    !pendingApproval &&
    !deactivated &&
    !routedTruck?.isDraft &&
    settings?.enabled;

  async function changeTruckState(
    change: 'activate' | 'deactivate' | 'delete',
  ) {
    if (!base || !selectedBusiness || truckActionDisabled) return;
    const deleting = change === 'delete';
    const disabling = change === 'deactivate';
    const verb = deleting ? 'Slett' : disabling ? 'Deaktiver' : 'Aktiver';
    const message = deleting
      ? 'Matvognen fjernes fra portalen og skjules for kundene med én gang. Den slettes permanent etter 30 dager. Bedriften og de andre matvognene beholdes.'
      : disabling
        ? 'Kundene kan ikke lenger finne matvognen eller sende nye forespørsler. Du kan aktivere den igjen med de samme innstillingene.'
        : pendingApproval
          ? 'Bedriften venter fortsatt på godkjenning.'
          : 'Matvognen blir synlig for kundene igjen. Innstillingene for forespørsler beholdes.';
    if (
      !(await confirm({
        title: `${verb} «${truckName}»?`,
        message,
        tone: deleting ? 'danger' : disabling ? 'warning' : 'success',
        confirmLabel: `${verb} matvogn`,
      }))
    )
      return;
    await action(async () => {
      if (deleting) {
        await api(base, { method: 'DELETE', body: '{}' });
        setFleet(null);
        router.replace(businessUrl(selectedBusiness) ?? '/portal');
      } else {
        await api(base, {
          method: 'PATCH',
          body: JSON.stringify({ isDeactivated: disabling }),
        });
        setTrucks((items) =>
          items.map((item) =>
            String(item.id) === truck
              ? { ...item, isDeactivated: disabling }
              : item,
          ),
        );
        setNotice(
          disabling ? 'Matvognen er deaktivert.' : 'Matvognen er aktivert.',
        );
      }
      reloadCatalogue();
    });
  }

  async function deleteBusiness() {
    if (!selectedBusiness || busy || loading) return;
    const name =
      selectedBusiness.name ?? selectedBusiness.businessName ?? 'bedriften';
    if (
      !(await confirm({
        title: `Slette «${name}»?`,
        message:
          'Alle matvognene deaktiveres med én gang. Bedriften og matvognene forsvinner fra portalen og slettes permanent etter 30 dager.',
        tone: 'danger',
        confirmLabel: 'Slett bedrift',
      }))
    )
      return;
    await action(async () => {
      await api(`owner/businesses/${business}`, {
        method: 'DELETE',
        body: '{}',
      });
      setFleet(null);
      setBusinesses((items) =>
        items.filter((item) => item.id !== selectedBusiness.id),
      );
      reloadCatalogue();
      router.replace('/portal');
    });
  }
  function openBusinessForm() {
    void guard(() => {
      setError('');
      setNotice('');
      businessDialog.current?.showModal();
    });
  }
  function createBusiness(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const value = (key: string) => String(fields.get(key) ?? '').trim();
    void action(async () => {
      const { data } = await post<{ data: BusinessOption }>(
        'owner/businesses',
        {
          name: value('name'),
          organizationNumber: value('organizationNumber'),
          email: value('email'),
          phoneNumber: value('phoneNumber'),
        },
      );
      businessDialog.current?.close();
      setBusinesses((current) => [
        ...current,
        { ...data, approvedAt: data.approvedAt ?? null, foodtruckCount: 0 },
      ]);
      selectBusiness(data);
      setNotice(`${data.name} er opprettet.`);
    });
  }
  async function logout() {
    await action(async () => {
      await post('owner/logout', {});
      setCreatingTruck(false);
      clearSession();
      router.replace('/login');

      setBookings([]);
      setOverview(null);
      setTab('overview');
    });
  }
  async function decide(
    booking: BookingRecord,
    decision: 'accept' | 'decline' | 'cancel',
  ) {
    if (busy) return;
    const approved = await confirm(
      decision === 'cancel'
        ? {
            tone: 'danger',
            ...bookingCancellation(
              document.documentElement.lang,
              booking.contact.companyName || booking.contact.name,
              booking.event.date,
              booking.event.startTime,
            ),
          }
        : {
            title:
              decision === 'accept'
                ? 'Godkjenne denne forespørselen?'
                : 'Avslå denne forespørselen?',
            message: `${booking.contact.name} · ${dateLabel(booking.event.date)}.`,
            tone: decision === 'accept' ? 'success' : 'danger',
            confirmLabel: decision === 'accept' ? 'Ja, godkjenn' : 'Ja, avslå',
          },
    );
    if (!approved) return;
    await action(async () => {
      await post(`${base}/bookings/${booking.id}/${decision}`, {});
      if (decision === 'cancel') setHasUnrefunded(undefined);
      await refresh();
      setNotice('Forespørselen er oppdatert.');
    });
  }
  async function inspectPayment(booking: BookingRecord) {
    await action(async () => {
      const config = await api<{ enabled: boolean }>('payment-config');
      if (!config.enabled) {
        setNotice(
          'Betaling er ikke aktivert. Ingen betalingshandling utføres.',
        );
        return;
      }
      try {
        const result = await api<{ data: Payment | null }>(
          `owner/payments/${booking.id}`,
        );
        setPayment({ booking, value: result.data });
      } catch (e) {
        if (e instanceof ApiError && e.status === 404)
          setPayment({ booking, value: null });
        else throw e;
      }
    });
  }
  async function paymentAction(kind: 'capture' | 'cancel' | 'refund') {
    if (!payment?.value) return;
    const current = payment;
    const labels = {
      capture: 'Belast hele gjenværende autoriserte beløpet',
      cancel: 'Frigi hele gjenværende reservasjon',
      refund: 'Refunder hele gjenværende belastede beløpet',
    };
    if (
      busy ||
      !(await confirm({
        title: 'Bekreft betalingshandling',
        message: `${labels[kind]} for denne forespørselen.`,
        tone: kind === 'capture' ? 'success' : 'danger',
        confirmLabel: {
          capture: 'Belast beløpet',
          cancel: 'Frigi beløpet',
          refund: 'Refunder beløpet',
        }[kind],
      }))
    )
      return;
    await action(async () => {
      const key = `${current.value!.id}:${kind}:${current.value!.authorizedMinor}:${current.value!.capturedMinor}:${current.value!.cancelledMinor}:${current.value!.refundedMinor}`;
      paymentKeys.current[key] ??= crypto.randomUUID();
      const result = await post<{ data: Payment }>(
        `owner/payments/${current.booking.id}/${kind}`,
        {},
        { 'Idempotency-Key': paymentKeys.current[key] },
      );
      setPayment({ ...current, value: result.data });
      await refresh();
      setNotice('Betalingsstatus er oppdatert fra betalingsleverandøren.');
    });
  }
  const requestToggle = settings && !routedTruck?.isDraft && (
    <button
      data-tone={settings.enabled ? 'warning' : 'success'}
      type="button"
      className="request-toggle"
      disabled={
        busy ||
        loading ||
        anyEditorBusy ||
        hasUnsavedEditorChanges ||
        !!suspended
      }
      onClick={() =>
        void action(async () => {
          const { data } = await api<{ data: Settings }>(
            `${base}/booking-settings`,
            {
              method: 'PATCH',
              body: JSON.stringify({ enabled: !settings.enabled }),
            },
          );
          setSettings(data);
          reloadCatalogue();
          setNotice(
            data.enabled
              ? 'Forespørsler er slått på.'
              : 'Forespørsler er slått av.',
          );
        })
      }
    >
      {settings.enabled ? 'Slå av forespørsler' : 'Slå på forespørsler'}
    </button>
  );
  const notices = (
    <>
      {(error || sessionError) && (
        <div role="alert" className="service-banner error">
          {error || sessionError}
        </div>
      )}
      {notice && (
        <div role="status" className="service-banner">
          {notice}
        </div>
      )}
    </>
  );
  if (checking)
    return (
      <main id="main" className="owner-portal business-home">
        <div className="owner-loading" role="status">
          Gjør klart eierverktøyet …
        </div>
      </main>
    );
  if (!user)
    return (
      <main id="main" className="owner-entry owner-portal">
        <div className="owner-entry-form">
          <Link
            href={resetting ? '/login' : '/'}
            replace={resetting}
            className="partner-brand"
          >
            Humbites
          </Link>
          {linking === 'google' || (appleEnabled && linking === 'apple') ? (
            <ConfirmLink provider={linking} />
          ) : resetting ? (
            <form key={resetStep} onSubmit={reset}>
              <h1>
                {resetStep === 'request' ? 'Glemt passord?' : 'Nytt passord'}
              </h1>
              {notices}
              {resetStep === 'request' ? (
                <label className="field">
                  <span>E-post</span>
                  <input
                    required
                    autoComplete="username"
                    type="email"
                    value={email}
                    disabled={busy}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
              ) : (
                <>
                  <label className="field">
                    <span>Kode sendt til {email}</span>
                    <span className="reset-digits">
                      <span className="reset-boxes" aria-hidden="true">
                        {Array.from({ length: 6 }, (_, index) => (
                          <span
                            key={index}
                            data-filled={index < code.length}
                            data-current={index === Math.min(code.length, 5)}
                          />
                        ))}
                      </span>
                      <input
                        required
                        dir="ltr"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="[0-9]{6}"
                        aria-describedby="reset-tip"
                        value={code}
                        onPaste={(event) => {
                          const digits = event.clipboardData
                            .getData('text')
                            .replace(/[^0-9]/g, '');
                          if (digits.length === 6) {
                            event.preventDefault();
                            setCode(digits);
                          }
                        }}
                        onChange={(event) =>
                          setCode(
                            event.target.value
                              .replace(/[^0-9]/g, '')
                              .slice(0, 6),
                          )
                        }
                      />
                    </span>
                    <small id="reset-tip">
                      Skriv inn eller lim inn alle seks sifrene.
                    </small>
                  </label>
                  <label className="field">
                    <span>Nytt passord (6–64 tegn)</span>
                    <input
                      required
                      type="password"
                      autoComplete="new-password"
                      minLength={6}
                      maxLength={64}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                </>
              )}
              <button data-tone="primary" className="button" disabled={busy}>
                {busy
                  ? 'Vent litt …'
                  : resetStep === 'request'
                    ? 'Send kode'
                    : 'Endre passord'}
              </button>
              {resetStep === 'confirm' && (
                <button
                  data-tone="secondary"
                  type="button"
                  className="partner-reset"
                  disabled={busy}
                  onClick={() => void sendCode()}
                >
                  Send ny kode
                </button>
              )}
              <Link href="/login" replace className="partner-reset">
                Tilbake til innlogging
              </Link>
            </form>
          ) : (
            <>
              <h1>
                {registering
                  ? 'Registrer deg som bedriftspartner'
                  : 'Logg inn som bedriftspartner'}
              </h1>
              {notices}
              {!registering && params.get('passwordChanged') === '1' && (
                <p role="status" className="partner-message">
                  Passordet er endret. Logg inn med det nye passordet.
                </p>
              )}
              {params.has('registered') && (
                <p role="status" className="partner-message">
                  Kontoen er opprettet. Logg inn for å fortsette.
                </p>
              )}
              <AcceptInvitation />
              <SocialLogin
                appleEnabled={appleEnabled}
                status={params.get('social')}
                busy={busy}
              />
              <form onSubmit={authenticate}>
                {registering && (
                  <>
                    <label className="field">
                      <span>Fornavn</span>
                      <input
                        required
                        name="firstName"
                        autoComplete="given-name"
                        maxLength={75}
                        pattern=".*\S.*"
                      />
                    </label>
                    <label className="field">
                      <span>Etternavn</span>
                      <input
                        required
                        name="lastName"
                        autoComplete="family-name"
                        maxLength={75}
                        pattern=".*\S.*"
                      />
                    </label>
                  </>
                )}
                <label className="field">
                  <span>E-post</span>
                  <input
                    required
                    autoComplete="username"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>{registering ? 'Passord (6–64 tegn)' : 'Passord'}</span>
                  <input
                    required
                    autoComplete={
                      registering ? 'new-password' : 'current-password'
                    }
                    minLength={registering ? 6 : undefined}
                    maxLength={registering ? 64 : undefined}
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
                {!registering && (
                  <Link
                    href="/forgot-password"
                    className="partner-reset forgot-password"
                    onClick={(event) => {
                      if (busy) event.preventDefault();
                    }}
                  >
                    Glemt passord?
                  </Link>
                )}
                <button data-tone="primary" disabled={busy} className="button">
                  {registering
                    ? busy
                      ? 'Oppretter konto …'
                      : 'Opprett konto'
                    : busy
                      ? 'Logger inn …'
                      : 'Logg inn'}
                </button>
              </form>
              <p className="partner-switch">
                {registering ? 'Har du konto? ' : 'Ny bedriftspartner? '}
                <Link
                  href={registering ? '/login' : '/register'}
                  onClick={(event) => {
                    if (busy) return event.preventDefault();
                    setPassword('');
                    setError('');
                    setNotice('');
                  }}
                >
                  {registering ? 'Logg inn' : 'Registrer deg'}
                </Link>
              </p>
            </>
          )}
        </div>
      </main>
    );
  if (pathname === '/account')
    return <AccountSettings appleEnabled={appleEnabled} />;
  const accountButton = (
    <button
      type="button"
      disabled={busy || anyEditorBusy}
      onClick={() => void guard(() => router.push('/account'))}
    >
      <AccountAvatar /> Min konto
    </button>
  );
  if (!selectedBusiness) {
    return (
      <main id="main" className="owner-portal business-home">
        <div className="business-home-inner">
          <header className="business-home-header">
            <Link href="/" className="owner-wordmark">
              Humbites
            </Link>
            {accountButton}
            <button disabled={busy} onClick={() => void logout()}>
              <LogOut size={17} /> Logg ut
            </button>
          </header>
          <h1>Velg bedrift</h1>
          <AcceptInvitation email={user.email} switchAccount={logout} />
          {!busy && !error && route.business && (
            <p role="alert">Bedriften finnes ikke, eller du mangler tilgang.</p>
          )}
          {notices}
          {busy ? (
            <p role="status">Henter bedrifter …</p>
          ) : (
            <div className="business-grid">
              {businesses.map((item) => (
                <button key={item.id} onClick={() => selectBusiness(item)}>
                  <Building2 size={24} aria-hidden="true" />
                  <span className="business-details">
                    <strong>
                      {item.name ?? item.businessName ?? `Bedrift ${item.id}`}
                    </strong>
                    <span>
                      Org.nr.{' '}
                      {item.organizationNumber?.replace(
                        /^(\d{3})(\d{3})(\d{3})$/,
                        '$1 $2 $3',
                      ) ?? '–'}
                    </span>
                    <span>
                      {item.foodtruckCount === 1
                        ? '1 matvogn'
                        : `${item.foodtruckCount ?? '–'} matvogner`}
                    </span>
                    {item.approvedAt === null && (
                      <span className="business-approval">
                        Venter på godkjenning
                      </span>
                    )}
                  </span>
                  <ArrowRight size={20} aria-hidden="true" />
                </button>
              ))}
              <button data-tone="primary" className="business-add" onClick={openBusinessForm}>
                <Plus size={22} aria-hidden="true" /> Opprett Bedrift
              </button>
            </div>
          )}
        </div>
        <dialog
          className="business-dialog"
          aria-labelledby="create-business-title"
          ref={businessDialog}
          onCancel={(event) => {
            if (busy) event.preventDefault();
            else setError('');
          }}
          onClose={(event) => {
            event.currentTarget.querySelector('form')?.reset();
            setBusinessFormKey((key) => key + 1);
          }}
        >
          <form
            onSubmit={createBusiness}
            autoComplete="off"
            onInput={() => {
              if (error) setError('');
            }}
          >
            <h2 id="create-business-title">Opprett bedrift</h2>
            <p>Humbites må godkjenne bedriften før den vises for kunder.</p>
            <BusinessFields key={businessFormKey} error={error} />
            <div className="business-dialog-actions">
              <button
                data-tone="neutral"
                className="button"
                type="button"
                disabled={busy}
                onClick={() => {
                  setError('');
                  businessDialog.current?.close();
                }}
              >
                Avbryt
              </button>
              <button
                data-tone="primary"
                type="submit"
                className="button button-primary"
                disabled={busy}
              >
                {busy ? 'Oppretter …' : 'Opprett bedrift'}
              </button>
            </div>
          </form>
        </dialog>
      </main>
    );
  }
  if (creatingTruck) {
    return (
      <TruckWizard
        businessName={
          selectedBusiness.name ?? selectedBusiness.businessName ?? 'Humbites'
        }
        path={`owner/businesses/${business}/trucks`}
        onCancel={() => setCreatingTruck(false)}
        onSaved={(created, warning) => {
          setBusinesses((current) =>
            current.map((item) =>
              String(item.id) === business
                ? { ...item, foodtruckCount: trucks.length + 1 }
                : item,
            ),
          );
          setTrucks((current) => [...current, created]);
          setCreatingTruck(false);
          setNotice(warning || `${created.name} er lagret som utkast.`);
        }}
      />
    );
  }
  if (!truck) {
    return (
      <main id="main" className="owner-portal business-home">
        <div className="business-home-inner">
          <header className="business-home-header">
            <button
              disabled={busy || anyEditorBusy}
              onClick={() =>
                void guard(() => {
                  selectBusiness();
                })
              }
            >
              <ArrowLeft size={18} /> Alle bedrifter
            </button>
            {accountButton}
            <button
              disabled={busy || anyEditorBusy}
              onClick={() => void guard(() => void logout())}
            >
              <LogOut size={17} /> Logg ut
            </button>
          </header>
          <div className="business-title-row">
            <h1>
              {selectedBusiness.name ??
                selectedBusiness.businessName ??
                `Bedrift ${business}`}
            </h1>
            {!delegated && (
              <EditBusiness
                key={business}
                business={selectedBusiness}
                disabled={busy || loading}
                onSaved={(updated) => {
                  setBusinesses((current) =>
                    current.map((item) =>
                      String(item.id) === business
                        ? { ...item, ...updated }
                        : item,
                    ),
                  );
                  setNotice('Bedriftsopplysningene er oppdatert.');
                  reloadCatalogue();
                }}
              />
            )}
          </div>
          {approvalNotice}
          {notices}
          {loading ? (
            <p role="status">Henter matvogner …</p>
          ) : (
            !error && (
              <>
                {route.truck && (
                  <p role="alert">
                    Matvognen finnes ikke, eller du mangler tilgang.
                  </p>
                )}
                <h2 className="truck-grid-title">
                  {trucks.length
                    ? 'Velg matvogn'
                    : delegated ? 'Ingen tilgjengelige matvogner' : 'Opprett din første matvogn'}
                </h2>
                <div className="business-grid truck-grid">
                  {trucks.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => selectBusiness(selectedBusiness, item)}
                    >
                      <TruckBadge url={item.logoUrl} />
                      <span className="business-details">
                        <strong>{item.name ?? `Matvogn ${item.id}`}</strong>
                        {item.city && <span>{item.city}</span>}
                        {item.isSuspended ? (
                          <span>Sperret av Humbites</span>
                        ) : item.isDeactivated ? (
                          <span>Deaktivert</span>
                        ) : (
                          item.isDraft && <span>Utkast</span>
                        )}
                      </span>
                      <ArrowRight size={20} aria-hidden="true" />
                    </button>
                  ))}
                  {!delegated && (
                    <button
                      data-tone="primary"
                      className="business-add"
                      onClick={() => {
                        setNotice('');
                        setCreatingTruck(true);
                      }}
                    >
                      <Plus size={22} aria-hidden="true" /> Opprett matvogn
                    </button>
                  )}
                </div>
                <BusinessMembers
                  key={business}
                  business={business}
                  businessName={selectedBusiness.name ?? selectedBusiness.businessName ?? 'bedriften'}
                  trucks={trucks}
                  user={user}
                />
              </>
            )
          )}
          {!delegated && !loading && (
            <footer className="business-delete">
              <button
                data-tone="danger"
                type="button"
                disabled={busy}
                onClick={() => void deleteBusiness()}
              >
                <Trash2 size={17} aria-hidden="true" /> Slett bedrift
              </button>
            </footer>
          )}
        </div>
      </main>
    );
  }
  return (
    <main id="main" className="owner-portal owner-shell">
      <aside
        className={`owner-sidebar ${mobileMenuOpen ? 'is-mobile-open' : ''}`}
      >
        <Link
          href="/"
          onClick={(e) => linkGuard(e, '/')}
          className="owner-wordmark"
          aria-label="Humbites bedriftsdashboard"
        >
          Humbites
        </Link>
        <OwnerContext
          disabled={busy || anyEditorBusy}
          business={{
            back: () => switchContext(),
            choices: businesses.map((item) => ({
              label: item.name ?? item.businessName ?? `Bedrift ${item.id}`,
              detail: item.organizationNumber
                ? `Org.nr. ${item.organizationNumber}`
                : undefined,
              current: item === selectedBusiness,
              select: () => switchContext(item),
            })),
          }}
          truck={{
            back: () => switchContext(selectedBusiness),
            choices: trucks.map((item) => ({
              label: item.name ?? `Matvogn ${item.id}`,
              detail: item.isSuspended
                ? 'Sperret av Humbites'
                : item.isDeactivated
                  ? 'Deaktivert'
                  : item.isDraft
                    ? 'Utkast'
                    : (item.city ?? undefined),
              current: item === routedTruck,
              select: () => switchContext(selectedBusiness, item),
            })),
          }}
        />
        <button
          type="button"
          className="owner-mobile-menu-toggle"
          aria-label={mobileMenuOpen ? 'Lukk meny' : 'Åpne meny'}
          aria-expanded={mobileMenuOpen}
          aria-controls="owner-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <nav id="owner-navigation" aria-label="Bedriftsmeny">
          {navigation.filter(item => !limited || item.id !== 'messages').map(({ id, label, icon: NavIcon }) => (
            <button
              key={id}
              disabled={busy || anyEditorBusy}
              className={tab === id ? 'active' : ''}
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => changeTab(id)}
            >
              <NavIcon size={20} />
              <span>{label}</span>
              {id === 'messages' && waiting > 0 && <b>{waiting}</b>}
              {id === 'inbox' && Boolean(overview?.counts.PENDING) && (
                <b>{overview!.counts.PENDING}</b>
              )}
            </button>
          ))}
        </nav>
        <div className="owner-sidebar-bottom">
          {accountButton}
          <button
            disabled={busy || anyEditorBusy}
            onClick={() => void guard(() => void logout())}
          >
            <LogOut size={18} /> Logg ut
          </button>
        </div>
      </aside>
      <div className="owner-workspace" data-tab={tab}>
        {approvalNotice}
        {base && (
          <>
            {suspended && (
              <div className="business-approval" role="status">
                <strong>Matvognen er sperret av Humbites</strong>
                Den er skjult for kunder. Bare Humbites kan oppheve sperren.
              </div>
            )}
            {routedTruck?.isDraft && (
              <div className="owner-draft">
                <div className="owner-draft-copy">
                  <Info size={22} aria-hidden="true" />
                  <div>
                    <strong>Matvognen er et utkast</strong>
                    <p>
                      {suspended || deactivated
                        ? 'Matvognen må være aktiv og uten sperrer før den kan publiseres.'
                        : pendingApproval
                          ? 'Etter publisering blir matvognen synlig og åpen for forespørsler så snart bedriften er godkjent.'
                          : 'Når du publiserer, blir matvognen synlig og åpen for forespørsler med én gang.'}
                    </p>
                    {hasUnsavedEditorChanges && (
                      <p>Lagre eller forkast endringene før du publiserer.</p>
                    )}
                  </div>
                </div>
                {!suspended && !deactivated && (
                  <button
                    data-tone="success"
                    type="button"
                    disabled={truckActionDisabled}
                    onClick={() =>
                      void action(async () => {
                        const published = await publishTruck(
                          base,
                          truckName,
                          pendingApproval,
                          confirm,
                        );
                        if (!published) return;
                        setSettings(published);
                        setTrucks((current) =>
                          current.map((item) =>
                            String(item.id) === truck
                              ? { ...item, isDraft: false }
                              : item,
                          ),
                        );
                        setNotice(
                          pendingApproval
                            ? 'Matvognen blir synlig og åpen for forespørsler når bedriften er godkjent.'
                            : 'Matvognen er publisert og åpen for forespørsler.',
                        );
                        reloadCatalogue();
                      })
                    }
                  >
                    Publiser matvogn <ArrowRight size={17} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
            {(!routedTruck?.isDraft || suspended || deactivated) && (
              <section
                className="owner-switcher"
                aria-label="Status for forespørsler"
              >
                <span className={`owner-bookable ${bookable ? 'open' : ''}`}>
                  <i />
                  {loading
                    ? 'Henter status'
                    : suspended
                      ? 'Sperret av Humbites'
                      : pendingApproval
                        ? 'Venter på godkjenning av bedriften'
                        : deactivated
                          ? 'Matvognen er deaktivert'
                          : bookable
                            ? 'Åpen for forespørsler'
                            : 'Forespørsler er slått av'}
                </span>
                {requestToggle}
              </section>
            )}
            <div className="owner-page-heading">
              <div>
                <span className="owner-kicker">
                  {truckName.toLocaleUpperCase('nb-NO')}
                </span>
                <h1>{tabTitles[tab].title}</h1>
                <p>{tabTitles[tab].description}</p>
              </div>
              <button
                data-tone="secondary"
                className="owner-refresh"
                disabled={
                  busy || anyEditorBusy || loading || inboxLoading || !base
                }
                onClick={() => void action(refresh)}
              >
                <RefreshCw size={18} /> Oppdater
              </button>
            </div>
          </>
        )}
        {notices}

        {base && (
          <div className="owner-content" aria-busy={loading}>
            {loading ? (
              <div className="owner-loading" role="status">
                <span className="owner-loading-mark" aria-hidden="true">
                  ✳
                </span>
                Henter truckens opplysninger …
              </div>
            ) : (
              <>
                {tab === 'overview' && overview && (
                  <>
                    <div className="owner-welcome">
                      <div>
                        <span className="owner-kicker">
                          KLAR FOR NESTE SERVERING?
                        </span>
                        <h2>
                          {overview.counts.PENDING > 0
                            ? `${overview.counts.PENDING} ${overview.counts.PENDING === 1 ? 'forespørsel venter' : 'forespørsler venter'} på deg.`
                            : 'En god dag starter med god oversikt.'}
                        </h2>
                        <p>
                          {overview.counts.PENDING > 0
                            ? 'Ta en titt på detaljene, sjekk kalenderen og gi kunden et svar.'
                            : 'Oppdater åpningstidene og menyen, så er trucken klar når neste forespørsel kommer.'}
                        </p>
                        <button
                          data-tone="primary"
                          className="button"
                          onClick={() =>
                            overview.counts.PENDING > 0
                              ? showInbox('Ubesvart')
                              : changeTab('hours')
                          }
                        >
                          {overview.counts.PENDING > 0
                            ? 'Se forespørslene'
                            : 'Endre åpningstider'}
                          <ArrowRight size={19} />
                        </button>
                      </div>
                      <div className="owner-welcome-art" aria-hidden="true">
                        {selectedTruck?.image ? (
                          <img src={selectedTruck.image} alt="" />
                        ) : (
                          <Truck size={86} />
                        )}
                      </div>
                    </div>
                    <div className="owner-metrics">
                      <button onClick={() => showInbox('Ubesvart')}>
                        <span>
                          <Clock3 size={19} /> Ubesvart
                        </span>
                        <strong>{overview.counts.PENDING}</strong>
                        <small>
                          Forespørsler som trenger deg{' '}
                          <ArrowUpRight size={16} />
                        </small>
                      </button>
                      <button
                        onClick={() =>
                          showInbox(
                            overview.upcoming.length
                              ? displayStatus(overview.upcoming[0])
                              : 'Fullført',
                          )
                        }
                      >
                        <span>
                          <Check size={19} /> Godkjente bookinger
                        </span>
                        <strong>{overview.counts.ACCEPTED}</strong>
                        <small>
                          Alle lagrede, godkjente oppdrag{' '}
                          <ArrowUpRight size={16} />
                        </small>
                      </button>
                      <button onClick={() => showInbox()}>
                        <span>
                          <Inbox size={19} /> Alle forespørsler
                        </span>
                        <strong>
                          {Object.values(overview.counts).reduce(
                            (sum, value) => sum + value,
                            0,
                          )}
                        </strong>
                        <small>
                          Samlet for denne trucken <ArrowUpRight size={16} />
                        </small>
                      </button>
                      <div className="owner-metric-value">
                        <span>
                          <Coins size={19} /> Godkjent ordreverdi
                        </span>
                        <strong>
                          {formatNok(overview.acceptedQuotedMinor)}
                        </strong>
                        <small>Prisgrunnlag, ikke innbetalt beløp</small>
                      </div>
                    </div>
                    <div className="owner-overview-grid">
                      <section className="owner-panel">
                        <div className="owner-panel-heading">
                          <div>
                            <span className="owner-kicker">DET SOM SKJER</span>
                            <h2>Kommende oppdrag</h2>
                          </div>
                          <button
                            className="owner-inline-link"
                            onClick={() => changeTab('calendar')}
                          >
                            Kalender <ArrowUpRight size={17} />
                          </button>
                        </div>
                        {overview.upcoming.length ? (
                          overview.upcoming.map((booking) => (
                            <button
                              className="owner-upcoming-row"
                              key={booking.id}
                              onClick={() => {
                                showInbox(displayStatus(booking));
                                linkedBooking.current = booking.id;
                                setQuery(booking.id);
                                setSearch(booking.id);
                              }}
                            >
                              <DateTile date={booking.event.date} />
                              <span>
                                <strong>{booking.contact.name}</strong>
                                <small>
                                  {booking.event.startTime} ·{' '}
                                  {booking.event.guestCount} gjester
                                </small>
                                <small>
                                  <MapPin size={14} />
                                  {booking.event.location.label}
                                </small>
                              </span>
                              <ArrowUpRight size={19} />
                            </button>
                          ))
                        ) : (
                          <div className="owner-empty compact">
                            <CalendarDays size={30} />
                            <h3>Plass til noe godt.</h3>
                            <p>Fremtidige, godkjente bookinger vises her.</p>
                          </div>
                        )}
                      </section>
                      <section className="owner-panel">
                        <div className="owner-panel-heading">
                          <div>
                            <span className="owner-kicker">SIST INNKOMMET</span>
                            <h2>Forespørsler</h2>
                          </div>
                          <button
                            className="owner-inline-link"
                            onClick={() => showInbox()}
                          >
                            Se alle <ArrowUpRight size={17} />
                          </button>
                        </div>
                        {overview.recent.length ? (
                          overview.recent.map((booking) => (
                            <button
                              className="owner-recent-row"
                              key={booking.id}
                              onClick={() => {
                                showInbox(displayStatus(booking));
                                linkedBooking.current = booking.id;
                                setQuery(booking.id);
                                setSearch(booking.id);
                              }}
                            >
                              <span>
                                <strong>{booking.contact.name}</strong>
                                <small>
                                  {dateLabel(booking.event.date)} ·{' '}
                                  {formatNok(booking.quote.totalMinor)}
                                </small>
                              </span>
                              <Status value={displayStatus(booking)} />
                            </button>
                          ))
                        ) : (
                          <div className="owner-empty compact">
                            <Inbox size={30} />
                            <h3>Innboksen er klar.</h3>
                            <p>
                              Nye kundeforespørsler vises her når
                              bookingtjenesten er tilkoblet.
                            </p>
                          </div>
                        )}
                      </section>
                    </div>
                    <div className="owner-quick-actions">
                      <button onClick={() => changeTab('menu')}>
                        <UtensilsCrossed size={25} />
                        <span>
                          <strong>En meny som frister</strong>
                          <small>
                            {settings?.menuBuilder?.groups.length ?? 0}{' '}
                            {settings?.menuBuilder?.groups.length === 1
                              ? 'valggruppe'
                              : 'valggrupper'}{' '}
                            · rediger menyen
                          </small>
                        </span>
                        <ArrowUpRight size={20} />
                      </button>
                      <button onClick={() => changeTab('hours')}>
                        <Clock3 size={25} />
                        <span>
                          <strong>Planlegg neste uke</strong>
                          <small>Åpningstider, pauser og unntak</small>
                        </span>
                        <ArrowUpRight size={20} />
                      </button>
                      <button onClick={() => changeTab('settings')}>
                        <Settings2 size={25} />
                        <span>
                          <strong>Rammene rundt maten</strong>
                          <small>Priser, kapasitet og riggtid</small>
                        </span>
                        <ArrowUpRight size={20} />
                      </button>
                    </div>
                  </>
                )}
                {tab === 'inbox' && (
                  <section>
                    <div className="inbox-toggle">
                      <strong>Nye forespørsler</strong>
                    </div>
                    <div
                      className="owner-request-tabs"
                      role="group"
                      aria-label="Forespørsler"
                    >
                      {(Object.keys(inboxTabs) as InboxTab[])
                        .filter(
                          (key) =>
                            key !== 'Avlyst' ||
                            status === key ||
                            (overview?.counts.CANCELLED &&
                              hasUnrefunded !== false),
                        )
                        .map((key) => (
                          <button
                            key={key}
                            disabled={busy}
                            aria-pressed={status === key}
                            onClick={() => {
                              setStatus(key);
                              setPage(1);
                            }}
                          >
                            {inboxLabel(key)}
                          </button>
                        ))}
                    </div>
                    <div className="owner-inbox-tools">
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (busy) return;
                          setPage(1);
                          setQuery(search.trim());
                        }}
                        className="owner-search"
                      >
                        <Search size={19} />
                        <input
                          aria-label="Søk i forespørsler"
                          disabled={busy}
                          placeholder="Navn, sted eller referanse"
                          maxLength={100}
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                        <button
                          data-tone="primary"
                          type="submit"
                          disabled={busy}
                        >
                          Søk
                        </button>
                      </form>
                      {query && (
                        <button
                          data-tone="neutral"
                          className="owner-inline-link"
                          disabled={busy}
                          onClick={() => {
                            setPage(1);
                            setSearch('');
                            setQuery('');
                          }}
                        >
                          Nullstill søk
                        </button>
                      )}
                    </div>
                    <div className="owner-inbox-meta">
                      <span role="status" aria-live="polite">
                        {inboxError
                          ? 'Forespørslene kunne ikke hentes'
                          : inboxLoading
                            ? 'Henter forespørsler …'
                            : `${total} ${total === 1 ? 'forespørsel' : 'forespørsler'}`}
                      </span>
                      <span>Ventende forespørsler reserverer ikke tid.</span>
                    </div>
                    {inboxError ? (
                      <div role="alert" className="service-banner error">
                        {inboxError}
                        <button
                          data-tone="secondary"
                          className="owner-inline-link"
                          disabled={busy}
                          onClick={() => void action(refresh)}
                        >
                          Prøv igjen
                        </button>
                      </div>
                    ) : inboxLoading ? (
                      <div className="owner-loading" role="status">
                        Oppdaterer innboksen …
                      </div>
                    ) : bookings.length === 0 ? (
                      <div className="owner-empty">
                        <Inbox size={36} />
                        <h2>
                          {query
                            ? 'Ingen treff i denne kategorien.'
                            : 'Ingen forespørsler her ennå.'}
                        </h2>
                        {query && <p>Prøv et annet søk eller bytt kategori.</p>}
                      </div>
                    ) : (
                      <div className="owner-booking-list">
                        {bookings.map((booking) => (
                          <article
                            className="owner-booking-card"
                            key={booking.id}
                          >
                            <details className="owner-request">
                              <summary className="owner-booking-header">
                                <span className="owner-request-info">
                                  <strong>{booking.contact.name}</strong>
                                  <Status value={displayStatus(booking)} />
                                  <span>
                                    {dateLabel(booking.event.date)} · kl.{' '}
                                    {booking.event.startTime} ·{' '}
                                    {booking.event.guestCount} gjester
                                  </span>
                                </span>
                                <strong className="owner-booking-price">
                                  {formatNok(booking.quote.totalMinor)}
                                </strong>
                                <ChevronRight size={20} />
                              </summary>
                              <div className="owner-booking-facts">
                                <span>
                                  <MapPin size={18} />
                                  {booking.event.location.label}
                                </span>
                                <span>
                                  <Users size={18} />
                                  {booking.event.guestCount} gjester ·{' '}
                                  {booking.quote.pricingModel === 'rental-v1'
                                    ? booking.quote.lines.length
                                    : booking.quote.portionCount}{' '}
                                  {booking.quote.pricingModel === 'rental-v1'
                                    ? 'retter valgt'
                                    : 'porsjoner (tidligere modell)'}
                                </span>
                                <span>
                                  <Clock3 size={18} />
                                  {booking.event.durationHours} timers servering
                                </span>
                                <span>
                                  {booking.quote.pricingModel === 'rental-v1'
                                    ? 'Leiepris inkl. transport/rigg'
                                    : 'Prisgrunnlag (tidligere modell)'}
                                </span>
                              </div>
                              <BookingTravelDetails
                                booking={booking}
                                home={initialLocation(
                                  trucks.find(
                                    (item) => String(item.id) === truck,
                                  ),
                                )}
                                path={base + '/bookings'}
                                revision={calendarRevision}
                              />
                              <div className="owner-booking-details">
                                <div>
                                  <dl>
                                    <dt>E-post</dt>
                                    <dd>
                                      <a href={`mailto:${booking.contact.email}`}>
                                        {booking.contact.email}
                                      </a>
                                    </dd>
                                    <dt>Telefon</dt>
                                    <dd>
                                      <a href={`tel:${booking.contact.phone}`}>
                                        {booking.contact.phone}
                                      </a>
                                    </dd>
                                    {booking.contact.companyName && (
                                      <>
                                        <dt>Bedrift</dt>
                                        <dd>{booking.contact.companyName}</dd>
                                      </>
                                    )}
                                    <dt>Referanse</dt>
                                    <dd className="owner-reference">
                                      {booking.id}
                                    </dd>
                                  </dl>
                                  <ul>
                                    {booking.quote.lines.map((line) => (
                                      <li key={line.itemId}>
                                        <span>
                                          {booking.quote.pricingModel ===
                                          'rental-v1'
                                            ? line.name
                                            : `${line.quantity} × ${line.name}`}
                                        </span>
                                        {booking.quote.pricingModel !==
                                          'rental-v1' && (
                                          <strong>
                                            {formatNok(line.lineTotalMinor)}
                                          </strong>
                                        )}
                                      </li>
                                    ))}
                                  </ul>
                                  {booking.event.notes && (
                                    <p className="owner-booking-note">
                                      {booking.event.notes}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </details>
                            <div className="owner-booking-actions">
                              {booking.status === 'PENDING' && (
                                <>
                                  <button
                                    data-tone="success"
                                    disabled={busy}
                                    className="button button-primary"
                                    onClick={() =>
                                      void decide(booking, 'accept')
                                    }
                                  >
                                    <Check size={18} /> Godkjenn
                                  </button>
                                  <button
                                    data-tone="danger"
                                    disabled={busy}
                                    className="button button-secondary"
                                    onClick={() =>
                                      void decide(booking, 'decline')
                                    }
                                  >
                                    Avslå
                                  </button>
                                </>
                              )}
                              {bookingTab(booking) === 'UPCOMING' && (
                                <button
                                  data-tone="danger"
                                  disabled={busy}
                                  className="owner-inline-link"
                                  onClick={() => void decide(booking, 'cancel')}
                                >
                                  Avlys
                                </button>
                              )}
                              <button
                                data-tone="secondary"
                                disabled={busy}
                                className="owner-payment-link"
                                onClick={() => void inspectPayment(booking)}
                              >
                                <Coins size={17} /> Betalingsstatus
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                    <div className="owner-pagination">
                      <button
                        data-tone="neutral"
                        aria-label="Forrige side"
                        disabled={busy || inboxLoading || page <= 1}
                        onClick={() => setPage((current) => current - 1)}
                      >
                        <ChevronLeft size={19} /> Forrige
                      </button>
                      <span>
                        Side {page} av {Math.max(1, totalPages)}
                      </span>
                      <button
                        data-tone="neutral"
                        disabled={busy || inboxLoading || page >= totalPages}
                        onClick={() => setPage((current) => current + 1)}
                      >
                        Neste <ChevronRight size={19} />
                      </button>
                    </div>
                    <p className="owner-subtle">
                      Ved godkjenning kontrolleres åpningstid, kapasitet og
                      andre bookinger på nytt.
                    </p>
                  </section>
                )}
                {!limited && (
                  <SellerInbox
                    ref={inboxHandle}
                    key={base}
                    path={base + '/messages'}
                    refresh={messageRefresh}
                    visible={tab === 'messages'}
                    onWaiting={setWaiting}
                    openMessages={(select) => {
                      if (tab === 'messages') return select();
                      void guard(() => {
                        setTab('messages');
                        setMobileMenuOpen(false);
                        setNotice('');
                        setPayment(null);
                        select();
                      });
                    }}
                    onDirty={setDirty}
                    onBusy={setEditorBusy}
                  />
                )}
                {tab === 'statistics' && (
                  <BookingStatistics
                    key={base}
                    base={base}
                    delegated={delegated}
                    revision={statisticsRevision}
                  />
                )}
                {tab === 'calendar' && (
                  <BookingAgenda
                    delegated={delegated}
                    key={base + '/bookings'}
                    path={base + '/bookings'}
                    revision={calendarRevision}
                    home={initialLocation(
                      trucks.find((item) => String(item.id) === truck),
                    )}
                    busy={busy || anyEditorBusy}
                    decide={decide}
                    inspectPayment={inspectPayment}
                    message={(id, name) => {
                      void guard(() => {
                        inboxHandle.current?.openThread(id, name);
                        setTab('messages');
                        setMobileMenuOpen(false);
                        setNotice('');
                        setPayment(null);
                      });
                    }}
                  />
                )}
                {tab === 'routes' && settings && (
                  <RoutePlanner
                    key={base}
                    path={`${base}/booking-settings`}
                    settings={settings}
                    home={routedTruck?.city}
                    onDirty={setDirty}
                    onBusy={setEditorBusy}
                    onSaved={setSettings}
                    editHome={() => changeTab('settings')}
                  />
                )}
                {tab === 'hours' && (
                  <OpeningHoursEditor
                    key={base}
                    path={`${base}/booking-settings`}
                    initial={settings}
                    onDirtyChange={setDirty}
                    onBusyChange={setEditorBusy}
                    onSaved={() => {
                      setNotice('Åpningstidene er lagret.');
                      void loadCore().catch((e) => setError(errorMessage(e)));
                    }}
                  />
                )}
                {tab === 'settings' && (
                  <>
                    <TruckLocationForm
                      serviceMinutes={previewMinutes}
                      key={`${base}-location`}
                      path={base}
                      initial={trucks.find((item) => String(item.id) === truck)}
                      onDirtyChange={setLocationDirty}
                      onBusyChange={setLocationBusy}
                      onSaved={() => {
                        setNotice(
                          'Truckens adresse og kartposisjon er lagret.',
                        );
                        reloadCatalogue();
                        void businessTrucks<Option>(business)
                          .then(setTrucks)
                          .catch((cause) => setError(errorMessage(cause)));
                      }}
                    />
                    <SettingsForm
                      onMinutesChange={setPreviewMinutes}
                      key={base}
                      path={`${base}/booking-settings`}
                      initial={settings}
                      onDirtyChange={setDirty}
                      onBusyChange={setEditorBusy}
                      onSaved={() => {
                        setNotice('Innstillingene er lagret.');
                        void loadCore().catch((e) => setError(errorMessage(e)));
                      }}
                    />
                    <section className="owner-panel truck-management">
                      <h2>Administrer matvognen</h2>
                      {hasUnsavedEditorChanges && (
                        <p>Lagre eller forkast endringene først.</p>
                      )}
                      {!suspended && !routedTruck?.isDraft && (
                        <div>
                          <p>
                            {deactivated
                              ? 'Matvognen er skjult for kundene. Innstillingene er bevart.'
                              : 'Skjul matvognen for kundene til du aktiverer den igjen.'}
                          </p>
                          <button
                            data-tone={deactivated ? 'success' : 'warning'}
                            type="button"
                            className="button"
                            disabled={truckActionDisabled}
                            onClick={() =>
                              void changeTruckState(
                                deactivated ? 'activate' : 'deactivate',
                              )
                            }
                          >
                            {deactivated
                              ? 'Aktiver matvogn'
                              : 'Deaktiver matvogn'}
                          </button>
                        </div>
                      )}
                      {!delegated && (
                        <div className="business-delete">
                          <p>
                            Fjern matvognen fra portalen nå og slett den permanent
                            etter 30 dager.
                          </p>
                          <button
                            data-tone="danger"
                            type="button"
                            disabled={truckActionDisabled}
                            onClick={() => void changeTruckState('delete')}
                          >
                            <Trash2 size={17} aria-hidden="true" /> Slett matvogn
                          </button>
                        </div>
                      )}
                    </section>
                  </>
                )}
                {tab === 'menu' && (
                  <MenuBuilder
                    commissionBps={selectedBusiness.commissionBps ?? 1500}
                    key={base}
                    fixedFeeMinor={settings?.fixedFeeMinor ?? 0}
                    initial={settings?.menuBuilder ?? emptyMenu}
                    path={`${base}/booking-settings`}
                    busy={editorBusy}
                    onBusy={setEditorBusy}
                    onDirty={setDirty}
                    onSaved={loadCore}
                  />
                )}
                {tab === 'images' && (
                  <ImageManager
                    key={base}
                    path={`${base}/media`}
                    onSaved={reloadCatalogue}
                    onDirtyChange={setDirty}
                    onBusyChange={setEditorBusy}
                  />
                )}
              </>
            )}
          </div>
        )}
        {payment && (
          <section className="owner-payment-panel service-card">
            <div className="owner-panel-heading">
              <div>
                <span className="owner-kicker">BETALING</span>
                <h2 ref={paymentHeading} tabIndex={-1}>
                  {payment.booking.contact.name}
                </h2>
              </div>
              <button
                data-tone="neutral"
                className="owner-inline-link"
                disabled={busy}
                onClick={() => setPayment(null)}
              >
                Lukk
              </button>
            </div>
            {payment.value ? (
              <>
                <p className="owner-payment-state">
                  {paymentLabel(payment.value)}
                </p>
                <dl>
                  <dt>Autorisert</dt>
                  <dd>{formatNok(payment.value.authorizedMinor)}</dd>
                  <dt>Belastet</dt>
                  <dd>{formatNok(payment.value.capturedMinor)}</dd>
                  <dt>Frigitt</dt>
                  <dd>{formatNok(payment.value.cancelledMinor)}</dd>
                  <dt>Refundert</dt>
                  <dd>{formatNok(payment.value.refundedMinor)}</dd>
                </dl>
                <p>
                  Handlingene gjelder gjenværende beløp hos
                  betalingsleverandøren. Avlysning av en booking utfører ikke
                  automatisk refusjon.
                </p>
                <div className="service-actions">
                  {canCapture(payment.value) && (
                    <button
                      data-tone="success"
                      disabled={busy}
                      className="button button-primary"
                      onClick={() => void paymentAction('capture')}
                    >
                      Belast gjenværende beløp
                    </button>
                  )}
                  {canRelease(payment.value) && (
                    <button
                      data-tone="danger"
                      disabled={busy}
                      className="button button-secondary"
                      onClick={() => void paymentAction('cancel')}
                    >
                      {payment.value.state === 'CREATED'
                        ? 'Avbryt betalingsforsøk'
                        : 'Frigi reservasjon'}
                    </button>
                  )}
                  {payment.value.capturedMinor >
                    payment.value.refundedMinor && (
                    <button
                      data-tone="danger"
                      disabled={busy}
                      className="button button-secondary"
                      onClick={() => void paymentAction('refund')}
                    >
                      Refunder gjenværende beløp
                    </button>
                  )}
                </div>
              </>
            ) : (
              <p>Ingen betaling er opprettet for denne forespørselen.</p>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

function TruckBadge({ url }: { url?: string | null }) {
  const [failed, setFailed] = useState<string>();
  return url && failed !== url ? (
    <img
      className="truck-badge"
      src={url}
      alt=""
      width={64}
      height={64}
      loading="lazy"
      onError={() => setFailed(url)}
    />
  ) : (
    <span className="truck-badge" aria-hidden="true">
      <Truck size={30} />
    </span>
  );
}
