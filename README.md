# forge-buoi5

Forge app — KVS, Custom Entity, Forge SQL, và **Confluence REST API** (`requestConfluence`).

| Branch | Nội dung |
| --- | --- |
| `bt-1` | Cài đặt Cá nhân — `kvs.get/set/delete` |
| `bt-2` | Lịch sử hoạt động — `kvs.query` + cursor |
| `bt-3` | Checklist — custom entity + indexes + issueContext |
| `bt-5` | Sprint Tasks — Forge SQL DDL/DML + `jira:projectPage` |
| `bt-6` | **Space Health Report** — Confluence API + `confluence:spacePage` |

---

## Confluence: Space Health Report (`bt-6`)

Module `confluence:spacePage` hiển thị báo cáo sức khỏe space.

### Scopes

```yaml
permissions:
  scopes:
    - read:page:confluence
    - read:space:confluence
    - read:label:confluence
    - search:confluence      # CQL search (space = KEY)
    - write:label:confluence # addLabel review-needed
    - storage:app            # các module Jira/KVS/SQL từ bt trước
```

### Resolvers → Confluence API

| Resolver | API | Mô tả |
| --- | --- | --- |
| `getSpacePages` | `GET /wiki/api/v2/spaces/{id}/pages` (paginate) | Tổng số pages trong space |
| `getRecentPages` | `GET /wiki/rest/api/content/search?cql=... ORDER BY created DESC` | 5 pages mới nhất |
| `getSpaceLabels` | CQL `space = KEY` + `expand=metadata.labels` | Aggregate labels, sort theo count |
| `addLabel` | `POST /wiki/rest/api/content/{id}/label` | Gắn label `review-needed` |

Backend dùng `@forge/api`:

```javascript
import api, { route } from '@forge/api';

const response = await api.asUser().requestConfluence(
  route`/wiki/rest/api/content/search?cql=${cql}&limit=5`,
  { headers: { Accept: 'application/json' } },
);
```

> Dùng `route` tagged template — không nối chuỗi path thủ công (tránh injection).

### UI

- **Badge** — tổng pages
- **DynamicTable** — 5 pages mới nhất + nút **Thêm label review-needed** từng dòng
- **TagGroup / Tag** — top labels (`name (count)`)

---

## Forge SQL (bt-5)

Xem phần Sprint Tasks: bảng `sprint_tasks`, migration, resolvers `createSprintTask` / `getSprintTasks` / `getSprintStats`.

---

## Cấu trúc (bt-6)

```
forge-buoi5/
├── manifest.yml
├── src/
│   ├── index.js
│   ├── confluence/
│   │   └── space-health.js       # requestConfluence helpers
│   ├── sql/
│   │   └── migration.js
│   └── frontend/
│       ├── space-health-report.jsx
│       └── sprint-tasks-page.jsx
└── README.md
```

## Chạy

### Jira (Sprint Tasks, Checklist, …)

```bash
npm install
forge deploy
forge install --upgrade --site khangnd97.atlassian.net --product jira
```

### Confluence (Space Health Report)

```bash
forge install --upgrade --site khangnd97.atlassian.net --product confluence
```

Sau cài, mở **Space → Space Health Report** trong sidebar space.

## Kiểm tra

1. Mở một Confluence space có vài pages và labels.
2. **Space Health Report** hiển thị Badge tổng pages.
3. Bảng 5 pages mới nhất — createdAt giảm dần.
4. Tags hiển thị labels phổ biến trong space.
5. Bấm **Thêm label review-needed** trên một page → refresh → label xuất hiện.

## App ID

`ari:cloud:ecosystem::app/5858da44-7b38-4c3b-b0ae-02f7b86add84`
