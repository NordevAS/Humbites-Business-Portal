import { ConnectPanel } from '../ConnectPanel';
import {
  LanguagePicker,
  usePortalLanguage,
} from '@/features/owner/i18n/Language';
import { BusinessMembers } from '../BusinessMembers';
import { EditBusiness } from '../EditBusiness';
import { useState } from 'react';
import { ownerRoute } from '../business-url';

import {
  Trash2,
  Plus,
  ArrowLeft,
  ArrowRight,
  LogOut,
  Truck,
} from 'lucide-react';

import { type BusinessOption, type Option, type User } from '../OwnerSession';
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
type Props = {
  busy: boolean;
  anyEditorBusy: boolean;
  guard: (task: () => void) => Promise<void>;
  selectBusiness: (item?: BusinessOption, foodtruck?: Option) => void;
  accountButton: React.ReactNode;
  logout: () => Promise<void>;
  selectedBusiness: BusinessOption;
  business: string;
  delegated: boolean;
  loading: boolean;
  setBusinesses: React.Dispatch<React.SetStateAction<BusinessOption[]>>;
  setNotice: React.Dispatch<React.SetStateAction<string>>;
  reloadCatalogue: () => void;
  approvalNotice: false | React.ReactNode;
  notices: React.ReactNode;
  error: string;
  route: ReturnType<typeof ownerRoute>;
  trucks: Option[];
  setCreatingTruck: React.Dispatch<React.SetStateAction<boolean>>;
  user: User;
  deleteBusiness: () => Promise<void>;
};
export function TruckList({
  busy,
  anyEditorBusy,
  guard,
  selectBusiness,
  accountButton,
  logout,
  selectedBusiness,
  business,
  delegated,
  loading,
  setBusinesses,
  setNotice,
  reloadCatalogue,
  approvalNotice,
  notices,
  error,
  route,
  trucks,
  setCreatingTruck,
  user,
  deleteBusiness,
}: Props) {
  const { translate } = usePortalLanguage();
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
            <ArrowLeft size={18} /> {translate('Alle bedrifter')}
          </button>
          <LanguagePicker />
          {accountButton}
          <button
            disabled={busy || anyEditorBusy}
            onClick={() => void guard(() => void logout())}
          >
            <LogOut size={17} /> {translate('Logg ut')}
          </button>
        </header>
        <div className="business-title-row">
          <h1>
            {selectedBusiness.name ??
              selectedBusiness.businessName ??
              translate('Bedrift {0}', business)}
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
          <p role="status">{translate('Henter matvogner …')}</p>
        ) : (
          !error && (
            <>
              {route.truck && (
                <p role="alert">
                  {translate(
                    'Matvognen finnes ikke, eller du mangler tilgang.',
                  )}
                </p>
              )}
              {!delegated && trucks.length > 0 && (
                <ConnectPanel key={business} business={business} />
              )}
              <h2 className="truck-grid-title">
                {trucks.length
                  ? translate('Velg matvogn')
                  : delegated
                    ? translate('Ingen tilgjengelige matvogner')
                    : translate('Opprett din første matvogn')}
              </h2>
              <div className="business-grid truck-grid">
                {trucks.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => selectBusiness(selectedBusiness, item)}
                  >
                    <TruckBadge url={item.logoUrl} />
                    <span className="business-details">
                      <strong>
                        {item.name ?? translate('Matvogn {0}', item.id)}
                      </strong>
                      {item.city && <span>{item.city}</span>}
                      {item.isSuspended ? (
                        <span>{translate('Sperret av Humbites')}</span>
                      ) : item.isDeactivated ? (
                        <span>{translate('Deaktivert')}</span>
                      ) : (
                        item.isDraft && <span>{translate('Utkast')}</span>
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
                    <Plus size={22} aria-hidden="true" />{' '}
                    {translate('Opprett matvogn')}
                  </button>
                )}
              </div>
              <BusinessMembers
                key={business}
                business={business}
                businessName={
                  selectedBusiness.name ??
                  selectedBusiness.businessName ??
                  translate('bedriften')
                }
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
              <Trash2 size={17} aria-hidden="true" />{' '}
              {translate('Slett bedrift')}
            </button>
          </footer>
        )}
      </div>
    </main>
  );
}
