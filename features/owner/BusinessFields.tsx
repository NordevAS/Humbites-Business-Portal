import { usePortalLanguage } from '@/features/owner/i18n/Language';
import { useState } from 'react';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { z } from 'zod';
import { BusinessPhoneField } from './BusinessPhoneField';

const email = z.string().email();
const fields = [
  {
    name: 'name',
    label: 'Bedriftsnavn',
    placeholder: 'Bedriftens navn',
    maxLength: 50,
    validate: (s: string) => (s.trim() ? '' : 'Skriv navn'),
  },
  {
    name: 'organizationNumber',
    label: 'Org.nr.',
    placeholder: '123456789',
    maxLength: 9,
    validate: (s: string) => (/^\d{9}$/.test(s) ? '' : 'Bruk 9 sifre'),
  },
  {
    name: 'email',
    label: 'E-post',
    placeholder: 'post@bedrift.no',
    maxLength: 254,
    validate: (s: string) =>
      email.safeParse(s.trim()).success ? '' : 'Ugyldig e-post',
  },
];

export type BusinessContact = {
  name: string;
  email: string;
  phoneNumber: string;
};
export function BusinessFields({
  error,
  initial,
}: {
  error: string;
  initial?: BusinessContact;
}) {
  const { translate } = usePortalLanguage();
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const duplicate =
    error === 'A business with this organization number already exists.';
  return (
    <>
      {fields.map(({ name, label, placeholder, maxLength, validate }) => {
        if (initial && name === 'organizationNumber') return null;
        const message =
          duplicate && name === 'organizationNumber'
            ? 'Registrert'
            : feedback[name];
        function check(input: HTMLInputElement) {
          const issue = validate(input.value);
          input.setCustomValidity(translate(issue));
          setFeedback((current) => ({ ...current, [name]: issue }));
        }
        return (
          <label
            className="field"
            key={name}
            data-valid={message === undefined ? undefined : !message}
          >
            <span className="business-field-title">
              {translate(label)}
              <span
                className="field-result"
                id={name + '-result'}
                role="status"
              >
                {message !== undefined &&
                  (message ? (
                    <>
                      <CircleAlert size={15} />
                      {translate(message)}
                    </>
                  ) : (
                    <CircleCheck size={16} />
                  ))}
              </span>
            </span>
            <input
              name={name}
              defaultValue={
                name === 'name'
                  ? initial?.name
                  : name === 'email'
                    ? initial?.email
                    : undefined
              }
              required
              autoComplete="off"
              placeholder={translate(placeholder)}
              maxLength={maxLength}
              type={name === 'email' ? 'email' : 'text'}
              inputMode={name === 'organizationNumber' ? 'numeric' : undefined}
              pattern={name === 'organizationNumber' ? '[0-9]{9}' : undefined}
              aria-label={
                name === 'organizationNumber'
                  ? translate('Organisasjonsnummer')
                  : translate(label)
              }
              aria-invalid={!!message}
              aria-describedby={name + '-result'}
              onChange={(e) => check(e.currentTarget)}
              onInvalid={(e) => check(e.currentTarget)}
            />
          </label>
        );
      })}
      <BusinessPhoneField
        initial={initial?.phoneNumber}
        serverError={
          duplicate
            ? translate('Organisasjonsnummeret er allerede registrert.')
            : translate(error)
        }
      />
    </>
  );
}
