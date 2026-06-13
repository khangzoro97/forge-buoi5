import { kvs, WhereConditions } from '@forge/kvs';
import Resolver from '@forge/resolver';

const DEFAULT_SETTINGS = {
  language: 'vi',
  showAvatar: true,
  itemsPerPage: 25,
};

const PAGE_SIZE = 5;
const MAX_EPOCH = 9_999_999_999_999;

const getSettingsKey = (accountId) => `user-settings:${accountId}`;

const getViewLogPrefix = (issueKey) => `view-log:${issueKey}:`;

/**
 * Timestamp trong key dùng inverted epoch (13 chữ số) để query ascending
 * trả về logs mới nhất trước khi paginate cursor.
 */
const buildViewLogKey = (issueKey, accountId) => {
  const timestamp = String(MAX_EPOCH - Date.now()).padStart(13, '0');
  return `view-log:${issueKey}:${timestamp}:${accountId}`;
};

const parseViewLogKey = (key) => {
  const parts = key.split(':');
  if (parts[0] !== 'view-log' || parts.length < 4) {
    return null;
  }

  const issueKey = parts[1];
  const timestamp = parts[2];
  const accountId = parts.slice(3).join(':');
  const viewedAtMs = MAX_EPOCH - Number(timestamp);

  return {
    key,
    issueKey,
    accountId,
    viewedAt: new Date(viewedAtMs).toISOString(),
  };
};

const mapQueryResults = (results) =>
  results
    .map(({ key, value }) => {
      const parsed = parseViewLogKey(key);
      if (!parsed) return null;
      return {
        key,
        issueKey: parsed.issueKey,
        accountId: parsed.accountId,
        viewedAt: value?.viewedAt ?? parsed.viewedAt,
      };
    })
    .filter(Boolean);

const queryViewLogs = async (issueKey, cursor) => {
  let query = kvs
    .query()
    .where('key', WhereConditions.beginsWith(getViewLogPrefix(issueKey)))
    .limit(PAGE_SIZE);

  if (cursor) {
    query = query.cursor(cursor);
  }

  const { results, nextCursor } = await query.getMany();
  return {
    logs: mapQueryResults(results),
    nextCursor: nextCursor ?? null,
  };
};

const deleteAllViewLogs = async (issueKey) => {
  let cursor;
  let deletedCount = 0;

  do {
    let query = kvs
      .query()
      .where('key', WhereConditions.beginsWith(getViewLogPrefix(issueKey)))
      .limit(25);

    if (cursor) {
      query = query.cursor(cursor);
    }

    const { results, nextCursor } = await query.getMany();

    for (const { key } of results) {
      await kvs.delete(key);
      deletedCount += 1;
    }

    cursor = nextCursor;
  } while (cursor);

  return { deletedCount };
};

const resolver = new Resolver();

resolver.define('getSettings', async ({ context }) => {
  const accountId = context.accountId;
  if (!accountId) {
    throw new Error('Không xác định được accountId của user hiện tại.');
  }

  const stored = await kvs.get(getSettingsKey(accountId));
  if (!stored) {
    return { settings: DEFAULT_SETTINGS, savedAt: null };
  }

  return {
    settings: { ...DEFAULT_SETTINGS, ...stored.settings },
    savedAt: stored.savedAt ?? null,
  };
});

resolver.define('saveSettings', async ({ payload, context }) => {
  const accountId = context.accountId;
  if (!accountId) {
    throw new Error('Không xác định được accountId của user hiện tại.');
  }

  const settings = {
    language: payload?.language ?? DEFAULT_SETTINGS.language,
    showAvatar: Boolean(payload?.showAvatar),
    itemsPerPage: Number(payload?.itemsPerPage) || DEFAULT_SETTINGS.itemsPerPage,
  };

  const savedAt = new Date().toISOString();
  const record = { settings, savedAt };

  await kvs.set(getSettingsKey(accountId), record);
  return record;
});

resolver.define('deleteSettings', async ({ context }) => {
  const accountId = context.accountId;
  if (!accountId) {
    throw new Error('Không xác định được accountId của user hiện tại.');
  }

  await kvs.delete(getSettingsKey(accountId));
  return { settings: DEFAULT_SETTINGS, savedAt: null };
});

resolver.define('recordView', async ({ context }) => {
  const accountId = context.accountId;
  const issueKey = context.extension?.issue?.key;

  if (!accountId) {
    throw new Error('Không xác định được accountId.');
  }
  if (!issueKey) {
    throw new Error('Không xác định được issueKey.');
  }

  const viewedAt = new Date().toISOString();
  const key = buildViewLogKey(issueKey, accountId);

  await kvs.set(key, { issueKey, accountId, viewedAt });
  return { key, viewedAt };
});

resolver.define('getViewLogs', async ({ payload, context }) => {
  const issueKey = context.extension?.issue?.key ?? payload?.issueKey;
  if (!issueKey) {
    throw new Error('Không xác định được issueKey.');
  }

  return queryViewLogs(issueKey, payload?.cursor ?? null);
});

resolver.define('clearViewLogs', async ({ context }) => {
  const issueKey = context.extension?.issue?.key;
  if (!issueKey) {
    throw new Error('Không xác định được issueKey.');
  }

  return deleteAllViewLogs(issueKey);
});

export const handler = resolver.getDefinitions();
