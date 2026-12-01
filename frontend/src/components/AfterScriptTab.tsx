import { useStore } from '../store/useStore';
import { useAfterScriptStore } from '../store/useAfterScriptStore';
import { t } from '../i18n';

export default function AfterScriptTab() {
  const afterScripts = useAfterScriptStore((s) => s.scripts);
  const setAfterManagerOpen = useAfterScriptStore((s) => s.setManagerOpen);
  const afterScriptId = useStore(
    (s) => s.tabs.find((t) => t.id === s.activeTabId)?.request.afterScriptId ?? null,
  );
  const setAfterScriptId = useStore((s) => s.setAfterScriptId);

  const selectedAfter = afterScripts.find((sc) => sc.id === afterScriptId) ?? null;

  return (
    <div className="script-tab">
      <div className="script-tab-section">
        <p className="script-tab-hint">{t('afterScripts.hint')}</p>
        <div className="script-tab-row">
          <label className="script-tab-label" htmlFor="request-after-script-select">
            {t('afterScripts.select')}
          </label>
          <select
            id="request-after-script-select"
            className="script-tab-select"
            value={afterScriptId ?? ''}
            onChange={(e) => setAfterScriptId(e.target.value || null)}
          >
            <option value="">{t('afterScripts.none')}</option>
            {afterScripts.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-secondary script-tab-manage"
            onClick={() => setAfterManagerOpen(true)}
          >
            {t('afterScripts.manage')}
          </button>
        </div>
        {selectedAfter?.description ? (
          <p className="script-tab-desc">{selectedAfter.description}</p>
        ) : null}
      </div>
    </div>
  );
}
