import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke } from '@forge/bridge';
import ForgeReconciler, {
  Badge,
  Box,
  Button,
  DynamicTable,
  Heading,
  Inline,
  SectionMessage,
  Spinner,
  Stack,
  Tag,
  TagGroup,
  Text,
  useProductContext,
  xcss,
} from '@forge/react';

const headerStyles = xcss({
  padding: 'space.200',
  backgroundColor: 'elevation.surface.raised',
  borderRadius: 'border.radius.200',
  borderWidth: 'border.width',
  borderColor: 'color.border',
  borderStyle: 'solid',
});

const formatDate = (value) => {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
};

const tableHead = {
  cells: [
    { key: 'title', content: 'Title', shouldTruncate: true },
    { key: 'createdAt', content: 'Created' },
    { key: 'status', content: 'Status' },
    { key: 'labels', content: 'Labels' },
    { key: 'action', content: 'Action', width: 22 },
  ],
};

const SpaceHealthReport = () => {
  const productContext = useProductContext();
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(null);
  const [totalPages, setTotalPages] = useState(0);
  const [recentPages, setRecentPages] = useState([]);
  const [labels, setLabels] = useState([]);
  const [addingPageId, setAddingPageId] = useState(null);

  const spaceKey = productContext?.extension?.space?.key;

  const loadReport = useCallback(async () => {
    setLoading(true);
    setMessage(null);

    try {
      const [pagesResult, recentResult, labelsResult] = await Promise.all([
        invoke('getSpacePages'),
        invoke('getRecentPages'),
        invoke('getSpaceLabels'),
      ]);

      setTotalPages(pagesResult?.totalPages ?? 0);
      setRecentPages(recentResult?.pages ?? []);
      setLabels(labelsResult?.labels ?? []);
    } catch (error) {
      setMessage({
        appearance: 'error',
        title: 'Không tải được Space Health Report',
        description: error?.message || 'Vui lòng thử lại.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!productContext) {
      return;
    }
    loadReport();
  }, [productContext, loadReport]);

  const handleAddLabel = async (pageId) => {
    setAddingPageId(pageId);
    setMessage(null);

    try {
      await invoke('addLabel', { pageId, labelName: 'review-needed' });
      setMessage({
        appearance: 'success',
        title: 'Đã thêm label',
        description: `Label "review-needed" đã được gắn vào page ${pageId}.`,
      });
      await loadReport();
    } catch (error) {
      setMessage({
        appearance: 'error',
        title: 'Không thêm được label',
        description: error?.message || 'Vui lòng thử lại.',
      });
    } finally {
      setAddingPageId(null);
    }
  };

  const tableRows = useMemo(
    () =>
      recentPages.map((page) => ({
        key: String(page.id),
        cells: [
          { key: `${page.id}-title`, content: page.title },
          { key: `${page.id}-created`, content: formatDate(page.createdAt) },
          { key: `${page.id}-status`, content: page.status ?? '—' },
          {
            key: `${page.id}-labels`,
            content: page.labels?.length ? page.labels.join(', ') : '—',
          },
          {
            key: `${page.id}-action`,
            content: (
              <Button
                appearance="primary"
                isDisabled={addingPageId === page.id}
                onClick={() => handleAddLabel(page.id)}
              >
                {addingPageId === page.id ? 'Đang thêm...' : 'Thêm label review-needed'}
              </Button>
            ),
          },
        ],
      })),
    [recentPages, addingPageId],
  );

  if (!productContext) {
    return <Spinner label="Đang tải Confluence context..." />;
  }

  if (loading) {
    return <Spinner label="Đang tải Space Health Report..." />;
  }

  return (
    <Stack space="space.300">
      <Heading as="h1">Space Health Report</Heading>
      <Text>Space: {spaceKey ?? '—'}</Text>

      {message && (
        <SectionMessage appearance={message.appearance} title={message.title}>
          <Text>{message.description}</Text>
        </SectionMessage>
      )}

      <Inline space="space.100" alignBlock="center">
        <Button onClick={loadReport}>Refresh</Button>
      </Inline>

      <Box xcss={headerStyles}>
        <Stack space="space.100">
          <Text>Tổng số pages trong space</Text>
          <Badge appearance="primary">{totalPages}</Badge>
        </Stack>
      </Box>

      <Stack space="space.100">
        <Heading as="h2">5 pages tạo gần nhất</Heading>
        <Text>Sắp xếp theo createdAt DESC (CQL ORDER BY created DESC)</Text>
        <DynamicTable
          caption="Recent pages in space"
          head={tableHead}
          rows={tableRows}
          rowsPerPage={5}
          emptyView="Không có page nào trong space."
        />
      </Stack>

      <Stack space="space.100">
        <Heading as="h2">Top labels trong space</Heading>
        <Text>CQL: space = KEY — aggregate từ metadata.labels</Text>
        {labels.length === 0 ? (
          <Text>Chưa có label nào trong space.</Text>
        ) : (
          <TagGroup>
            {labels.map((label) => (
              <Tag key={label.name} text={`${label.name} (${label.count})`} color="blueLight" />
            ))}
          </TagGroup>
        )}
      </Stack>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <SpaceHealthReport />
  </React.StrictMode>,
);
