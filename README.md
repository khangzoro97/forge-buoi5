# forge-buoi5 — Cài đặt Cá nhân (KVS)

Forge app **UI Kit** với module `jira:issuePanel` — lưu preferences cá nhân qua Key-Value Store (`@forge/kvs`).

## Chức năng

- Panel **Cài đặt Cá nhân** trên mọi Jira issue.
- Form 3 settings:
  - **Ngôn ngữ ưa thích** — Select (vi / en / ja)
  - **Hiển thị avatar** — Checkbox
  - **Số items/trang** — Textfield (number, 1–100)
- **Load** khi mở panel: `invoke('getSettings')` → `kvs.get`
- **Save**: `invoke('saveSettings')` → `kvs.set`
- **Reset về mặc định**: `invoke('deleteSettings')` → `kvs.delete`
- Hiển thị **"Đã lưu lúc …"** sau khi save thành công.

## Key design

```
user-settings:{accountId}
```

- **Global per-user** — không dùng `issueKey`.
- `accountId` lấy từ `context.accountId` trong resolver (không tin client gửi lên).
- KVS tự scope theo app installation (tenant-safe).

### Giá trị lưu trong KVS

```json
{
  "settings": {
    "language": "vi",
    "showAvatar": true,
    "itemsPerPage": 25
  },
  "savedAt": "2026-06-13T10:30:00.000Z"
}
```

### Mặc định (khi chưa lưu hoặc sau delete)

| Setting | Default |
| --- | --- |
| language | `vi` |
| showAvatar | `true` |
| itemsPerPage | `25` |

## Cấu trúc

```
forge-buoi5/
├── manifest.yml
├── src/
│   ├── index.js                    # getSettings, saveSettings, deleteSettings
│   └── frontend/
│       └── personal-settings.jsx   # Form UI Kit
└── README.md
```

## Resolver APIs

| Function | KVS | Mô tả |
| --- | --- | --- |
| `getSettings` | `kvs.get(key)` | Load settings + savedAt |
| `saveSettings` | `kvs.set(key, value)` | Lưu settings mới + timestamp |
| `deleteSettings` | `kvs.delete(key)` | Xóa key, trả defaults |

## Yêu cầu

- Node.js 22
- Forge CLI
- Scope `storage:app` trong manifest

## Cài đặt

```bash
npm install
forge register forge-buoi5   # lần đầu
forge deploy
forge install --site <site>.atlassian.net --product jira
```

Nếu thêm scope: `forge install --upgrade --site <site>.atlassian.net --product jira`

## Kiểm tra

1. Mở issue bất kỳ → panel **Cài đặt Cá nhân (DEVELOPMENT)**.
2. Form hiển thị giá trị hiện tại (hoặc default lần đầu).
3. Đổi settings → **Lưu** → thấy "Đã lưu lúc …".
4. Đóng/mở lại panel → settings được giữ.
5. **Reset về mặc định** → form về default, timestamp biến mất.

## App ID

`ari:cloud:ecosystem::app/5858da44-7b38-4c3b-b0ae-02f7b86add84`

Đã cài trên `khangnd97.atlassian.net`.
