import { api } from '../../lib/booking/client';

export async function businessTrucks<T>(business: string) {
  const trucks: T[] = [];
  for (let page = 1; ; page++) {
    const result = await api<{ data: T[]; pagination?: { totalPages: number } }>(
      `owner/businesses/${business}/trucks?page=${page}&limit=100`,
    );
    trucks.push(...result.data);
    if (!result.data.length || page >= (result.pagination?.totalPages ?? 1))
      return trucks;
  }
}
