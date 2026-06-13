import { kvs, Sort, WhereConditions } from '@forge/kvs';
import sql from '@forge/sql';
import Resolver from '@forge/resolver';
import { v4 as uuidv4 } from 'uuid';

import { ensureSchema, runMigration } from './sql/migration.js';
import {
  addPageLabel,
  fetchRecentSpacePages,
  fetchSpaceLabels,
  fetchSpacePageTotal,
} from './confluence/space-health.js';
import { registerBookmarkResolvers } from './bookmarks/resolvers.js';

export { runMigration };

const ENTITY = 'checklist-item';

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

const listChecklistItemsForIssue = async (issueKey) => {
  let cursor;
  const items = [];

  do {
    let query = kvs
      .entity(ENTITY)
      .query()
      .index('by-issue-status', { partition: [issueKey] })
      .sort(Sort.ASC)
      .limit(25);

    if (cursor) {
      query = query.cursor(cursor);
    }

    const { results, nextCursor } = await query.getMany();
    items.push(
      ...results.map(({ key, value }) => ({
        key,
        ...value,
      })),
    );
    cursor = nextCursor;
  } while (cursor);

  return items;
};

const getChecklistStats = async (issueKey) => {
  const items = await listChecklistItemsForIssue(issueKey);
  const total = items.length;
  const done = items.filter((item) => item.isDone).length;
  return { done, total, items };
};

resolver.define('getChecklistItems', async ({ payload, context }) => {
  const issueKey = context.extension?.issue?.key ?? payload?.issueKey;
  if (!issueKey) {
    throw new Error('Không xác định được issueKey.');
  }

  const { done, total, items } = await getChecklistStats(issueKey);
  return { items, done, total };
});

resolver.define('addChecklistItem', async ({ payload, context }) => {
  const issueKey = context.extension?.issue?.key;
  if (!issueKey) {
    throw new Error('Không xác định được issueKey.');
  }

  const title = payload?.title?.trim();
  const priority = Number(payload?.priority);

  if (!title) {
    throw new Error('Tiêu đề không được để trống.');
  }
  if (Number.isNaN(priority) || priority < 1 || priority > 5) {
    throw new Error('Priority phải từ 1 đến 5.');
  }

  const key = `checklist-${uuidv4()}`;
  const item = {
    title,
    isDone: false,
    priority,
    issueKey,
  };

  await kvs.entity(ENTITY).set(key, item);
  const stats = await getChecklistStats(issueKey);
  return { key, item, ...stats };
});

resolver.define('toggleChecklistItem', async ({ payload, context }) => {
  const issueKey = context.extension?.issue?.key;
  const key = payload?.key;

  if (!key) {
    throw new Error('Thiếu key của checklist item.');
  }

  const current = await kvs.entity(ENTITY).get(key);
  if (!current) {
    throw new Error('Không tìm thấy checklist item.');
  }

  const item = {
    ...current,
    isDone: !current.isDone,
  };

  await kvs.entity(ENTITY).set(key, item);
  const stats = await getChecklistStats(issueKey ?? current.issueKey);
  return { key, item, ...stats };
});

resolver.define('deleteChecklistItem', async ({ payload, context }) => {
  const issueKey = context.extension?.issue?.key;
  const key = payload?.key;

  if (!key) {
    throw new Error('Thiếu key của checklist item.');
  }

  const current = await kvs.entity(ENTITY).get(key);
  await kvs.entity(ENTITY).delete(key);

  const stats = await getChecklistStats(issueKey ?? current?.issueKey);
  return { deletedKey: key, ...stats };
});

resolver.define('queryDoneChecklistItems', async () => {
  const { results } = await kvs
    .entity(ENTITY)
    .query()
    .index('isDone')
    .where(WhereConditions.equalTo(true))
    .limit(25)
    .getMany();

  return results.map(({ key, value }) => ({ key, ...value }));
});

resolver.define('createSprintTask', async ({ payload }) => {
  await ensureSchema();

  const issueKey = payload?.issueKey?.trim();
  const title = payload?.title?.trim();
  const status = payload?.status?.trim();
  const priority = payload?.priority?.trim();
  const assignee = payload?.assignee?.trim() || null;
  const createdAt = new Date().toISOString().slice(0, 19).replace('T', ' ');

  if (!issueKey || !title || !status || !priority) {
    throw new Error('issueKey, title, status và priority là bắt buộc.');
  }

  const result = await sql
    .prepare(
      `INSERT INTO sprint_tasks (issue_key, title, status, priority, assignee, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bindParams(issueKey, title, status, priority, assignee, createdAt)
    .execute();

  return {
    insertId: result.rows.insertId,
    affectedRows: result.rows.affectedRows,
  };
});

resolver.define('getSprintTasks', async ({ payload }) => {
  await ensureSchema();

  const issueKey = payload?.issueKey?.trim();
  const status = payload?.status?.trim();

  if (!issueKey || !status) {
    throw new Error('issueKey và status là bắt buộc cho filter.');
  }

  const result = await sql
    .prepare(
      `SELECT id, issue_key, title, status, priority, assignee, created_at
       FROM sprint_tasks
       WHERE issue_key = ? AND status = ?`,
    )
    .bindParams(issueKey, status)
    .execute();

  return result.rows;
});

resolver.define('getSprintStats', async () => {
  await ensureSchema();

  const result = await sql
    .prepare(`SELECT status, COUNT(*) AS count FROM sprint_tasks GROUP BY status`)
    .execute();

  return result.rows;
});

resolver.define('getSpacePages', async ({ context }) => fetchSpacePageTotal(context));

resolver.define('getRecentPages', async ({ context }) => fetchRecentSpacePages(context));

resolver.define('getSpaceLabels', async ({ context }) => fetchSpaceLabels(context));

resolver.define('addLabel', async ({ payload }) =>
  addPageLabel({ pageId: payload?.pageId, labelName: payload?.labelName ?? 'review-needed' }),
);

export async function checklistDynamicProps(payload) {
  const issueKey = payload?.extension?.issue?.key;
  if (!issueKey) {
    return {};
  }

  const { done, total } = await getChecklistStats(issueKey);

  return {
    status: {
      type: 'lozenge',
      value: {
        label: `${done}/${total}`,
        type: total > 0 && done === total ? 'success' : 'inprogress',
      },
    },
  };
}

registerBookmarkResolvers(resolver);

export const handler = resolver.getDefinitions();
