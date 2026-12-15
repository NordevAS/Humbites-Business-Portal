/** A single pending user decision; dismissal and duplicate requests never approve an action. */
export function createConfirmationGate() {
  let resolve: ((approved: boolean) => void) | undefined;
  let owner: symbol | undefined;
  function settle(approved: boolean) {
    const done = resolve;
    resolve = undefined;
    owner = undefined;
    done?.(approved);
  }
  return {
    get pending() {
      return resolve !== undefined;
    },
    request(requestOwner?: symbol): Promise<boolean> {
      if (resolve) return Promise.resolve(false);
      owner = requestOwner;
      return new Promise<boolean>((done) => {
        resolve = done;
      });
    },
    settle,
    cancel(requestOwner: symbol): boolean {
      if (owner !== requestOwner) return false;
      settle(false);
      return true;
    },
  };
}

export function bookingCancellation(
  language: string,
  customer: string,
  date: string,
  time: string,
) {
  const english = /^en(?:-|$)/i.test(language);
  return {
    title: english ? 'Cancel booking?' : 'Avlyse booking?',
    message: [customer, date, time].join(' · '),
    confirmLabel: english ? 'Cancel booking' : 'Avlys booking',
    keyword: english ? ('CANCEL' as const) : ('AVLYS' as const),
  };
}

export function canConfirm(keyword: string | undefined, typed: string) {
  return keyword === undefined || typed === keyword;
}
