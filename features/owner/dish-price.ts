import { parseMoney } from './money';

export function dishPrice(extra: boolean, amount: string) {
  if (!extra) return 0;
  const minor = parseMoney(amount);
  if (minor < 1 || minor > 10000000)
    throw new Error('Tilleggsprisen må være mellom 0,01 og 100 000 kr.');
  return minor / 100;
}
