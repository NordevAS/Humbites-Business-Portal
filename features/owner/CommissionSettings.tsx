import { useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/booking/client';

type Entry = {
  id: number;
  name: string;
  organizationNumber: string;
  commissionBps: number;
};

export function CommissionSettings({
  onSaved,
}: {
  onSaved: (id: number, bps: number) => void;
}) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, setSelected] = useState('');
  const [percent, setPercent] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    api<{ data: Entry[] }>('owner/businesses/commissions')
      .then(({ data }) => {
        if (active) setEntries(data);
      })
      .catch((e) => {
        if (active) setMessage(errorMessage(e));
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <details className="service-card">
      <summary>Administrer serviceavgifter</summary>
      <form
        className="service-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const value = percent.trim().replace(',', '.');
          const commissionBps = Math.round(Number(value) * 100);
          if (!/^\d{1,3}(\.\d{1,2})?$/.test(value) || commissionBps > 10000) {
            setMessage('Oppgi mellom 0 og 100 %, med høyst to desimaler.');
            return;
          }
          setBusy(true);
          try {
            await api('owner/businesses/' + selected + '/commission', {
              method: 'PATCH',
              body: JSON.stringify({ commissionBps }),
            });
            setEntries(
              entries.map((b) =>
                String(b.id) === selected ? { ...b, commissionBps } : b,
              ),
            );
            onSaved(Number(selected), commissionBps);
            setMessage('Serviceavgiften er lagret.');
          } catch (error) {
            setMessage(errorMessage(error));
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          <label>
            Bedrift
            <select
              required
              value={selected}
              onChange={(e) => {
                setSelected(e.target.value);
                setMessage('');
                const entry = entries.find(
                  (b) => String(b.id) === e.target.value,
                );
                setPercent(
                  entry
                    ? String(entry.commissionBps / 100).replace('.', ',')
                    : '',
                );
              }}
            >
              <option value="">Velg bedrift</option>
              {entries.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} · {b.organizationNumber}
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <>
              <label>
                Serviceavgift (%)
                <input
                  required
                  inputMode="decimal"
                  value={percent}
                  onChange={(e) => setPercent(e.target.value)}
                />
              </label>
              <button type="submit">Lagre serviceavgift</button>
            </>
          )}
        </fieldset>
        <p role="status">{message}</p>
      </form>
    </details>
  );
}
