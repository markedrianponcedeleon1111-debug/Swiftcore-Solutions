import { useEffect, useState } from 'react';
import Switch from '@/components/Switch';
import { Spinner } from '@/components/Loading';
import { apiRequest } from '@/lib/api';
import { useToast } from '@/lib/toastContext';

const SETTING_META = {
  registration_enabled: {
    title: 'Allow new registrations',
    description: 'When off, the sign-up form is disabled and new accounts cannot be created.',
  },
  maintenance_mode: {
    title: 'Maintenance mode',
    description: 'When on, only admins can log in. Everyone else sees a maintenance message.',
  },
};

export default function AdminSettings() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(null);

  function load() {
    apiRequest('/admin/settings')
      .then((data) => setSettings(data.settings))
      .catch((err) => showToast(err.message, 'error'));
  }

  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleToggle(key, value) {
    setSaving(key);
    try {
      const data = await apiRequest('/admin/settings', { method: 'PATCH', body: { [key]: value } });
      setSettings(data.settings);
      showToast('Setting updated.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(null);
    }
  }

  if (!settings) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm divide-y divide-gray-50">
      {settings
        .filter((s) => SETTING_META[s.key])
        .map((s) => (
          <div key={s.key} className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <p className="text-sm font-medium text-gray-800">{SETTING_META[s.key].title}</p>
              <p className="text-xs text-gray-500 mt-0.5">{SETTING_META[s.key].description}</p>
            </div>
            <Switch
              checked={s.value === true}
              disabled={saving === s.key}
              onChange={(value) => handleToggle(s.key, value)}
            />
          </div>
        ))}
    </div>
  );
}
