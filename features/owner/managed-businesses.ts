import { api, ApiError } from '../../lib/booking/client';

type Membership = {
  id: string | number;
  canManage?: boolean;
  foodtruckCount?: number;
};

export async function managedBusinesses<T extends Membership>(businesses: T[]) {
  const results = await Promise.all(
    businesses.map(async (item) => {
      if (item.canManage === false) return null;
      if (item.canManage === true && item.foodtruckCount !== undefined)
        return { ...item, foodtruckCount: item.foodtruckCount };
      // Older servers enforce owner access on the truck list, even when empty.
      try {
        const result = await api<{
          data: unknown[];
          pagination?: { totalCount: number };
        }>(`owner/businesses/${item.id}/trucks`);
        if (!Array.isArray(result?.data)) return null;
        return {
          ...item,
          foodtruckCount: result.pagination?.totalCount ?? result.data.length,
        };
      } catch (error) {
        if (error instanceof ApiError && [403, 404].includes(error.status))
          return null;
        throw error;
      }
    }),
  );
  return results.filter((item) => item !== null);
}
