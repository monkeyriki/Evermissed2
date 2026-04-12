/**
 * Next.js 15+ server pages may receive `searchParams` as a Promise.
 * Use this so `?plan=` and other query params resolve correctly.
 */
export async function awaitRouteSearchParams<T extends object>(
  input: T | Promise<T> | undefined
): Promise<T | undefined> {
  if (input === undefined) return undefined;
  return await Promise.resolve(input);
}
