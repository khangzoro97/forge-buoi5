import api, { route } from '@forge/api';

const PAGE_BATCH = 50;

const escapeCqlString = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

const getSpaceKey = (context) => {
  const key = context?.extension?.space?.key;
  if (!key) {
    throw new Error('Không xác định được space key từ Confluence context.');
  }
  return key;
};

const requestConfluenceJson = async (path, options = {}) => {
  const response = await api.asUser().requestConfluence(path, {
    headers: {
      Accept: 'application/json',
      ...options.headers,
    },
    ...options,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Confluence API failed (${response.status}): ${text}`);
  }

  return response.json();
};

const getSpaceId = async (spaceKey) => {
  const data = await requestConfluenceJson(route`/wiki/api/v2/spaces?keys=${spaceKey}`);
  const space = data.results?.[0];
  if (!space?.id) {
    throw new Error(`Không tìm thấy space "${spaceKey}".`);
  }
  return space.id;
};

/** Paginate v2 space pages — used for total count (getSpacePages). */
export const fetchSpacePageTotal = async (context) => {
  const spaceKey = getSpaceKey(context);
  const spaceId = await getSpaceId(spaceKey);

  let cursor;
  let totalPages = 0;

  do {
    const query = cursor
      ? route`/wiki/api/v2/spaces/${spaceId}/pages?limit=${PAGE_BATCH}&cursor=${cursor}`
      : route`/wiki/api/v2/spaces/${spaceId}/pages?limit=${PAGE_BATCH}`;

    const data = await requestConfluenceJson(query);
    totalPages += data.results?.length ?? 0;
    cursor = data._links?.next
      ? new URL(data._links.next, 'https://placeholder.local').searchParams.get('cursor')
      : null;
  } while (cursor);

  return { spaceKey, totalPages };
};

/** 5 pages mới nhất — CQL ORDER BY created DESC. */
export const fetchRecentSpacePages = async (context) => {
  const spaceKey = getSpaceKey(context);
  const cql = `space = "${escapeCqlString(spaceKey)}" AND type = page ORDER BY created DESC`;

  const data = await requestConfluenceJson(
    route`/wiki/rest/api/content/search?cql=${cql}&limit=5&expand=metadata.labels`,
  );

  const pages = (data.results ?? []).map((item) => ({
    id: item.id,
    title: item.title,
    createdAt: item.history?.createdDate ?? item.version?.when ?? null,
    status: item.status,
    labels: (item.metadata?.labels?.results ?? []).map((label) => label.name),
  }));

  return { spaceKey, pages };
};

/** Aggregate labels trong space qua CQL space = KEY. */
export const fetchSpaceLabels = async (context) => {
  const spaceKey = getSpaceKey(context);
  const cql = `space = "${escapeCqlString(spaceKey)}" AND type = page`;
  const labelCounts = new Map();

  let start = 0;

  while (true) {
    const data = await requestConfluenceJson(
      route`/wiki/rest/api/content/search?cql=${cql}&limit=${PAGE_BATCH}&start=${start}&expand=metadata.labels`,
    );

    for (const item of data.results ?? []) {
      for (const label of item.metadata?.labels?.results ?? []) {
        const name = label.name;
        if (name) {
          labelCounts.set(name, (labelCounts.get(name) ?? 0) + 1);
        }
      }
    }

    const batchSize = data.results?.length ?? 0;
    if (batchSize === 0) {
      break;
    }

    start += batchSize;
    if (start >= (data.totalSize ?? start)) {
      break;
    }
  }

  const labels = [...labelCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  return { spaceKey, labels };
};

export const addPageLabel = async ({ pageId, labelName = 'review-needed' }) => {
  if (!pageId) {
    throw new Error('Thiếu pageId.');
  }

  const response = await api.asUser().requestConfluence(route`/wiki/rest/api/content/${pageId}/label`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([{ prefix: 'global', name: labelName }]),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Add label failed (${response.status}): ${text}`);
  }

  return response.json();
};
