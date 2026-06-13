import React, { useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import ForgeReconciler, { Stack, Text } from '@forge/react';

const ChecklistContextSummary = () => {
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    invoke('getChecklistItems')
      .then((result) => {
        setDone(result.done ?? 0);
        setTotal(result.total ?? 0);
      })
      .catch(() => {
        setDone(0);
        setTotal(0);
      });
  }, []);

  return (
    <Stack space="space.100">
      <Text>
        {done}/{total} hoàn thành
      </Text>
      <Text>Mở panel Checklist để thêm, toggle hoặc xóa items.</Text>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <ChecklistContextSummary />
  </React.StrictMode>,
);
