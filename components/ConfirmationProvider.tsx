'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePortalLanguage } from '@/features/owner/i18n/Language';
import { usePathname } from 'next/navigation';
import { CircleAlert, X } from 'lucide-react';
import { AlertDialog } from 'radix-ui';
import { canConfirm, createConfirmationGate } from '@/lib/confirmation';

type Confirmation = {
  title: string;
  message: string;
  confirmLabel: string;
  tone?: 'success' | 'danger' | 'warning';
  keyword?: 'AVLYS' | 'CANCEL';
};
type Confirm = (request: Confirmation) => Promise<boolean>;
type ConfirmationControls = {
  request: (request: Confirmation, owner: symbol) => Promise<boolean>;
  cancel: (owner: symbol) => void;
};
const ConfirmationContext = createContext<ConfirmationControls | null>(null);

export function ConfirmationProvider({ children }: { children: ReactNode }) {
  const [gate] = useState(createConfirmationGate);
  const [prompt, setPrompt] = useState<Confirmation | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState('');
  const { translate, language } = usePortalLanguage();
  const english = prompt?.keyword === 'CANCEL' || language === 'en';
  const origin = useRef<HTMLElement | null>(null);
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const settle = useCallback(
    (approved: boolean) => {
      if (!gate.pending) return;
      setPrompt(null);
      gate.settle(approved);
    },
    [gate],
  );
  const confirm = useCallback<ConfirmationControls['request']>(
    (request, owner) => {
      // A second caller cannot replace the pending prompt and approve the wrong action.
      if (gate.pending) return Promise.resolve(false);
      origin.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      setTyped('');
      setPrompt(request);
      return gate.request(owner);
    },
    [gate],
  );
  const cancel = useCallback(
    (owner: symbol) => {
      if (gate.cancel(owner)) setPrompt(null);
    },
    [gate],
  );
  useEffect(() => {
    // Leaving the workflow cancels its decision; navigation is never consent.
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      settle(false);
    }
  }, [pathname, settle]);
  useEffect(
    () => () => {
      gate.settle(false);
    },
    [gate],
  );
  return (
    <ConfirmationContext.Provider value={{ request: confirm, cancel }}>
      {children}
      <AlertDialog.Root
        open={prompt !== null}
        onOpenChange={(open) => {
          if (!open) settle(false);
        }}
      >
        <AlertDialog.Portal>
          <AlertDialog.Overlay
            className="confirmation-overlay"
            onClick={prompt?.keyword ? () => settle(false) : undefined}
          />
          <AlertDialog.Content
            className="confirmation-dialog"
            data-owner-tone={prompt?.tone}
            onOpenAutoFocus={(event) => {
              if (field.current) {
                event.preventDefault();
                field.current.focus();
              }
            }}
            onEscapeKeyDown={() => settle(false)}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              const trigger = origin.current;
              if (trigger?.isConnected && !trigger.matches(':disabled'))
                trigger.focus({ preventScroll: true });
              else {
                const fallback =
                  document.querySelector<HTMLElement>('main h1,main');
                if (fallback) {
                  fallback.tabIndex = -1;
                  fallback.focus({ preventScroll: true });
                }
              }
            }}
          >
            {prompt?.keyword && (
              <button
                type="button"
                className="confirmation-close"
                aria-label={english ? 'Close' : 'Lukk'}
                onClick={() => settle(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            )}
            <CircleAlert
              className="confirmation-icon"
              size={22}
              aria-hidden="true"
            />
            <AlertDialog.Title className="confirmation-title">
              {prompt && translate(prompt.title)}
            </AlertDialog.Title>
            <AlertDialog.Description className="confirmation-description">
              {prompt &&
                (prompt.keyword ? prompt.message : translate(prompt.message))}
            </AlertDialog.Description>
            {prompt?.keyword && (
              <label className="confirmation-keyword">
                <span>
                  {english ? 'Type ' : 'Skriv '}
                  <strong translate="no">{prompt.keyword}</strong>
                  {english
                    ? ' to enable the cancellation button.'
                    : ' for å aktivere avlysningsknappen.'}
                </span>
                <input
                  ref={field}
                  type="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  value={typed}
                  onChange={(event) => setTyped(event.currentTarget.value)}
                />
              </label>
            )}
            <div className="confirmation-actions">
              <AlertDialog.Cancel asChild>
                <button
                  type="button"
                  className="button button-secondary"
                  data-tone={prompt?.tone ? 'neutral' : undefined}
                  onClick={() => settle(false)}
                >
                  {prompt?.keyword
                    ? english
                      ? 'Keep booking'
                      : 'Behold booking'
                    : translate('Avbryt')}
                </button>
              </AlertDialog.Cancel>
              {prompt && (
                <AlertDialog.Action asChild>
                  <button
                    type="button"
                    className="button button-primary"
                    data-tone={prompt.tone}
                    disabled={!canConfirm(prompt.keyword, typed)}
                    onClick={(event) => {
                      if (
                        !canConfirm(prompt.keyword, field.current?.value ?? '')
                      ) {
                        event.preventDefault();
                        return;
                      }
                      settle(true);
                    }}
                  >
                    {translate(prompt.confirmLabel)}
                  </button>
                </AlertDialog.Action>
              )}
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </ConfirmationContext.Provider>
  );
}

export function useConfirmation(): Confirm {
  const controls = useContext(ConfirmationContext);
  if (!controls) throw new Error('ConfirmationProvider missing');
  const { request, cancel } = controls;
  const [owner] = useState(() => Symbol('confirmation-owner'));
  useEffect(() => () => cancel(owner), [cancel, owner]);
  return useCallback((value) => request(value, owner), [request, owner]);
}
