import type { AuthorizationPayload } from 'psn-api';
import type { LibraryRecord } from '@psn-library/shared';
import { callPersistedQuery } from './psnGraphql.js';

const PURCHASED_GAME_LIST_HASH = '827a423f6a8ddca4107ac01395af2ec0eafd8396fc7fa204aaf9b7ed2eefa168';

// Matches the page size PSN's own web client requests.
const PAGE_SIZE = 24;

interface PurchasedGame {
  titleId: string;
  productId: string;
  name: string;
  platform: string;
  image: { url: string } | null;
}

interface PurchasedGameListResponse {
  data: {
    purchasedTitlesRetrieve: {
      games: PurchasedGame[];
      pageInfo: { isLast: boolean };
    };
  };
}

function toLibraryRecord(game: PurchasedGame): LibraryRecord {
  return {
    titleId: game.titleId,
    productId: game.productId,
    name: game.name,
    imageUrl: game.image?.url ?? null,
    category: null, // getPurchasedGameList doesn't return a category
    platform: game.platform ?? null,
  };
}

/**
 * Pages through the full purchased-games library via offset/size, stopping at
 * pageInfo.isLast. Calls `onPage` with each page's records as they arrive, so
 * a caller can persist incrementally — if a later page's request throws, pages
 * already fetched aren't lost, only the remainder. Returns the total count of
 * records across all pages that succeeded before any failure.
 */
export async function fetchAllLibraryRecords(
  authorization: AuthorizationPayload,
  onPage: (records: LibraryRecord[]) => Promise<void> | void,
): Promise<number> {
  let start = 0;
  let total = 0;

  while (true) {
    const response = await callPersistedQuery<PurchasedGameListResponse>(
      authorization,
      'getPurchasedGameList',
      {
        isActive: true,
        platform: ['ps4', 'ps5'],
        size: PAGE_SIZE,
        start,
        sortBy: 'ACTIVE_DATE',
        sortDirection: 'desc',
      },
      PURCHASED_GAME_LIST_HASH,
    );

    const { games, pageInfo } = response.data.purchasedTitlesRetrieve;
    const records = games.map(toLibraryRecord);
    await onPage(records);
    total += records.length;

    if (pageInfo.isLast || games.length === 0) break;
    start += PAGE_SIZE;
  }

  return total;
}
