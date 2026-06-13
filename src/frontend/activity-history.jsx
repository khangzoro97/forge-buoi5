import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import ForgeReconciler, {
  Button,
  DynamicTable,
  SectionMessage,
  Stack,
  Text,
} from '@forge/react';

const formatViewedAt = (isoString) =>
  new Date(isoString).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

const tableHead = {
  cells: [
    { key: 'accountId', content: 'Account ID', shouldTruncate: true },
    { key: 'viewedAt', content: 'Thời gian xem' },
  ],
};

const ActivityHistoryPanel = () => {
  const [logs, setLogs] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [message, setMessage] = useState(null);

  const loadLogs = useCallback(async (cursor, append = false) => {
    const result = await invoke('getViewLogs', { cursor });
    setLogs((prev) => (append ? [...prev, ...result.logs] : result.logs));
    setNextCursor(result.nextCursor);
    return result;
  }, []);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      setMessage(null);

      try {
        await invoke('recordView');
        await loadLogs(null, false);
      } catch (error) {
        setMessage({
          appearance: 'error',
          title: 'Không tải được lịch sử',
          description: error?.message || 'Vui lòng thử lại.',
        });
      } finally {
        setLoading(false);
      }
    };

    init();
  }, [loadLogs]);

  const handleLoadMore = async () => {
    if (!nextCursor) return;

    setLoadingMore(true);
    setMessage(null);

    try {
      await loadLogs(nextCursor, true);
    } catch (error) {
      setMessage({
        appearance: 'error',
        title: 'Không tải thêm được',
        description: error?.message || 'Vui lòng thử lại.',
      });
    } finally {
      setLoadingMore(false);
    }
  };

  const handleClear = async () => {
    setClearing(true);
    setMessage(null);

    try {
      const result = await invoke('clearViewLogs');
      setLogs([]);
      setNextCursor(null);
      setMessage({
        appearance: 'success',
        title: 'Đã xóa lịch sử',
        description: `Đã xóa ${result.deletedCount} bản ghi view-log.`,
      });
    } catch (error) {
      setMessage({
        appearance: 'error',
        title: 'Xóa thất bại',
        description: error?.message || 'Không thể xóa lịch sử.',
      });
    } finally {
      setClearing(false);
    }
  };

  const rows = logs.map((log) => ({
    key: log.key,
    cells: [
      { key: 'accountId', content: log.accountId },
      { key: 'viewedAt', content: formatViewedAt(log.viewedAt) },
    ],
  }));

  if (loading) {
    return <Text>Đang ghi log và tải lịch sử...</Text>;
  }

  return (
    <Stack space="space.200">
      <Text>
        Key: view-log:{'{issueKey}'}:{'{timestamp}'}:{'{accountId}'} — query beginsWith view-log:{'{issueKey}'}:
      </Text>

      {logs.length === 0 ? (
        <Text>Chưa có lịch sử xem issue này.</Text>
      ) : (
        <DynamicTable
          caption="5 logs gần nhất mỗi trang"
          head={tableHead}
          rows={rows}
          rowsPerPage={5}
        />
      )}

      <Stack space="space.100">
        {nextCursor && (
          <Button appearance="default" onClick={handleLoadMore} isDisabled={loadingMore || clearing}>
            {loadingMore ? 'Đang tải...' : 'Xem thêm'}
          </Button>
        )}
        <Button appearance="danger" onClick={handleClear} isDisabled={clearing || logs.length === 0}>
          {clearing ? 'Đang xóa...' : 'Xóa lịch sử'}
        </Button>
      </Stack>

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
    <ActivityHistoryPanel />
  </React.StrictMode>,
);
