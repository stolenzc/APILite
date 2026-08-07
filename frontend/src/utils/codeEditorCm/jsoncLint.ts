import { linter, setDiagnostics, type Diagnostic } from '@codemirror/lint';
import type { Extension, EditorState } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { getMergedInterpolationVars } from '../interpolationVars';
import { parseJsonc } from '../jsonUtils';

/** Run the JSONC lint check and return diagnostics. Always uses fresh env vars. */
function runJsoncLint(state: EditorState): readonly Diagnostic[] {
  const text = state.doc.toString();
  if (!text.trim()) return [];
  let envVars: Record<string, string> = {};
  try {
    envVars = getMergedInterpolationVars();
  } catch {
    // Env store not ready; skip lint
    return [];
  }
  const { valid } = parseJsonc(text, {
    ignoreEnvPlaceholders: true,
    allowTrailingComma: false,
    envVars,
  });
  if (valid) return [];
  return [
    {
      from: 0,
      to: text.length,
      severity: 'error' as const,
      message: 'Invalid JSON',
    },
  ];
}

export function createJsoncCodeEditorLinter(): Extension {
  return linter((view) => runJsoncLint(view.state));
}

/** Default JSONC linter; reads current env/script vars on each lint pass. */
export const jsoncCodeEditorLinter = createJsoncCodeEditorLinter();

/**
 * Force the JSONC linter to re-run with the latest env vars.
 * Called when env vars change so lint results stay in sync.
 */
export function updateLintEnvVars(view: EditorView) {
  // Compute diagnostics with the latest env vars and set them directly.
  // This is more reliable than forceLinting which may be debounced.
  const diagnostics = runJsoncLint(view.state);
  view.dispatch(setDiagnostics(view.state, diagnostics));
}
