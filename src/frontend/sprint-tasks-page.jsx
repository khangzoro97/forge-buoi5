import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke } from '@forge/bridge';
import ForgeReconciler, {
  Box,
  Button,
  DynamicTable,
  Heading,
  Inline,
  Label,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Text,
  Textfield,
  xcss,
} from '@forge/react';

const STATUS_OPTIONS = [
  { label: 'To Do', value: 'To Do' },
  { label: 'In Progress', value: 'In Progress' },
  { label: 'Done', value: 'Done' },
];

const PRIORITY_OPTIONS = [
  { label: 'Highest', value: 'Highest' },
  { label: 'High', value: 'High' },
  { label: 'Medium', value: 'Medium' },
  { label: 'Low', value: 'Low' },
];

const statCardStyles = xcss({
  padding: 'space.200',
  backgroundColor: 'elevation.surface.raised',
  borderRadius: 'border.radius.200',
  borderWidth: 'border.width',
  borderColor: 'color.border',
  borderStyle: 'solid',
  minWidth: 'size.800',
});

const tableHead = {
  cells: [
    { key: 'id', content: 'ID', width: 8 },
    { key: 'issue_key', content: 'Issue Key', width: 14 },
    { key: 'title', content: 'Title', shouldTruncate: true },
    { key: 'status', content: 'Status' },
    { key: 'priority', content: 'Priority' },
    { key: 'assignee', content: 'Assignee' },
    { key: 'created_at', content: 'Created' },
  ],
};

const statusAppearance = (status) => {
  switch (status) {
    case 'Done':
      return 'success';
    case 'In Progress':
      return 'inprogress';
    case 'To Do':
      return 'new';
    default:
      return 'default';
  }
};

const textValue = (event) => event.target.value;

const formatDate = (value) => {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
};

const StatCard = ({ label, count }) => (
  <Box xcss={statCardStyles}>
    <Stack space="space.050">
      <Text>{label}</Text>
      <Heading as="h3">{count}</Heading>
    </Stack>
  </Box>
);

const SprintTasksPage = () => {
  const [stats, setStats] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  const [filterIssueKey, setFilterIssueKey] = useState('PROJ-1');
  const [filterStatus, setFilterStatus] = useState('To Do');

  const [issueKey, setIssueKey] = useState('PROJ-1');
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState('To Do');
  const [priority, setPriority] = useState('Medium');
  const [assignee, setAssignee] = useState('');

  const loadStats = useCallback(async () => {
    const rows = await invoke('getSprintStats');
    setStats(rows ?? []);
    return rows;
  }, []);

  const loadTasks = useCallback(async () => {
    const rows = await invoke('getSprintTasks', {
      issueKey: filterIssueKey.trim(),
      status: filterStatus,
    });
    setTasks(rows ?? []);
    return rows;
  }, [filterIssueKey, filterStatus]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      await Promise.all([loadStats(), loadTasks()]);
    } catch (error) {
      setMessage({
        appearance: 'error',
        title: 'Không tải được dữ liệu',
        description: error?.message || 'Vui lòng thử lại.',
      });
    } finally {
      setLoading(false);
    }
  }, [loadStats, loadTasks]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleCreate = async () => {
    setSubmitting(true);
    setMessage(null);

    try {
      await invoke('createSprintTask', {
        issueKey: issueKey.trim(),
        title: title.trim(),
        status,
        priority,
        assignee: assignee.trim() || null,
      });
      setTitle('');
      setAssignee('');
      await refresh();
      setMessage({
        appearance: 'success',
        title: 'Đã thêm sprint task',
        description: 'Task mới đã được INSERT vào bảng sprint_tasks.',
      });
    } catch (error) {
      setMessage({
        appearance: 'error',
        title: 'Không tạo được task',
        description: error?.message || 'Vui lòng thử lại.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const tableRows = useMemo(
    () =>
      tasks.map((task) => ({
        key: String(task.id),
        cells: [
          { key: `${task.id}-id`, content: String(task.id) },
          { key: `${task.id}-issue`, content: task.issue_key },
          { key: `${task.id}-title`, content: task.title },
          {
            key: `${task.id}-status`,
            content: <Lozenge appearance={statusAppearance(task.status)}>{task.status}</Lozenge>,
          },
          { key: `${task.id}-priority`, content: task.priority },
          { key: `${task.id}-assignee`, content: task.assignee || '—' },
          { key: `${task.id}-created`, content: formatDate(task.created_at) },
        ],
      })),
    [tasks],
  );

  const totalTasks = stats.reduce((sum, row) => sum + Number(row.count ?? 0), 0);

  if (loading) {
    return <Spinner label="Đang tải Sprint Tasks..." />;
  }

  return (
    <Stack space="space.300">
      <Heading as="h1">Sprint Tasks (Forge SQL)</Heading>

      {message && (
        <SectionMessage appearance={message.appearance} title={message.title}>
          <Text>{message.description}</Text>
        </SectionMessage>
      )}

      <Stack space="space.100">
        <Heading as="h2">Thống kê theo status</Heading>
        <Text>Aggregate query: SELECT status, COUNT(*) GROUP BY status</Text>
        <Inline space="space.100" wrap="wrap">
          <StatCard label="Tổng tasks" count={totalTasks} />
          {stats.map((row) => (
            <StatCard key={row.status} label={row.status} count={Number(row.count)} />
          ))}
          {stats.length === 0 && <Text>Chưa có task nào trong database.</Text>}
        </Inline>
      </Stack>

      <Stack space="space.100">
        <Heading as="h2">Thêm task mới</Heading>
        <Text>INSERT với prepared statement (? placeholders)</Text>
        <Inline space="space.100" alignBlock="end" wrap="wrap">
          <Stack space="space.050">
            <Label labelFor="create-issue-key">Issue Key</Label>
            <Textfield id="create-issue-key" value={issueKey} onChange={(e) => setIssueKey(textValue(e))} />
          </Stack>
          <Stack space="space.050">
            <Label labelFor="create-title">Title</Label>
            <Textfield id="create-title" value={title} onChange={(e) => setTitle(textValue(e))} />
          </Stack>
          <Stack space="space.050">
            <Label labelFor="create-status">Status</Label>
            <Select
              inputId="create-status"
              options={STATUS_OPTIONS}
              value={STATUS_OPTIONS.find((o) => o.value === status)}
              onChange={(option) => setStatus(option.value)}
            />
          </Stack>
          <Stack space="space.050">
            <Label labelFor="create-priority">Priority</Label>
            <Select
              inputId="create-priority"
              options={PRIORITY_OPTIONS}
              value={PRIORITY_OPTIONS.find((o) => o.value === priority)}
              onChange={(option) => setPriority(option.value)}
            />
          </Stack>
          <Stack space="space.050">
            <Label labelFor="create-assignee">Assignee</Label>
            <Textfield id="create-assignee" value={assignee} onChange={(e) => setAssignee(textValue(e))} />
          </Stack>
          <Button appearance="primary" onClick={handleCreate} isDisabled={submitting || !title.trim()}>
            {submitting ? 'Đang lưu...' : 'Thêm task'}
          </Button>
        </Inline>
      </Stack>

      <Stack space="space.100">
        <Inline spread="space-between" alignBlock="center">
          <Heading as="h2">Danh sách tasks</Heading>
          <Button onClick={refresh}>Refresh</Button>
        </Inline>
        <Text>SELECT WHERE issue_key = ? AND status = ?</Text>
        <Inline space="space.100" alignBlock="end" wrap="wrap">
          <Stack space="space.050">
            <Label labelFor="filter-issue-key">Filter Issue Key</Label>
            <Textfield id="filter-issue-key" value={filterIssueKey} onChange={(e) => setFilterIssueKey(textValue(e))} />
          </Stack>
          <Stack space="space.050">
            <Label labelFor="filter-status">Filter Status</Label>
            <Select
              inputId="filter-status"
              options={STATUS_OPTIONS}
              value={STATUS_OPTIONS.find((o) => o.value === filterStatus)}
              onChange={(option) => setFilterStatus(option.value)}
            />
          </Stack>
          <Button appearance="primary" onClick={loadTasks}>
            Áp dụng filter
          </Button>
        </Inline>
        <DynamicTable
          caption="Sprint tasks filtered by issue key and status"
          head={tableHead}
          rows={tableRows}
          rowsPerPage={10}
          emptyView="Không có task khớp filter."
        />
      </Stack>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <SprintTasksPage />
  </React.StrictMode>,
);
