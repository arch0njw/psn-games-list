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

/** Pages through the full purchased-games library via offset/size, stopping at pageInfo.isLast. */
export async function fetchAllLibraryRecords(authorization: AuthorizationPayload): Promise<LibraryRecord[]> {
  const records: LibraryRecord[] = [];
  let start = 0;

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
    records.push(...games.map(toLibraryRecord));

    if (pageInfo.isLast || games.length === 0) break;
    start += PAGE_SIZE;
  }

  return records;
}
