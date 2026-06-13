import { kvs } from '@forge/kvs';
import Resolver from '@forge/resolver';

const DEFAULT_SETTINGS = {
  language: 'vi',
  showAvatar: true,
  itemsPerPage: 25,
};

const getSettingsKey = (accountId) => `user-settings:${accountId}`;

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

export const handler = resolver.getDefinitions();
