import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import ForgeReconciler, {
  Button,
  Checkbox,
  Label,
  SectionMessage,
  Select,
  Stack,
  Text,
  TextArea,
} from '@forge/react';

const PRIORITY_OPTIONS = [
  { label: '1 — Cao nhất', value: 1 },
  { label: '2 — Cao', value: 2 },
  { label: '3 — Trung bình', value: 3 },
  { label: '4 — Thấp', value: 4 },
  { label: '5 — Thấp nhất', value: 5 },
];

const ChecklistPanel = () => {
  const [items, setItems] = useState([]);
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState(3);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  const applyStats = useCallback((result) => {
    setItems(result.items ?? []);
    setDone(result.done ?? 0);
    setTotal(result.total ?? 0);
  }, []);

  const loadItems = useCallback(async () => {
    const result = await invoke('getChecklistItems');
    applyStats(result);
    return result;
  }, [applyStats]);

  useEffect(() => {
    loadItems()
      .catch((error) => {
        setMessage({
          appearance: 'error',
          title: 'Không tải được checklist',
          description: error?.message || 'Vui lòng thử lại.',
        });
      })
      .finally(() => setLoading(false));
  }, [loadItems]);

  const handleAdd = async () => {
    setSubmitting(true);
    setMessage(null);

    try {
      const result = await invoke('addChecklistItem', { title, priority });
      applyStats(result);
      setTitle('');
      setMessage({
        appearance: 'success',
        title: 'Đã thêm item',
        description: `"${result.item.title}" đã được lưu vào entity checklist-item.`,
      });
    } catch (error) {
      setMessage({
        appearance: 'error',
        title: 'Thêm thất bại',
        description: error?.message || 'Không thể thêm item.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (key) => {
    try {
      const result = await invoke('toggleChecklistItem', { key });
      applyStats(result);
    } catch (error) {
      setMessage({
        appearance: 'error',
        title: 'Cập nhật thất bại',
        description: error?.message || 'Không thể toggle item.',
      });
    }
  };

  const handleDelete = async (key) => {
    try {
      const result = await invoke('deleteChecklistItem', { key });
      applyStats(result);
    } catch (error) {
      setMessage({
        appearance: 'error',
        title: 'Xóa thất bại',
        description: error?.message || 'Không thể xóa item.',
      });
    }
  };

  if (loading) {
    return <Text>Đang tải checklist...</Text>;
  }

  return (
    <Stack space="space.200">
      <Text>{done}/{total} hoàn thành — query index by-issue-status (partition=issueKey, range=priority)</Text>

      <Stack space="space.100">
        <Label labelFor="checklist-title">Tiêu đề item</Label>
        <TextArea
          id="checklist-title"
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Nhập nội dung checklist..."
        />
        <Label labelFor="checklist-priority">Priority</Label>
        <Select
          inputId="checklist-priority"
          options={PRIORITY_OPTIONS}
          value={PRIORITY_OPTIONS.find((opt) => opt.value === priority)}
          onChange={(option) => setPriority(option.value)}
        />
        <Button appearance="primary" onClick={handleAdd} isDisabled={submitting || !title.trim()}>
          {submitting ? 'Đang thêm...' : 'Thêm item'}
        </Button>
      </Stack>

      {items.length === 0 ? (
        <Text>Chưa có item nào cho issue này.</Text>
      ) : (
        <Stack space="space.100">
          {items.map((item) => (
            <Stack key={item.key} space="space.050">
              <Checkbox
                label={`[P${item.priority}] ${item.title}`}
                isChecked={item.isDone}
                onChange={() => handleToggle(item.key)}
              />
              <Button appearance="subtle" onClick={() => handleDelete(item.key)}>
                Xóa
              </Button>
            </Stack>
          ))}
        </Stack>
      )}

      {message && (
        <SectionMessage appearance={message.appearance} title={message.title}>
          <Text>{message.description}</Text>
        </SectionMessage>
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <ChecklistPanel />
  </React.StrictMode>,
);
