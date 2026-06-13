# forge-buoi5

Forge app UI Kit — KVS, Custom Entity Store, và **Forge SQL** (DDL, DML, aggregate queries).

| Branch | Nội dung |
| --- | --- |
| `bt-1` | Cài đặt Cá nhân — `kvs.get/set/delete` |
| `bt-2` | Lịch sử hoạt động — `kvs.query` + cursor |
| `bt-3` | Checklist — custom entity + indexes + issueContext badge |
| `bt-5` | **Sprint Tasks** — Forge SQL DDL/DML + `jira:projectPage` |

---

## Forge SQL: bảng `sprint_tasks`

### Schema (DDL)

Migration chạy qua `scheduledTrigger` (interval: `hour`) **và** tự động trước mỗi resolver SQL (`ensureSchema`) — không cần đợi trigger khi dev.

```sql
CREATE TABLE IF NOT EXISTS sprint_tasks (
  id INT PRIMARY KEY AUTO_INCREMENT,
  issue_key VARCHAR(50) NOT NULL,
  title VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL,
  priority VARCHAR(50) NOT NULL,
  assignee VARCHAR(100),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)
```

```javascript
// src/sql/migration.js
migrationRunner.enqueue('v001_create_sprint_tasks', CREATE_SPRINT_TASKS_TABLE).run();
```

Manifest:

```yaml
modules:
  sql:
    - key: main
      engine: mysql
  scheduledTrigger:
    - key: sprint-tasks-schema
      function: runMigration
      interval: hour
```

> Thêm module `sql` kích hoạt **major version upgrade** — cần `forge install --upgrade` sau deploy.

---

## Resolvers (DML)

| Resolver | SQL | Mô tả |
| --- | --- | --- |
| `createSprintTask` | `INSERT ... VALUES (?, ?, ?, ?, ?, ?)` | Prepared statement với `?` placeholders |
| `getSprintTasks` | `SELECT ... WHERE issue_key = ? AND status = ?` | Filter theo issue + status |
| `getSprintStats` | `SELECT status, COUNT(*) GROUP BY status` | Aggregate thống kê theo status |

Ví dụ INSERT (không dùng string interpolation):

```javascript
await sql
  .prepare(`INSERT INTO sprint_tasks (...) VALUES (?, ?, ?, ?, ?, ?)`)
  .bindParams(issueKey, title, status, priority, assignee, createdAt)
  .execute();
```

---

## UI: `jira:projectPage` — Sprint Tasks

Trang project hiển thị:

1. **Stats cards** — số tasks theo từng status (từ `getSprintStats`)
2. **Form thêm task** — gọi `createSprintTask`
3. **Bảng tasks** — `DynamicTable` filter `issue_key` + `status` qua `getSprintTasks`

---

## Cấu trúc (bt-5)

```
forge-buoi5/
├── manifest.yml                    # sql + scheduledTrigger + projectPage
├── src/
│   ├── index.js                    # KVS resolvers + SQL resolvers + runMigration export
│   ├── sql/
│   │   └── migration.js            # DDL migrationRunner
│   └── frontend/
│       ├── sprint-tasks-page.jsx   # projectPage UI
│       ├── checklist.jsx
│       └── ...
└── README.md
```

## Chạy

```bash
npm install
forge deploy
forge install --upgrade --site khangnd97.atlassian.net --product jira
```

Migration chạy trong vòng 1 giờ sau deploy (scheduled trigger). Kiểm tra logs:

```bash
forge logs -e development
```

Xem schema trong Developer Console → **Storage → SQL → Manage**.

## Kiểm tra

1. Vào **Project → Apps → Sprint Tasks** trên Jira.
2. Thêm vài task với issue key (vd. `PROJ-1`), status khác nhau.
3. Stats cards cập nhật theo `GROUP BY status`.
4. Filter issue key + status → bảng chỉ hiện rows khớp `WHERE issue_key = ? AND status = ?`.
5. Developer Console → SQL → xác nhận bảng `sprint_tasks` và dữ liệu.

## App ID

`ari:cloud:ecosystem::app/5858da44-7b38-4c3b-b0ae-02f7b86add84`
