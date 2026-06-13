# forge-buoi5

Forge app tích hợp **KVS + Jira API + Confluence API + Forge SQL** với error handling và structured logging.

| Branch | Nội dung |
| --- | --- |
| `bt-1` | Cài đặt Cá nhân — `kvs.get/set/delete` |
| `bt-2` | Lịch sử hoạt động — `kvs.query` + cursor |
| `bt-3` | Checklist — custom entity + indexes + issueContext |
| `bt-5` | Sprint Tasks — Forge SQL + `jira:projectPage` |
| `bt-6` | Space Health Report — Confluence API + `confluence:spacePage` |
| `bt-7` | **Bookmarks** — KVS + Jira API + error handling |

---

## Bookmarks (`bt-7`)

Panel `jira:issuePanel` **Bookmarks** — app hoàn chỉnh kết hợp KVS và Jira REST API.

### KVS key

```
bookmark:{accountId}:{issueKey}
```

Query danh sách: `kvs.query().where('key', WhereConditions.beginsWith('bookmark:{accountId}:'))`

### Resolvers

| Resolver | Mô tả |
| --- | --- |
| `getBookmarkStatus` | Kiểm tra issue hiện tại đã bookmark chưa |
| `toggleBookmark` | Add: gọi Jira API lấy summary/status → `kvs.set`. Remove: `kvs.delete` |
| `getMyBookmarks` | Query KVS `beginsWith`, sort theo `bookmarkedAt` DESC |
| `removeBookmark` | Xóa bookmark theo key (validate ownership) |

Jira API khi add bookmark:

```javascript
GET /rest/api/3/issue/{issueKey}?fields=summary,status
```

### Structured logging

Mọi resolver bookmark log JSON:

```json
{"level":"info","action":"toggleBookmark.success","timestamp":"...","accountId":"...","issueKey":"PROJ-1","action":"added"}
```

Xem logs: `forge logs -e development`

### UI — 2 tabs

| Tab | Nội dung |
| --- | --- |
| **Issue này** | Toggle bookmark, hiển thị summary/status nếu đã lưu |
| **Bookmarks của tôi** | Danh sách + nút **Xóa** từng item |

**UI states:** `Spinner` (loading) · `SectionMessage` (error/success feedback) · `EmptyState` · success content

Mọi action add/remove hiển thị `SectionMessage` success hoặc error.

### Scopes

```yaml
- storage:app
- read:jira-work
```

---

## Confluence: Space Health Report (`bt-6`)

Module `confluence:spacePage` — scopes `read:page/space/label:confluence`, `search:confluence`, `write:label:confluence`.

Resolvers: `getSpacePages`, `getRecentPages`, `getSpaceLabels`, `addLabel`.

---

## Forge SQL (bt-5)

Bảng `sprint_tasks`, migration `scheduledTrigger`, resolvers `createSprintTask` / `getSprintTasks` / `getSprintStats`.

---

## Cấu trúc (bt-7)

```
forge-buoi5/
├── manifest.yml
├── src/
│   ├── index.js
│   ├── bookmarks/
│   │   ├── logger.js           # structured logging
│   │   └── resolvers.js        # KVS + Jira API
│   ├── confluence/
│   ├── sql/
│   └── frontend/
│       ├── bookmarks.jsx
│       └── ...
└── README.md
```

## Chạy

```bash
npm install
forge deploy
forge install --upgrade --site khangnd97.atlassian.net --product jira
```

## Kiểm tra Bookmarks

1. Mở issue → panel **Bookmarks**.
2. Tab **Issue này** → **Thêm bookmark** → SectionMessage success, hiện summary/status.
3. Tab **Bookmarks của tôi** → thấy issue vừa lưu.
4. **Bỏ bookmark** hoặc **Xóa** → SectionMessage success, list cập nhật.
5. `forge logs` → thấy structured JSON logs.

## App ID

`ari:cloud:ecosystem::app/5858da44-7b38-4c3b-b0ae-02f7b86add84`
