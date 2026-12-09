import { useEffect, useRef, useState } from 'react';
import { Download, Trash2, Upload, X } from 'lucide-react';
import {
  AppSettings,
  PersistedState,
  ThemePreference,
  UnitPreference,
} from '../types';
import { exportSessionsToCSV } from '../utils/storage';

interface SettingsDialogProps {
  open: boolean;
  state: PersistedState;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onImportState: (imported: PersistedState) => void;
  onClearHistory: () => void;
}

export function SettingsDialog({
  open,
  state,
  onClose,
  onUpdateSettings,
  onImportState,
  onClearHistory,
}: SettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `healthy-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('JSON backup downloaded.');
  };

  const handleExportCSV = () => {
    const csv = exportSessionsToCSV(state.sessions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `healthy-workouts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('CSV log exported.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PersistedState;
      if (!parsed || !Array.isArray(parsed.plan) || !parsed.sessions) {
        setStatusMsg('Invalid backup file format.');
        return;
      }
      onImportState(parsed);
      setStatusMsg('Backup imported successfully.');
    } catch {
      setStatusMsg('Could not read JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="settings-dialog"
      aria-labelledby="settings-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="settings-dialog__inner">
        <div className="settings-dialog__header">
          <h2 id="settings-title">Settings &amp; Backup</h2>
          <button
            type="button"
            className="btn-icon-sm"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="settings-body">
          <fieldset className="settings-fieldset">
            <legend>Weight Unit</legend>
            <div className="radio-row">
              {(['kg', 'lb'] as UnitPreference[]).map((u) => (
                <label key={u} className="radio-pill">
                  <input
                    type="radio"
                    name="unit-pref"
                    value={u}
                    checked={state.settings.unit === u}
                    onChange={() => onUpdateSettings({ unit: u })}
                  />
                  <span>{u.toUpperCase()}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="settings-fieldset">
            <legend>Appearance</legend>
            <div className="radio-row">
              {(['system', 'light', 'dark'] as ThemePreference[]).map((t) => (
                <label key={t} className="radio-pill">
                  <input
                    type="radio"
                    name="theme-pref"
                    value={t}
                    checked={state.settings.theme === t}
                    onChange={() => onUpdateSettings({ theme: t })}
                  />
                  <span>{t[0].toUpperCase() + t.slice(1)}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="settings-fieldset">
            <legend>Auto Rest Timer (when logging a set)</legend>
            <div className="radio-row">
              {[0, 60, 90, 120].map((sec) => (
                <label key={sec} className="radio-pill">
                  <input
                    type="radio"
                    name="rest-pref"
                    value={sec}
                    checked={state.settings.restSeconds === sec}
                    onChange={() => onUpdateSettings({ restSeconds: sec })}
                  />
                  <span>{sec === 0 ? 'Off' : `${sec}s`}</span>
                </label>
              ))}
            </div>
            <label className="checkbox-inline settings-sound">
              <input
                type="checkbox"
                checked={state.settings.soundEnabled}
                onChange={(e) =>
                  onUpdateSettings({ soundEnabled: e.target.checked })
                }
              />
              <span>Play chime when timer finishes</span>
            </label>
          </fieldset>

          <fieldset className="settings-fieldset">
            <legend>Data &amp; Backup (Stored Locally in Browser)</legend>
            <div className="backup-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleExportCSV}
              >
                <Download size={16} aria-hidden="true" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleExportJSON}
              >
                <Download size={16} aria-hidden="true" />
                <span>Backup JSON</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={16} aria-hidden="true" />
                <span>Restore JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="visually-hidden"
                onChange={handleImportFile}
              />
            </div>

            <div className="danger-zone">
              {confirmClear ? (
                <div className="confirm-row">
                  <button
                    type="button"
                    className="btn-chip btn-danger-chip"
                    onClick={() => {
                      onClearHistory();
                      setConfirmClear(false);
                      setStatusMsg('All workout logs cleared.');
                    }}
                  >
                    Yes, Clear All Logs
                  </button>
                  <button
                    type="button"
                    className="btn-chip"
                    onClick={() => setConfirmClear(false)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn-ghost-danger"
                  onClick={() => setConfirmClear(true)}
                >
                  <Trash2 size={15} aria-hidden="true" />
                  <span>Clear All Logged History</span>
                </button>
              )}
            </div>
          </fieldset>

          {statusMsg && (
            <p className="settings-status" role="status">
              {statusMsg}
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}
