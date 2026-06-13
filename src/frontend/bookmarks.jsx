import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import ForgeReconciler, {
  Button,
  EmptyState,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
} from '@forge/react';

const VIEW = {
  LOADING: 'loading',
  ERROR: 'error',
  EMPTY: 'empty',
  SUCCESS: 'success',
};

const statusAppearance = (status) => {
  const normalized = String(status).toLowerCase();
  if (normalized.includes('done') || normalized.includes('closed')) return 'success';
  if (normalized.includes('progress')) return 'inprogress';
  if (normalized.includes('to do') || normalized.includes('open')) return 'new';
  return 'default';
};

const BookmarksPanel = () => {
  const [view, setView] = useState(VIEW.LOADING);
  const [errorMessage, setErrorMessage] = useState('');
  const [message, setMessage] = useState(null);

  const [bookmarked, setBookmarked] = useState(false);
  const [currentBookmark, setCurrentBookmark] = useState(null);
  const [myBookmarks, setMyBookmarks] = useState([]);

  const [toggling, setToggling] = useState(false);
  const [removingKey, setRemovingKey] = useState(null);

  const loadCurrentIssue = useCallback(async () => {
    const result = await invoke('getBookmarkStatus');
    setBookmarked(Boolean(result?.bookmarked));
    setCurrentBookmark(result?.bookmark ?? null);
    return result;
  }, []);

  const loadMyBookmarks = useCallback(async () => {
    const result = await invoke('getMyBookmarks');
    const list = result?.bookmarks ?? [];
    setMyBookmarks(list);
    return list;
  }, []);

  const loadAll = useCallback(async () => {
    setView(VIEW.LOADING);
    setErrorMessage('');

    try {
      await Promise.all([loadCurrentIssue(), loadMyBookmarks()]);
      setView(VIEW.SUCCESS);
    } catch (error) {
      setErrorMessage(error?.message || 'Không tải được bookmarks.');
      setView(VIEW.ERROR);
    }
  }, [loadCurrentIssue, loadMyBookmarks]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleToggle = async () => {
    setToggling(true);
    setMessage(null);

    try {
      const result = await invoke('toggleBookmark');
      setBookmarked(Boolean(result?.bookmarked));
      setCurrentBookmark(result?.bookmark ?? null);
      await loadMyBookmarks();

      if (result?.bookmarked) {
        setMessage({
          appearance: 'success',
          title: 'Đã thêm bookmark',
          description: `${result.bookmark.issueKey} — "${result.bookmark.summary}" đã được lưu vào KVS.`,
        });
      } else {
        setMessage({
          appearance: 'success',
          title: 'Đã bỏ bookmark',
          description: 'Issue không còn trong danh sách bookmark của bạn.',
        });
      }
    } catch (error) {
      setMessage({
        appearance: 'error',
        title: 'Toggle bookmark thất bại',
        description: error?.message || 'Vui lòng thử lại.',
      });
    } finally {
      setToggling(false);
    }
  };

  const handleRemove = async (key, issueKey) => {
    setRemovingKey(key);
    setMessage(null);

    try {
      await invoke('removeBookmark', { key });
      setMyBookmarks((prev) => prev.filter((item) => item.key !== key));

      const status = await loadCurrentIssue();
      if (!status?.bookmarked && currentBookmark?.key === key) {
        setBookmarked(false);
        setCurrentBookmark(null);
      }

      setMessage({
        appearance: 'success',
        title: 'Đã xóa bookmark',
        description: `${issueKey} đã được xóa khỏi KVS.`,
      });
    } catch (error) {
      setMessage({
        appearance: 'error',
        title: 'Xóa bookmark thất bại',
        description: error?.message || 'Vui lòng thử lại.',
      });
    } finally {
      setRemovingKey(null);
    }
  };

  if (view === VIEW.LOADING) {
    return <Spinner label="Đang tải bookmarks..." />;
  }

  if (view === VIEW.ERROR) {
    return (
      <Stack space="space.200">
        <SectionMessage appearance="error" title="Không tải được panel Bookmarks">
          <Text>{errorMessage}</Text>
        </SectionMessage>
        <Button onClick={loadAll}>Thử lại</Button>
      </Stack>
    );
  }

  return (
    <Stack space="space.200">
      {message && (
        <SectionMessage appearance={message.appearance} title={message.title}>
          <Text>{message.description}</Text>
        </SectionMessage>
      )}

      <Tabs id="bookmarks-tabs" defaultSelected={0}>
        <TabList>
          <Tab>Issue này</Tab>
          <Tab>Bookmarks của tôi</Tab>
        </TabList>

        <TabPanel>
          <Stack space="space.200">
            {bookmarked && currentBookmark ? (
              <Stack space="space.100">
                <Heading as="h3">{currentBookmark.issueKey}</Heading>
                <Text>{currentBookmark.summary}</Text>
                <Inline space="space.100" alignBlock="center">
                  <Lozenge appearance={statusAppearance(currentBookmark.status)}>
                    {currentBookmark.status}
                  </Lozenge>
                  <Text>Bookmarked: {new Date(currentBookmark.bookmarkedAt).toLocaleString()}</Text>
                </Inline>
              </Stack>
            ) : (
              <EmptyState
                header="Chưa bookmark issue này"
                description="Bấm nút bên dưới để lưu summary và status từ Jira API vào KVS."
              />
            )}

            <Button appearance="primary" onClick={handleToggle} isDisabled={toggling}>
              {toggling
                ? 'Đang xử lý...'
                : bookmarked
                  ? 'Bỏ bookmark'
                  : 'Thêm bookmark'}
            </Button>
          </Stack>
        </TabPanel>

        <TabPanel>
          {myBookmarks.length === 0 ? (
            <EmptyState
              header="Chưa có bookmark nào"
              description='Mở issue và thêm bookmark ở tab "Issue này".'
            />
          ) : (
            <Stack space="space.150">
              {myBookmarks.map((item) => (
                <Stack key={item.key} space="space.050">
                  <Inline spread="space-between" alignBlock="center">
                    <Stack space="space.050">
                      <Heading as="h4">{item.issueKey}</Heading>
                      <Text>{item.summary}</Text>
                      <Inline space="space.100" alignBlock="center">
                        <Lozenge appearance={statusAppearance(item.status)}>{item.status}</Lozenge>
                        <Text>{new Date(item.bookmarkedAt).toLocaleString()}</Text>
                      </Inline>
                    </Stack>
                    <Button
                      appearance="danger"
                      onClick={() => handleRemove(item.key, item.issueKey)}
                      isDisabled={removingKey === item.key}
                    >
                      {removingKey === item.key ? 'Đang xóa...' : 'Xóa'}
                    </Button>
                  </Inline>
                </Stack>
              ))}
            </Stack>
          )}
        </TabPanel>
      </Tabs>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <BookmarksPanel />
  </React.StrictMode>,
);
