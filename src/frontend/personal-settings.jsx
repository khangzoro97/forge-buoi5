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
  Textfield,
} from '@forge/react';

const LANGUAGE_OPTIONS = [
  { label: 'Tiếng Việt', value: 'vi' },
  { label: 'English', value: 'en' },
  { label: '日本語', value: 'ja' },
];

const formatSavedAt = (isoString) => {
  if (!isoString) return null;
  return new Date(isoString).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const PersonalSettingsPanel = () => {
  const [language, setLanguage] = useState('vi');
  const [showAvatar, setShowAvatar] = useState(true);
  const [itemsPerPage, setItemsPerPage] = useState('25');
  const [savedAt, setSavedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState(null);

  const applySettings = useCallback((data) => {
    setLanguage(data.settings.language);
    setShowAvatar(data.settings.showAvatar);
    setItemsPerPage(String(data.settings.itemsPerPage));
    setSavedAt(data.savedAt);
  }, []);

  useEffect(() => {
    invoke('getSettings')
      .then(applySettings)
      .catch((error) => {
        setMessage({
          appearance: 'error',
          title: 'Không tải được cài đặt',
          description: error?.message || 'Vui lòng thử lại.',
        });
      })
      .finally(() => setLoading(false));
  }, [applySettings]);

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    const parsedItems = parseInt(itemsPerPage, 10);
    if (Number.isNaN(parsedItems) || parsedItems < 1 || parsedItems > 100) {
      setMessage({
        appearance: 'warning',
        title: 'Giá trị không hợp lệ',
        description: 'Số items/trang phải từ 1 đến 100.',
      });
      setSaving(false);
      return;
    }

    try {
      const result = await invoke('saveSettings', {
        language,
        showAvatar,
        itemsPerPage: parsedItems,
      });
      applySettings(result);
      setMessage({
        appearance: 'success',
        title: 'Đã lưu',
        description: 'Cài đặt cá nhân đã được lưu thành công.',
      });
    } catch (error) {
      setMessage({
        appearance: 'error',
        title: 'Lưu thất bại',
        description: error?.message || 'Không thể lưu cài đặt.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    setMessage(null);

    try {
      const result = await invoke('deleteSettings');
      applySettings(result);
      setMessage({
        appearance: 'information',
        title: 'Đã reset',
        description: 'Cài đặt đã được khôi phục về mặc định.',
      });
    } catch (error) {
      setMessage({
        appearance: 'error',
        title: 'Reset thất bại',
        description: error?.message || 'Không thể xóa cài đặt.',
      });
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return <Text>Đang tải cài đặt...</Text>;
  }

  const savedLabel = formatSavedAt(savedAt);

  return (
    <Stack space="space.200">
      <Text>Lưu preferences cá nhân — key KVS: user-settings:{'{accountId}'}</Text>

      <Stack space="space.100">
        <Label labelFor="language">Ngôn ngữ ưa thích</Label>
        <Select
          inputId="language"
          options={LANGUAGE_OPTIONS}
          value={LANGUAGE_OPTIONS.find((opt) => opt.value === language)}
          onChange={(option) => setLanguage(option.value)}
        />
      </Stack>

      <Checkbox
        label="Hiển thị avatar"
        isChecked={showAvatar}
        onChange={(event) => setShowAvatar(event.target.checked)}
      />

      <Stack space="space.100">
        <Label labelFor="items-per-page">Số items/trang</Label>
        <Textfield
          id="items-per-page"
          name="itemsPerPage"
          type="number"
          value={itemsPerPage}
          onChange={(event) => setItemsPerPage(event.target.value)}
        />
      </Stack>

      {savedLabel && (
        <Text>Đã lưu lúc {savedLabel}</Text>
      )}

      <Stack space="space.100">
        <Button appearance="primary" onClick={handleSave} isDisabled={saving || resetting}>
          {saving ? 'Đang lưu...' : 'Lưu'}
        </Button>
        <Button appearance="subtle" onClick={handleReset} isDisabled={saving || resetting}>
          {resetting ? 'Đang reset...' : 'Reset về mặc định'}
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
    <PersonalSettingsPanel />
  </React.StrictMode>,
);
