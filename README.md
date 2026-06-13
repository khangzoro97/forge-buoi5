# forge-buoi5

Forge app UI Kit — KVS key-value, query pagination, và **Custom Entity Store** (CRUD + indexed query).

| Branch | Nội dung |
| --- | --- |
| `bt-1` | Cài đặt Cá nhân — `kvs.get/set/delete` |
| `bt-2` | Lịch sử hoạt động — `kvs.query` + cursor |
| `bt-3` | **Checklist** — custom entity + indexes + issueContext badge |

---

## Custom Entity: `checklist-item`

### Manifest

```yaml
app:
  storage:
    entities:
      - name: checklist-item
        attributes:
          title: { type: string }
          isDone: { type: boolean }
          priority: { type: integer }
          issueKey: { type: string }
        indexes:
          - isDone
          - name: by-issue-status
            partition: [issueKey]
            range: [priority]
```

### Indexes

| Index | Loại | Mục đích |
| --- | --- | --- |
| `isDone` | Simple | Filter items đã hoàn thành (`WhereConditions.equalTo(true)`) |
| `by-issue-status` | Composite | List items theo issue, sort theo priority |

---

## Panel: Checklist (`jira:issuePanel`)

### CRUD

| Thao tác | API | Mô tả |
| --- | --- | --- |
| **Add** | `kvs.entity('checklist-item').set(key, attrs)` | TextArea + Select priority |
| **List** | `.query().index('by-issue-status', { partition: [issueKey] }).sort(Sort.ASC)` | Sort theo priority |
| **Toggle** | `.get(key)` → `.set(key, { ...isDone: !current })` | Checkbox |
| **Delete** | `.delete(key)` | Nút Xóa |

### Resolver APIs

- `getChecklistItems` — list + stats `{ done, total }`
- `addChecklistItem` — create entity
- `toggleChecklistItem` — toggle `isDone`
- `deleteChecklistItem` — delete entity
- `queryDoneChecklistItems` — demo filter index `isDone`

---

## Issue Context badge (`dynamicProperties`)

Module `jira:issueContext` **Checklist** hiển thị lozenge **`X/Y`** (vd. `3/5`) khi panel thu gọn.

```javascript
export async function checklistDynamicProps(payload) {
  const { done, total } = await getChecklistStats(issueKey);
  return {
    status: {
      type: 'lozenge',
      value: { label: `${done}/${total}`, type: 'success' | 'inprogress' },
    },
  };
}
```

> Badge Forge chỉ nhận số nguyên — dùng **lozenge** để hiển thị `X/Y`. Cập nhật khi đóng issue context panel.

---

## Cấu trúc (bt-3)

```
forge-buoi5/
├── manifest.yml              # entity + indexes + issuePanel + issueContext
├── src/
│   ├── index.js              # CRUD resolvers + checklistDynamicProps
│   └── frontend/
│       ├── checklist.jsx           # issuePanel CRUD UI
│       └── checklist-context.jsx   # issueContext summary
└── README.md
```

## Chạy

```bash
npm install
forge deploy
forge install --upgrade --site khangnd97.atlassian.net --product jira
```

Sau deploy, kiểm tra indexes:

```bash
forge storage entities indexes list -e development
```

## Kiểm tra

1. Mở issue → panel **Checklist** — thêm items, toggle, xóa.
2. Sidebar phải → **Checklist** issue context — lozenge `X/Y`, mở ra thấy summary.
3. Hoàn thành hết items → lozenge chuyển `success`.
4. Items sort theo priority (1 = cao nhất).

## App ID

`ari:cloud:ecosystem::app/5858da44-7b38-4c3b-b0ae-02f7b86add84`
