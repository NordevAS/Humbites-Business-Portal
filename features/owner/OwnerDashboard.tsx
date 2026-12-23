'use client';
import Image from 'next/image';
import { BusinessList } from './dashboard/BusinessList';
import { TruckList } from './dashboard/TruckList';
import { DashboardSidebar } from './dashboard/DashboardSidebar';
import { DashboardOverview } from './dashboard/DashboardOverview';
import { BookingInbox } from './dashboard/BookingInbox';
import { PaymentPanel } from './dashboard/PaymentPanel';
import { tabTitles, type Tab } from './dashboard/navigation';
import { TruckLoader } from './TruckLoader';
import {
  LanguagePicker,
  usePortalLanguage,
} from '@/features/owner/i18n/Language';
import { AccountAvatar, AccountSettings } from './AccountSettings';
import { publishTruck } from './publish-truck';
import { captureInvitation } from './invitation-link';
import { AcceptInvitation } from './AcceptInvitation';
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
import { Info, Trash2, ArrowRight, RefreshCw } from 'lucide-react';
import { bookingCancellation } from '@/lib/confirmation';
import { useConfirmation } from '@/components/ConfirmationProvider';
import Link from '@/components/AppLink';
import { useCatalogue } from '@/components/CatalogueProvider';
import { api, post, ApiError, errorMessage } from '@/lib/booking/client';
import {
  type BookingRecord,
  type Settings,
  type Payment,
  type OwnerOverview,
} from '@/lib/booking/types';
import { dateLabel } from '@/lib/booking/date-label';
import { TruckSettingsForm } from './TruckSettingsForm';
import { TruckWizard } from './TruckWizard';
import { TruckAboutForm } from './TruckAboutForm';
import { TruckLocationForm, initialLocation } from './TruckLocationForm';
import { BookingAgenda } from './BookingAgenda';
import { RoutePlanner } from './RoutePlanner';
import { OpeningHoursEditor } from './OpeningHoursEditor';
import { SellerInbox, type InboxHandle } from './SellerInbox';
import { MenuBuilder } from './MenuBuilder';
import { emptyMenu } from './menu-builder';
import { ImageManager } from './ImageManager';
import './owner-dashboard.css';
import { inboxTabs, paymentPage, type InboxTab } from '@/lib/booking/inbox';
import { ownerStatus } from '@/lib/booking/owner-status';
import { paymentIds, loadPayments } from '@/lib/booking/owner-payments';
import { useBookingStatuses } from './useBookingStatuses';

import {
  useOwnerSession,
  type BusinessOption,
  type Option,
  type User,
} from './OwnerSession';
import { BookingStatistics } from './BookingStatistics';

export function OwnerDashboard({ appleEnabled }: { appleEnabled: boolean }) {
  const { language } = usePortalLanguage();
  const pathname = usePathname();
  useEffect(() => {
    const original = document.title;
    document.documentElement.lang = language;
    if (language === 'en') document.title = 'Business dashboard | Humbites';
    return () => {
      document.documentElement.lang = 'nb';
      document.title = original;
    };
  }, [language, pathname]);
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
  const dashboard = (
    <Dashboard
      key={pathname + ':' + (user?.id ?? 'guest')}
      appleEnabled={appleEnabled}
      route={ownerRoute(pathname)}
    />
  );
  return (
    <TruckLoader loading={checking} animateOnMount={pathname === businessUrl()}>
      {dashboard}
    </TruckLoader>
  );
}

function Dashboard({
  route,
  appleEnabled,
}: {
  appleEnabled: boolean;
  route: ReturnType<typeof ownerRoute>;
}) {
  const { translate, locale } = usePortalLanguage();
  const confirm = useConfirmation();
  const router = useRouter();
  const { reloadCatalogue, catalogue } = useCatalogue();
  const {
    user,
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
      <strong>{translate('Bedriften venter på godkjenning')}</strong>
      {translate(
        'Du kan legge til matvogner og gjøre klar menyen mens du venter.',
      )}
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
  const [aboutDirty, setAboutDirty] = useState(false);
  const [aboutBusy, setAboutBusy] = useState(false);
  const hasUnsavedEditorChanges = dirty || locationDirty || aboutDirty;
  const anyEditorBusy = editorBusy || locationBusy || aboutBusy;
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
    trucks.find((item) => String(item.id) === truck)?.name ??
    translate('Din foodtruck');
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
  useEffect(() => {
    if (!base) return;
    let active = true;
    let timer: number;
    let latest = 0;
    const schedule = (event?: Event) => {
      if (document.hidden) return;
      if (event instanceof CustomEvent) {
        if (event.detail.path !== base + '/messages') return;
        if (event.detail.truck && String(event.detail.truck) !== truck) return;
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const request = ++latest;
        const sequence = coreSequence.current;
        void api<{ data: OwnerOverview }>(base + '/overview')
          .then(({ data }) => {
            if (active && request === latest && sequence === coreSequence.current)
              setOverview(data);
          })
          .catch(() => {}); // Keep the last overview during a network outage.
        setCalendarRevision((revision) => revision + 1);
        if (tab === 'inbox') {
          void loadInbox().catch((error) => {
            if (active && error.name !== 'AbortError')
              setInboxError(errorMessage(error));
          });
        }
      }, 200);
    };
    window.addEventListener('booking-refresh', schedule);
    document.addEventListener('visibilitychange', schedule);
    const fallback = window.setInterval(schedule, 60000);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.clearInterval(fallback);
      window.removeEventListener('booking-refresh', schedule);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [base, truck, tab, loadInbox]);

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
        title: translate('Forkaste endringene?'),
        message: translate(
          'Du har endringer som ikke er lagret. Bli her for å lagre, eller forkast dem og gå videre.',
        ),
        tone: 'danger',
        confirmLabel: translate('Forkast og gå videre'),
      }))
    )
      return;
    setDirty(false);
    setLocationDirty(false);
    setAboutDirty(false);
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
  function openBooking(booking: BookingRecord) {
    showInbox(displayStatus(booking));
    linkedBooking.current = booking.id;
    setQuery(booking.id);
    setSearch(booking.id);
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
    const verb = translate(
      deleting ? 'Slett' : disabling ? 'Deaktiver' : 'Aktiver',
    );
    const message = deleting
      ? 'Matvognen fjernes fra portalen og skjules for kundene med én gang. Den slettes permanent etter 30 dager. Bedriften og de andre matvognene beholdes.'
      : disabling
        ? 'Kundene kan ikke lenger finne matvognen eller sende nye forespørsler. Du kan aktivere den igjen med de samme innstillingene.'
        : pendingApproval
          ? 'Bedriften venter fortsatt på godkjenning.'
          : 'Matvognen blir synlig for kundene igjen. Innstillingene for forespørsler beholdes.';
    if (
      !(await confirm({
        title: translate('{0} «{1}»?', verb, truckName),
        message,
        tone: deleting ? 'danger' : disabling ? 'warning' : 'success',
        confirmLabel: translate('{0} matvogn', verb),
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
      selectedBusiness.name ??
      selectedBusiness.businessName ??
      translate('bedriften');
    if (
      !(await confirm({
        title: translate('Slette «{0}»?', name),
        message: translate(
          'Alle matvognene deaktiveres med én gang. Bedriften og matvognene forsvinner fra portalen og slettes permanent etter 30 dager.',
        ),
        tone: 'danger',
        confirmLabel: translate('Slett bedrift'),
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
      setNotice(translate('{0} er opprettet.', data.name));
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
                ? translate('Godkjenne denne forespørselen?')
                : translate('Avslå denne forespørselen?'),
            message: `${booking.contact.name} · ${dateLabel(booking.event.date, locale)}.`,
            tone: decision === 'accept' ? 'success' : 'danger',
            confirmLabel:
              decision === 'accept'
                ? translate('Ja, godkjenn')
                : translate('Ja, avslå'),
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
        title: translate('Bekreft betalingshandling'),
        message: translate(
          '{0} for denne forespørselen.',
          translate(labels[kind]),
        ),
        tone: kind === 'capture' ? 'success' : 'danger',
        confirmLabel: {
          capture: translate('Belast beløpet'),
          cancel: translate('Frigi beløpet'),
          refund: translate('Refunder beløpet'),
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
      {settings.enabled
        ? translate('Slå av forespørsler')
        : translate('Slå på forespørsler')}
    </button>
  );
  const notices = (
    <>
      {(error || sessionError) && (
        <div role="alert" className="service-banner error">
          {translate(error || sessionError)}
        </div>
      )}
      {notice && (
        <div role="status" className="service-banner">
          {translate(notice)}
        </div>
      )}
    </>
  );
  if (!user)
    return (
      <main id="main" className="owner-entry owner-portal">
        <div className="owner-entry-form">
          <LanguagePicker />
          <Link
            href={resetting ? '/login' : '/'}
            replace={resetting}
            className="partner-brand"
          >
            <Image src="/humbites-pin-black.svg" alt="Humbites" width={150} height={31} />
          </Link>
          {linking === 'google' || (appleEnabled && linking === 'apple') ? (
            <ConfirmLink provider={linking} />
          ) : resetting ? (
            <form key={resetStep} onSubmit={reset}>
              <h1>
                {resetStep === 'request'
                  ? translate('Glemt passord?')
                  : translate('Nytt passord')}
              </h1>
              {notices}
              {resetStep === 'request' ? (
                <label className="field">
                  <span>{translate('E-post')}</span>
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
                    <span>
                      {translate('Kode sendt til')} {email}
                    </span>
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
                      {translate('Skriv inn eller lim inn alle seks sifrene.')}
                    </small>
                  </label>
                  <label className="field">
                    <span>{translate('Nytt passord (6–64 tegn)')}</span>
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
                  ? translate('Vent litt …')
                  : resetStep === 'request'
                    ? translate('Send kode')
                    : translate('Endre passord')}
              </button>
              {resetStep === 'confirm' && (
                <button
                  data-tone="secondary"
                  type="button"
                  className="partner-reset"
                  disabled={busy}
                  onClick={() => void sendCode()}
                >
                  {translate('Send ny kode')}
                </button>
              )}
              <Link href="/login" replace className="partner-reset">
                {translate('Tilbake til innlogging')}
              </Link>
            </form>
          ) : (
            <>
              <h1>
                {registering
                  ? translate('Registrer deg som bedriftspartner')
                  : translate('Logg inn som bedriftspartner')}
              </h1>
              {notices}
              {!registering && params.get('passwordChanged') === '1' && (
                <p role="status" className="partner-message">
                  {translate(
                    'Passordet er endret. Logg inn med det nye passordet.',
                  )}
                </p>
              )}
              {params.has('registered') && (
                <p role="status" className="partner-message">
                  {translate('Kontoen er opprettet. Logg inn for å fortsette.')}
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
                      <span>{translate('Fornavn')}</span>
                      <input
                        required
                        name="firstName"
                        autoComplete="given-name"
                        maxLength={75}
                        pattern=".*\S.*"
                      />
                    </label>
                    <label className="field">
                      <span>{translate('Etternavn')}</span>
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
                  <span>{translate('E-post')}</span>
                  <input
                    required
                    autoComplete="username"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>
                    {registering
                      ? translate('Passord (6–64 tegn)')
                      : translate('Passord')}
                  </span>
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
                    {translate('Glemt passord?')}
                  </Link>
                )}
                <button data-tone="primary" disabled={busy} className="button">
                  {registering
                    ? busy
                      ? translate('Oppretter konto …')
                      : translate('Opprett konto')
                    : busy
                      ? translate('Logger inn …')
                      : translate('Logg inn')}
                </button>
              </form>
              <p className="partner-switch">
                {registering
                  ? translate('Har du konto?') + ' '
                  : translate('Ny bedriftspartner?') + ' '}
                <Link
                  href={registering ? '/login' : '/register'}
                  onClick={(event) => {
                    if (busy) return event.preventDefault();
                    setPassword('');
                    setError('');
                    setNotice('');
                  }}
                >
                  {registering
                    ? translate('Logg inn')
                    : translate('Registrer deg')}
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
      <AccountAvatar /> {translate('Min konto')}
    </button>
  );
  if (!selectedBusiness) {
    return (
      <BusinessList
        accountButton={accountButton}
        busy={busy}
        logout={logout}
        user={user}
        error={error}
        route={route}
        notices={notices}
        businesses={businesses}
        selectBusiness={selectBusiness}
        openBusinessForm={openBusinessForm}
        businessDialog={businessDialog}
        setError={setError}
        setBusinessFormKey={setBusinessFormKey}
        createBusiness={createBusiness}
        businessFormKey={businessFormKey}
      />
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
          setNotice(
            warning || translate('{0} er lagret som utkast.', created.name),
          );
        }}
      />
    );
  }
  if (!truck) {
    return (
      <TruckList
        busy={busy}
        anyEditorBusy={anyEditorBusy}
        guard={guard}
        selectBusiness={selectBusiness}
        accountButton={accountButton}
        logout={logout}
        selectedBusiness={selectedBusiness}
        business={business}
        delegated={delegated}
        loading={loading}
        setBusinesses={setBusinesses}
        setNotice={setNotice}
        reloadCatalogue={reloadCatalogue}
        approvalNotice={approvalNotice}
        notices={notices}
        error={error}
        route={route}
        trucks={trucks}
        setCreatingTruck={setCreatingTruck}
        user={user}
        deleteBusiness={deleteBusiness}
      />
    );
  }
  return (
    <main id="main" className="owner-portal owner-shell">
      <DashboardSidebar
        mobileMenuOpen={mobileMenuOpen}
        linkGuard={linkGuard}
        busy={busy}
        anyEditorBusy={anyEditorBusy}
        switchContext={switchContext}
        businesses={businesses}
        selectedBusiness={selectedBusiness}
        trucks={trucks}
        routedTruck={routedTruck}
        setMobileMenuOpen={setMobileMenuOpen}
        limited={limited}
        tab={tab}
        changeTab={changeTab}
        waiting={waiting}
        overview={overview}
        accountButton={accountButton}
        guard={guard}
        logout={logout}
      />

      <div className="owner-workspace" data-tab={tab}>
        {approvalNotice}
        {base && (
          <>
            {suspended && (
              <div className="business-approval" role="status">
                <strong>{translate('Matvognen er sperret av Humbites')}</strong>
                {translate(
                  'Den er skjult for kunder. Bare Humbites kan oppheve sperren.',
                )}
              </div>
            )}
            {routedTruck?.isDraft && (
              <div className="owner-draft">
                <div className="owner-draft-copy">
                  <Info size={22} aria-hidden="true" />
                  <div>
                    <strong>{translate('Matvognen er et utkast')}</strong>
                    <p>
                      {suspended || deactivated
                        ? translate(
                            'Matvognen må være aktiv og uten sperrer før den kan publiseres.',
                          )
                        : pendingApproval
                          ? translate(
                              'Etter publisering blir matvognen synlig og åpen for forespørsler så snart bedriften er godkjent.',
                            )
                          : translate(
                              'Når du publiserer, blir matvognen synlig og åpen for forespørsler med én gang.',
                            )}
                    </p>
                    {hasUnsavedEditorChanges && (
                      <p>
                        {translate(
                          'Lagre eller forkast endringene før du publiserer.',
                        )}
                      </p>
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
                          translate,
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
                    {translate('Publiser matvogn')}{' '}
                    <ArrowRight size={17} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
            {(!routedTruck?.isDraft || suspended || deactivated) && (
              <section
                className="owner-switcher"
                aria-label={translate('Status for forespørsler')}
              >
                <span className={`owner-bookable ${bookable ? 'open' : ''}`}>
                  <i />
                  {loading
                    ? translate('Henter status')
                    : suspended
                      ? translate('Sperret av Humbites')
                      : pendingApproval
                        ? translate('Venter på godkjenning av bedriften')
                        : deactivated
                          ? translate('Matvognen er deaktivert')
                          : bookable
                            ? translate('Åpen for forespørsler')
                            : translate('Forespørsler er slått av')}
                </span>
                {requestToggle}
              </section>
            )}
            <div className="owner-page-heading">
              <div>
                <span className="owner-kicker">
                  {truckName.toLocaleUpperCase(locale)}
                </span>
                <h1>{translate(tabTitles[tab].title)}</h1>
                <p>{translate(tabTitles[tab].description)}</p>
              </div>
              <button
                data-tone="secondary"
                className="owner-refresh"
                disabled={
                  busy || anyEditorBusy || loading || inboxLoading || !base
                }
                onClick={() => void action(refresh)}
              >
                <RefreshCw size={18} /> {translate('Oppdater')}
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
                {translate('Henter truckens opplysninger …')}
              </div>
            ) : (
              <>
                {tab === 'overview' && overview && (
                  <DashboardOverview
                    overview={overview}
                    showInbox={showInbox}
                    changeTab={changeTab}
                    selectedTruck={selectedTruck}
                    displayStatus={displayStatus}
                    openBooking={openBooking}
                    settings={settings}
                  />
                )}
                {tab === 'inbox' && (
                  <BookingInbox
                    status={status}
                    overview={overview}
                    hasUnrefunded={hasUnrefunded}
                    busy={busy}
                    setStatus={setStatus}
                    setPage={setPage}
                    setQuery={setQuery}
                    search={search}
                    setSearch={setSearch}
                    query={query}
                    inboxError={inboxError}
                    inboxLoading={inboxLoading}
                    total={total}
                    action={action}
                    refresh={refresh}
                    bookings={bookings}
                    displayStatus={displayStatus}
                    trucks={trucks}
                    truck={truck}
                    base={base}
                    calendarRevision={calendarRevision}
                    decide={decide}
                    inspectPayment={inspectPayment}
                    page={page}
                    totalPages={totalPages}
                  />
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
                    {routedTruck && (
                      <TruckAboutForm
                        key={`${base}-about`}
                        path={base}
                        truck={routedTruck}
                        onDirtyChange={setAboutDirty}
                        onBusyChange={setAboutBusy}
                        onSaved={(about) => {
                          setTrucks((items) =>
                            items.map((item) =>
                              item.id === routedTruck.id ? { ...item, ...about } : item,
                            ),
                          );
                          setNotice('Teksten om trucken er lagret.');
                          reloadCatalogue();
                        }}
                      />
                    )}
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
                    <TruckSettingsForm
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
                      <h2>{translate('Administrer matvognen')}</h2>
                      {hasUnsavedEditorChanges && (
                        <p>
                          {translate('Lagre eller forkast endringene først.')}
                        </p>
                      )}
                      {!suspended && !routedTruck?.isDraft && (
                        <div>
                          <p>
                            {deactivated
                              ? translate(
                                  'Matvognen er skjult for kundene. Innstillingene er bevart.',
                                )
                              : translate(
                                  'Skjul matvognen for kundene til du aktiverer den igjen.',
                                )}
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
                              ? translate('Aktiver matvogn')
                              : translate('Deaktiver matvogn')}
                          </button>
                        </div>
                      )}
                      {!delegated && (
                        <div className="business-delete">
                          <p>
                            {translate(
                              'Fjern matvognen fra portalen nå og slett den permanent etter 30 dager.',
                            )}
                          </p>
                          <button
                            data-tone="danger"
                            type="button"
                            disabled={truckActionDisabled}
                            onClick={() => void changeTruckState('delete')}
                          >
                            <Trash2 size={17} aria-hidden="true" />{' '}
                            {translate('Slett matvogn')}
                          </button>
                        </div>
                      )}
                    </section>
                  </>
                )}
                {tab === 'menu' && (
                  <MenuBuilder
                    commissionBps={selectedBusiness.commissionBps ?? 1000}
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
          <PaymentPanel
            paymentHeading={paymentHeading}
            payment={payment}
            busy={busy}
            onClose={() => setPayment(null)}
            paymentAction={paymentAction}
          />
        )}
      </div>
    </main>
  );
}
