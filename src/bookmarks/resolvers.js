import api, { route } from '@forge/api';
import { kvs, WhereConditions } from '@forge/kvs';
import {
  logResolverError,
  logResolverStart,
  logResolverSuccess,
} from './logger.js';

export const getBookmarkKey = (accountId, issueKey) => `bookmark:${accountId}:${issueKey}`;

export const getBookmarkPrefix = (accountId) => `bookmark:${accountId}:`;

const requireAccountId = (context) => {
  const accountId = context?.accountId;
  if (!accountId) {
    throw new Error('Không xác định được accountId của user hiện tại.');
  }
  return accountId;
};

const requireIssueKey = (context) => {
  const issueKey = context?.extension?.issue?.key;
  if (!issueKey) {
    throw new Error('Không xác định được issueKey.');
  }
  return issueKey;
};

const fetchIssueFromJira = async (issueKey) => {
  const response = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,status`,
    { headers: { Accept: 'application/json' } },
  );

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Jira API failed (${response.status}): ${text}`);
  }

  const data = await response.json();
  return {
    issueKey: data.key,
    summary: data.fields?.summary ?? '',
    status: data.fields?.status?.name ?? 'Unknown',
  };
};

const mapBookmarkEntry = (key, value) => ({
  key,
  issueKey: value?.issueKey ?? key.split(':').slice(2).join(':'),
  summary: value?.summary ?? '',
  status: value?.status ?? '',
  bookmarkedAt: value?.bookmarkedAt ?? null,
});

export const registerBookmarkResolvers = (resolver) => {
  resolver.define('getBookmarkStatus', async ({ context }) => {
    const resolverName = 'getBookmarkStatus';
    const accountId = requireAccountId(context);
    const issueKey = requireIssueKey(context);

    logResolverStart(resolverName, { accountId, issueKey });

    try {
      const key = getBookmarkKey(accountId, issueKey);
      const stored = await kvs.get(key);

      const result = {
        bookmarked: Boolean(stored),
        bookmark: stored ? mapBookmarkEntry(key, stored) : null,
      };

      logResolverSuccess(resolverName, { accountId, issueKey, bookmarked: result.bookmarked });
      return result;
    } catch (error) {
      logResolverError(resolverName, error, { accountId, issueKey });
      throw error;
    }
  });

  resolver.define('toggleBookmark', async ({ context }) => {
    const resolverName = 'toggleBookmark';
    const accountId = requireAccountId(context);
    const issueKey = requireIssueKey(context);
    const key = getBookmarkKey(accountId, issueKey);

    logResolverStart(resolverName, { accountId, issueKey });

    try {
      const existing = await kvs.get(key);

      if (existing) {
        await kvs.delete(key);
        logResolverSuccess(resolverName, { accountId, issueKey, action: 'removed' });
        return { bookmarked: false, bookmark: null };
      }

      const issue = await fetchIssueFromJira(issueKey);
      const bookmark = {
        ...issue,
        bookmarkedAt: new Date().toISOString(),
      };

      await kvs.set(key, bookmark);
      logResolverSuccess(resolverName, { accountId, issueKey, action: 'added' });
      return { bookmarked: true, bookmark: mapBookmarkEntry(key, bookmark) };
    } catch (error) {
      logResolverError(resolverName, error, { accountId, issueKey });
      throw error;
    }
  });

  resolver.define('getMyBookmarks', async ({ context }) => {
    const resolverName = 'getMyBookmarks';
    const accountId = requireAccountId(context);
    const prefix = getBookmarkPrefix(accountId);

    logResolverStart(resolverName, { accountId });

    try {
      const bookmarks = [];
      let cursor;

      do {
        let query = kvs
          .query()
          .where('key', WhereConditions.beginsWith(prefix))
          .limit(25);

        if (cursor) {
          query = query.cursor(cursor);
        }

        const { results, nextCursor } = await query.getMany();
        bookmarks.push(...results.map(({ key, value }) => mapBookmarkEntry(key, value)));
        cursor = nextCursor;
      } while (cursor);

      bookmarks.sort((a, b) => {
        const aTime = a.bookmarkedAt ? new Date(a.bookmarkedAt).getTime() : 0;
        const bTime = b.bookmarkedAt ? new Date(b.bookmarkedAt).getTime() : 0;
        return bTime - aTime;
      });

      logResolverSuccess(resolverName, { accountId, count: bookmarks.length });
      return { bookmarks };
    } catch (error) {
      logResolverError(resolverName, error, { accountId });
      throw error;
    }
  });

  resolver.define('removeBookmark', async ({ payload, context }) => {
    const resolverName = 'removeBookmark';
    const accountId = requireAccountId(context);
    const key = payload?.key;

    if (!key) {
      throw new Error('Thiếu key của bookmark.');
    }

    const expectedPrefix = getBookmarkPrefix(accountId);
    if (!key.startsWith(expectedPrefix)) {
      throw new Error('Không được xóa bookmark của user khác.');
    }

    logResolverStart(resolverName, { accountId, key });

    try {
      const existing = await kvs.get(key);
      if (!existing) {
        throw new Error('Bookmark không tồn tại.');
      }

      await kvs.delete(key);
      logResolverSuccess(resolverName, { accountId, key, issueKey: existing.issueKey });
      return { deletedKey: key, issueKey: existing.issueKey };
    } catch (error) {
      logResolverError(resolverName, error, { accountId, key });
      throw error;
    }
  });
};
