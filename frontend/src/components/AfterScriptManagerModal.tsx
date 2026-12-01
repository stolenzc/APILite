import { useCallback, useEffect, useState } from 'react';
import { useAfterScriptStore } from '../store/useAfterScriptStore';
import { useModalOverlayDismiss } from '../utils/modalOverlayDismiss';
import { showToast } from '../utils/toast';
import { t } from '../i18n';
import { isTauri } from '../tauri/setupMenu';

export default function AfterScriptManagerModal() {
  const open = useAfterScriptStore((s) => s.managerOpen);
  const setManagerOpen = useAfterScriptStore((s) => s.setManagerOpen);
  const scripts = useAfterScriptStore((s) => s.scripts);
  const venvReady = useAfterScriptStore((s) => s.venvReady);
  const scriptsDirPath = useAfterScriptStore((s) => s.scriptsDirPath);
  const createScript = useAfterScriptStore((s) => s.createScript);
  const updateScript = useAfterScriptStore((s) => s.updateScript);
  const deleteScript = useAfterScriptStore((s) => s.deleteScript);
  const readSource = useAfterScriptStore((s) => s.readSource);
  const refreshVenv = useAfterScriptStore((s) => s.refreshVenv);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [fileName, setFileName] = useState('');
  const [description, setDescription] = useState('');
  const [source, setSource] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const selected = scripts.find((s) => s.id === selectedId) ?? null;

  const loadEditor = useCallback(
    async (id: string) => {
      const entry = scripts.find((s) => s.id === id);
      if (!entry) return;
      setSelectedId(id);
      setName(entry.name);
      setFileName(entry.file);
      setDescription(entry.description);
      setDirty(false);
      try {
        const code = await readSource(id);
        setSource(code);
      } catch {
        setSource('');
      }
    },
    [scripts, readSource],
  );

  useEffect(() => {
    if (!open) return;
    void refreshVenv();
    if (scripts.length > 0 && !selectedId) {
      void loadEditor(scripts[0].id);
    }
  }, [open, scripts, selectedId, loadEditor, refreshVenv]);

  const overlayDismiss = useModalOverlayDismiss(() => setManagerOpen(false));

  if (!open) return null;

  const handleCreate = async () => {
    const entry = await createScript(t('afterScripts.newName'), '');
    await loadEditor(entry.id);
  };

  const handleSave = async () => {
    if (!selectedId) return;
    setSaving(true);
    try {
      const entry = await updateScript(selectedId, {
        name,
        description,
        file: fileName,
        source,
      });
      setName(entry.name);
      setFileName(entry.file);
      setDescription(entry.description);
      setDirty(false);
    } catch (err) {
      const message =
        typeof err === 'string'
          ? err
          : err instanceof Error
            ? err.message
            : String(err ?? '');
      showToast(message || t('afterScripts.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedId) return;
    if (!window.confirm(t('afterScripts.deleteConfirm'))) return;
    await deleteScript(selectedId);
    const remaining = useAfterScriptStore.getState().scripts;
    if (remaining[0]) await loadEditor(remaining[0].id);
    else {
      setSelectedId(null);
      setName('');
      setFileName('');
      setDescription('');
      setSource('');
    }
  };

  return (
    <div className="modal-overlay script-modal-overlay" {...overlayDismiss}>
      <div className="modal modal--scripts" onClick={(e) => e.stopPropagation()}>
        <h3 className="script-modal-title">
          <span>{t('afterScripts.modalTitle')}</span>
          <button type="button" className="close-btn" onClick={() => setManagerOpen(false)} aria-label="Close">
            ×
          </button>
        </h3>
        <p className="script-modal-hint">{t('afterScripts.modalHint')}</p>
        {!isTauri() && <p className="script-modal-warn">{t('scripts.desktopOnly')}</p>}
        <p className={`script-venv-status${venvReady ? ' script-venv-status--ok' : ''}`}>
          {venvReady ? t('scripts.venvReady') : t('scripts.venvMissing')}
          {scriptsDirPath ? (
            <>
              <br />
              <code className="script-dir-path">{scriptsDirPath}</code>
            </>
          ) : null}
        </p>

        <div className="script-manager-layout">
          <div className="script-list-panel">
            <button type="button" className="btn btn-secondary script-list-add" onClick={() => void handleCreate()}>
              {t('afterScripts.add')}
            </button>
            <ul className="script-list">
              {scripts.map((sc) => (
                <li key={sc.id}>
                  <button
                    type="button"
                    className={`script-list-item${sc.id === selectedId ? ' active' : ''}`}
                    onClick={() => void loadEditor(sc.id)}
                  >
                    <span className="script-list-name">{sc.name}</span>
                    <span className="script-list-file">{sc.file}</span>
                    {sc.description ? (
                      <span className="script-list-desc">{sc.description}</span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="script-editor-panel">
            {selected ? (
              <>
                <label className="script-field-label">
                  {t('scripts.name')}
                  <input
                    className="script-field-input"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setDirty(true);
                    }}
                  />
                </label>
                <label className="script-field-label">
                  {t('scripts.file')}
                  <input
                    className="script-field-input script-field-input--mono"
                    value={fileName}
                    spellCheck={false}
                    onChange={(e) => {
                      setFileName(e.target.value);
                      setDirty(true);
                    }}
                    placeholder={t('scripts.filePlaceholder')}
                  />
                  <span className="script-field-hint">{t('afterScripts.fileHint')}</span>
                </label>
                <label className="script-field-label">
                  {t('scripts.description')}
                  <input
                    className="script-field-input"
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      setDirty(true);
                    }}
                    placeholder={t('scripts.descriptionPlaceholder')}
                  />
                </label>
                <label className="script-field-label">
                  {t('scripts.source')}
                  <textarea
                    className="script-source-editor"
                    value={source}
                    spellCheck={false}
                    onChange={(e) => {
                      setSource(e.target.value);
                      setDirty(true);
                    }}
                  />
                </label>
                <div className="script-editor-actions">
                  <button
                    type="button"
                    className="btn btn-send"
                    disabled={!dirty || saving}
                    onClick={() => void handleSave()}
                  >
                    {saving ? t('scripts.saving') : t('scripts.save')}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => void handleDelete()}>
                    {t('scripts.delete')}
                  </button>
                </div>
              </>
            ) : (
              <p className="script-editor-empty">{t('scripts.empty')}</p>
            )}
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-send" onClick={() => setManagerOpen(false)}>
            {t('scripts.done')}
          </button>
        </div>
      </div>
    </div>
  );
}
