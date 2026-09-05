import { call } from 'psn-api';
import type { AuthorizationPayload } from 'psn-api';

const GRAPHQL_BASE_URL = 'https://web.np.playstation.com/api/graphql/v1/op';

/**
 * PSN's web client authenticates GraphQL calls with a persisted-query hash
 * instead of sending a query body. Hashes are found by opening devtools on
 * a page like library.playstation.com and inspecting requests to this
 * endpoint — the same approach psn-api documents for its own persisted
 * queries (see psn-api's graphql/operationHashes.ts).
 */
export async function callPersistedQuery<T>(
  authorization: AuthorizationPayload,
  operationName: string,
  variables: Record<string, unknown>,
  sha256Hash: string,
): Promise<T> {
  const url = new URL(GRAPHQL_BASE_URL);
  url.searchParams.set('operationName', operationName);
  url.searchParams.set('variables', JSON.stringify(variables));
  url.searchParams.set('extensions', JSON.stringify({ persistedQuery: { version: 1, sha256Hash } }));

  return call<T>({ url: url.toString() }, authorization);
}
