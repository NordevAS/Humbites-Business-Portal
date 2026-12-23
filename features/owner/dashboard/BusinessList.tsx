import Image from 'next/image';
import {
  LanguagePicker,
  usePortalLanguage,
} from '@/features/owner/i18n/Language';
import { AcceptInvitation } from '../AcceptInvitation';
import { BusinessFields } from '../BusinessFields';
import { businessUrl, ownerRoute } from '../business-url';

import { Building2, Plus, ArrowRight, LogOut } from 'lucide-react';
import Link from '@/components/AppLink';

import { type BusinessOption, type Option, type User } from '../OwnerSession';

type Props = {
  accountButton: React.ReactNode;
  busy: boolean;
  logout: () => Promise<void>;
  user: User;
  error: string;
  route: ReturnType<typeof ownerRoute>;
  notices: React.ReactNode;
  businesses: BusinessOption[];
  selectBusiness: (item?: BusinessOption, foodtruck?: Option) => void;
  openBusinessForm: () => void;
  businessDialog: React.RefObject<HTMLDialogElement | null>;
  setError: React.Dispatch<React.SetStateAction<string>>;
  setBusinessFormKey: React.Dispatch<React.SetStateAction<number>>;
  createBusiness: (event: React.FormEvent<HTMLFormElement>) => void;
  businessFormKey: number;
};
export function BusinessList({
  accountButton,
  busy,
  logout,
  user,
  error,
  route,
  notices,
  businesses,
  selectBusiness,
  openBusinessForm,
  businessDialog,
  setError,
  setBusinessFormKey,
  createBusiness,
  businessFormKey,
}: Props) {
  const { translate } = usePortalLanguage();
  return (
    <main id="main" className="owner-portal business-home">
      <div className="business-home-inner">
        <header className="business-home-header">
          <Link href={businessUrl()} className="owner-wordmark">
            <Image src="/humbites-bue-black.svg" alt="Humbites" width={150} height={30} />
          </Link>
          <LanguagePicker />
          {accountButton}
          <button disabled={busy} onClick={() => void logout()}>
            <LogOut size={17} /> {translate('Logg ut')}
          </button>
        </header>
        <h1>{translate('Velg bedrift')}</h1>
        <AcceptInvitation email={user.email} switchAccount={logout} />
        {!busy && !error && route.business && (
          <p role="alert">
            {translate('Bedriften finnes ikke, eller du mangler tilgang.')}
          </p>
        )}
        {notices}
        {busy ? (
          <p role="status">{translate('Henter bedrifter …')}</p>
        ) : (
          <div className="business-grid">
            {businesses.map((item) => (
              <button key={item.id} onClick={() => selectBusiness(item)}>
                <Building2 size={24} aria-hidden="true" />
                <span className="business-details">
                  <strong>
                    {item.name ??
                      item.businessName ??
                      translate('Bedrift {0}', item.id)}
                  </strong>
                  <span>
                    {translate('Org.nr.')}{' '}
                    {item.organizationNumber?.replace(
                      /^(\d{3})(\d{3})(\d{3})$/,
                      '$1 $2 $3',
                    ) ?? '–'}
                  </span>
                  <span>
                    {item.foodtruckCount === 1
                      ? translate('1 matvogn')
                      : translate('{0} matvogner', item.foodtruckCount ?? '–')}
                  </span>
                  {item.approvedAt === null && (
                    <span className="business-approval">
                      {translate('Venter på godkjenning')}
                    </span>
                  )}
                </span>
                <ArrowRight size={20} aria-hidden="true" />
              </button>
            ))}
            <button
              data-tone="primary"
              className="business-add"
              onClick={openBusinessForm}
            >
              <Plus size={22} aria-hidden="true" />{' '}
              {translate('Opprett Bedrift')}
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
          <h2 id="create-business-title">{translate('Opprett bedrift')}</h2>
          <p>
            {translate(
              'Humbites må godkjenne bedriften før den vises for kunder.',
            )}
          </p>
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
              {translate('Avbryt')}
            </button>
            <button
              data-tone="primary"
              type="submit"
              className="button button-primary"
              disabled={busy}
            >
              {busy ? translate('Oppretter …') : translate('Opprett bedrift')}
            </button>
          </div>
        </form>
      </dialog>
    </main>
  );
}
