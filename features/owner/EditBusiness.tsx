import { usePortalLanguage } from '@/features/owner/i18n/Language';
import { useLayoutEffect, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { api, errorMessage } from '@/lib/booking/client';
import { BusinessFields, type BusinessContact } from './BusinessFields';
import type { BusinessOption } from './OwnerSession';

export function EditBusiness({
  business,
  disabled,
  onSaved,
}: {
  business: BusinessOption;
  disabled: boolean;
  onSaved: (updated: BusinessOption) => void;
}) {
  const { translate } = usePortalLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const [initial, setInitial] = useState<BusinessContact>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useLayoutEffect(() => {
    if (initial) dialog.current?.showModal();
  }, [initial]);
  function open() {
    setError('');
    setInitial({
      name: business.name ?? business.businessName ?? '',
      email: business.email ?? '',
      phoneNumber: business.phoneNumber ?? '',
    });
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!initial || busy) return;
    const form = new FormData(event.currentTarget);
    const patch: Partial<BusinessContact> = {};
    for (const key of ['name', 'email', 'phoneNumber'] as const) {
      const value = String(form.get(key) ?? '').trim();
      if (value !== initial[key]) patch[key] = value;
    }
    if (!Object.keys(patch).length) {
      dialog.current?.close();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await api<{ data: BusinessOption }>(
        `owner/businesses/${business.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify(patch),
        },
      );
      dialog.current?.close();
      onSaved(data);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        data-tone="secondary"
        type="button"
        className="edit-business"
        disabled={disabled}
        onClick={open}
      >
        <Pencil size={16} aria-hidden="true" /> {translate('Rediger bedrift')}
      </button>
      <dialog
        className="business-dialog"
        ref={dialog}
        aria-labelledby="edit-business-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => setInitial(undefined)}
      >
        {initial && (
          <form
            autoComplete="off"
            onSubmit={save}
            onInput={() => {
              if (error) setError('');
            }}
          >
            <div>
              <h2 id="edit-business-title">{translate('Rediger bedrift')}</h2>
              <p className="business-org">
                {translate('Org.nr.')}{' '}
                {business.organizationNumber?.replace(
                  /^(\d{3})(\d{3})(\d{3})$/,
                  '$1 $2 $3',
                )}
              </p>
            </div>
            <fieldset disabled={busy}>
              <BusinessFields initial={initial} error={error} />
            </fieldset>
            <div className="business-dialog-actions">
              <button
                data-tone="neutral"
                className="button"
                type="button"
                disabled={busy}
                onClick={() => dialog.current?.close()}
              >
                {translate('Avbryt')}
              </button>
              <button
                data-tone="primary"
                type="submit"
                className="button button-primary"
                disabled={busy}
              >
                {busy ? translate('Lagrer …') : translate('Lagre endringer')}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
