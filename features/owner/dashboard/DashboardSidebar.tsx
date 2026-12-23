import { ThemePicker } from '@/components/ThemePicker';
import Image from 'next/image';
import {
  LanguagePicker,
  usePortalLanguage,
} from '@/features/owner/i18n/Language';
import { BusinessTruckSwitcher } from '../BusinessTruckSwitcher';
import { type MouseEvent } from 'react';
import { businessUrl } from '../business-url';

import { LogOut, Menu, X } from 'lucide-react';
import Link from '@/components/AppLink';
import { type OwnerOverview } from '@/lib/booking/types';

import { type BusinessOption, type Option } from '../OwnerSession';
import { navigation, type Tab } from './navigation';

type Props = {
  mobileMenuOpen: boolean;
  linkGuard: (event: MouseEvent<HTMLAnchorElement>, href: string) => void;
  busy: boolean;
  anyEditorBusy: boolean;
  switchContext: (item?: BusinessOption, foodtruck?: Option) => void;
  businesses: BusinessOption[];
  selectedBusiness: BusinessOption;
  trucks: Option[];
  routedTruck: Option | undefined;
  setMobileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  limited: boolean;
  tab: Tab;
  changeTab: (next: Tab) => void;
  waiting: number;
  overview: OwnerOverview | null;
  accountButton: React.ReactNode;
  guard: (task: () => void) => Promise<void>;
  logout: () => Promise<void>;
};
export function DashboardSidebar({
  mobileMenuOpen,
  linkGuard,
  busy,
  anyEditorBusy,
  switchContext,
  businesses,
  selectedBusiness,
  trucks,
  routedTruck,
  setMobileMenuOpen,
  limited,
  tab,
  changeTab,
  waiting,
  overview,
  accountButton,
  guard,
  logout,
}: Props) {
  const { translate } = usePortalLanguage();
  return (
    <aside
      className={`owner-sidebar ${mobileMenuOpen ? 'is-mobile-open' : ''}`}
    >
      <Link
        href={businessUrl()}
        onClick={(e) => linkGuard(e, businessUrl())}
        className="owner-wordmark"
        aria-label={translate('Humbites bedriftsdashboard')}
      >
        <Image src="/humbites-pin-white.svg" alt="" width={150} height={31} />
      </Link>
      <BusinessTruckSwitcher
        disabled={busy || anyEditorBusy}
        business={{
          back: () => switchContext(),
          choices: businesses.map((item) => ({
            label:
              item.name ??
              item.businessName ??
              translate('Bedrift {0}', item.id),
            detail: item.organizationNumber
              ? translate('Org.nr. {0}', item.organizationNumber)
              : undefined,
            current: item === selectedBusiness,
            select: () => switchContext(item),
          })),
        }}
        truck={{
          back: () => switchContext(selectedBusiness),
          choices: trucks.map((item) => ({
            label: item.name ?? translate('Matvogn {0}', item.id),
            detail: item.isSuspended
              ? translate('Sperret av Humbites')
              : item.isDeactivated
                ? translate('Deaktivert')
                : item.isDraft
                  ? translate('Utkast')
                  : (item.city ?? undefined),
            current: item === routedTruck,
            select: () => switchContext(selectedBusiness, item),
          })),
        }}
      />
      <button
        type="button"
        className="owner-mobile-menu-toggle"
        aria-label={
          mobileMenuOpen ? translate('Lukk meny') : translate('Åpne meny')
        }
        aria-expanded={mobileMenuOpen}
        aria-controls="owner-navigation"
        onClick={() => setMobileMenuOpen((open) => !open)}
      >
        {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
      </button>
      <nav id="owner-navigation" aria-label={translate('Bedriftsmeny')}>
        {navigation
          .filter((item) => !limited || item.id !== 'messages')
          .map(({ id, label, icon: NavIcon }) => (
            <button
              key={id}
              disabled={busy || anyEditorBusy}
              className={tab === id ? 'active' : ''}
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => changeTab(id)}
            >
              <NavIcon size={20} />
              <span>{translate(label)}</span>
              {id === 'messages' && waiting > 0 && <b>{waiting}</b>}
              {id === 'inbox' && Boolean(overview?.counts.PENDING) && (
                <b>{overview!.counts.PENDING}</b>
              )}
            </button>
          ))}
      </nav>
      <div className="owner-sidebar-bottom">
        <ThemePicker
          label={translate('Tema')}
          light={translate('Lys modus')}
          dark={translate('Mørk modus')}
        />
        <LanguagePicker />
        {accountButton}
        <button
          disabled={busy || anyEditorBusy}
          onClick={() => void guard(() => void logout())}
        >
          <LogOut size={18} /> {translate('Logg ut')}
        </button>
      </div>
    </aside>
  );
}
