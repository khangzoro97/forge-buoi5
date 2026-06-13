# forge-buoi5

Forge app UI Kit với hai issue panels — **Cài đặt Cá nhân** (KVS get/set/delete) và **Lịch sử hoạt động** (KVS query + cursor pagination).

Branch `bt-2` — bài thực hành `kvs.query` với `WhereConditions.beginsWith`.

---

## Panel: Lịch sử hoạt động

Theo dõi mỗi lần user mở panel trên một issue.

### Key pattern

```
view-log:{issueKey}:{timestamp}:{accountId}
```

| Phần | Mô tả |
| --- | --- |
| `issueKey` | Key issue hiện tại (vd. `PROJ-123`) |
| `timestamp` | Inverted epoch 13 chữ số — sort ascending = mới nhất trước |
| `accountId` | Atlassian account ID user xem issue |

**Ví dụ:** `view-log:PROJ-123:9999999987654:712020:abc-def`

> `{timestamp}` trong key là `MAX_EPOCH - Date.now()` để `kvs.query().beginsWith(...)` trả logs mới nhất trước khi paginate bằng `nextCursor`. Giá trị `viewedAt` ISO thật lưu trong value object.

### Value lưu trong KVS

```json
{
  "issueKey": "PROJ-123",
  "accountId": "712020:...",
  "viewedAt": "2026-06-13T15:30:00.000Z"
}
```

---

## Luồng hoạt động

```
Mở panel
  → recordView()     → kvs.set("view-log:{issueKey}:{ts}:{accountId}", value)
  → getViewLogs()    → kvs.query().beginsWith("view-log:{issueKey}:").limit(5).getMany()

Xem thêm
  → getViewLogs({ cursor: nextCursor })   → 5 logs tiếp theo

Xóa lịch sử
  → clearViewLogs()  → query tất cả pages → kvs.delete từng key
```

---

## Resolver APIs (activity history)

| Function | KVS | Mô tả |
| --- | --- | --- |
| `recordView` | `kvs.set` | Ghi log khi panel mở |
| `getViewLogs` | `kvs.query` + `beginsWith` + `cursor` | 5 logs/trang + `nextCursor` |
| `clearViewLogs` | `kvs.query` loop + `kvs.delete` | Xóa toàn bộ logs của issue |

### Query example (server)

```javascript
const { results, nextCursor } = await kvs
  .query()
  .where('key', WhereConditions.beginsWith(`view-log:${issueKey}:`))
  .limit(5)
  .cursor(cursor) // optional
  .getMany();
```

---

## Panel: Cài đặt Cá nhân (bt-1)

Key: `user-settings:{accountId}` — xem branch `bt-1` hoặc phần resolver `getSettings` / `saveSettings` / `deleteSettings`.

---

## Cấu trúc

```
forge-buoi5/
├── manifest.yml
├── src/
│   ├── index.js                         # KVS resolvers
│   └── frontend/
│       ├── personal-settings.jsx
│       └── activity-history.jsx
└── README.md
```

## Chạy

```bash
npm install
forge deploy
forge install --upgrade --site khangnd97.atlassian.net --product jira
```

## Kiểm tra activity history

1. Mở issue → panel **Lịch sử hoạt động (DEVELOPMENT)**.
2. Mỗi lần mở → thêm 1 log, hiển thị 5 gần nhất.
3. Mở panel nhiều lần / nhiều user → **Xem thêm** load 5 logs cũ hơn qua `nextCursor`.
4. **Xóa lịch sử** → query + delete hết logs của issue đó.

## Lưu ý KVS

- `kvs.query` là **eventually consistent** — log vừa ghi có thể chưa hiện ngay (refresh panel).
- `nextCursor` **không ổn định** — không persist, chỉ dùng trong session pagination.
- `kvs.get` strict consistent; `kvs.query` dùng cho list + pagination.

## App ID

`ari:cloud:ecosystem::app/5858da44-7b38-4c3b-b0ae-02f7b86add84`
