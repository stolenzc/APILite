import { ViewPlugin, type ViewUpdate, Decoration, type DecorationSet, type EditorView } from '@codemirror/view';
import { StateField, StateEffect, type Extension, type EditorState, RangeSetBuilder } from '@codemirror/state';
import { BUILTIN_ENV_VAR_NAMES } from '../builtinEnvVars';

const ENV_VAR_RE = /\{\{\s*([^}]*?)\s*\}\}/g;

const definedMark = Decoration.mark({ class: 'cm-env-chip' });
const undefinedMark = Decoration.mark({ class: 'cm-env-chip cm-env-chip--undefined' });
const builtinMark = Decoration.mark({ class: 'cm-env-chip cm-env-chip--builtin' });

/** Effect to update the resolved env var names. */
export const setResolvedNamesEffect = StateEffect.define<ReadonlySet<string>>();

/** StateField holding the currently resolved env var names. */
export const resolvedNamesField = StateField.define<ReadonlySet<string>>({
  create: () => new Set<string>(),
  update(value, tr) {
    for (const e of tr.effects) {
      if (e.is(setResolvedNamesEffect)) return e.value;
    }
    return value;
  },
});

function buildEnvDecorations(state: EditorState): DecorationSet {
  const resolvedNames = state.field(resolvedNamesField, false) ?? new Set<string>();
  const builder = new RangeSetBuilder<Decoration>();
  const text = state.doc.toString();
  // Use a fresh regex instance to avoid lastIndex state bugs.
  const re = new RegExp(ENV_VAR_RE.source, 'g');
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const name = match[1]?.trim() ?? '';
    const from = match.index;
    const to = from + match[0].length;
    let mark: Decoration;
    if (!name) {
      mark = undefinedMark;
    } else if (BUILTIN_ENV_VAR_NAMES.includes(name as typeof BUILTIN_ENV_VAR_NAMES[number])) {
      mark = builtinMark;
    } else if (resolvedNames.has(name)) {
      mark = definedMark;
    } else {
      mark = undefinedMark;
    }
    builder.add(from, to, mark);
  }
  return builder.finish();
}

class EnvDecorationPlugin {
  decorations: DecorationSet;
  constructor(view: EditorView) {
    this.decorations = buildEnvDecorations(view.state);
  }
  update(update: ViewUpdate) {
    // Rebuild on any doc change, viewport change, or resolved-names effect.
    if (update.docChanged || update.viewportChanged ||
        update.transactions.some(tr => tr.effects.some(e => e.is(setResolvedNamesEffect)))) {
      this.decorations = buildEnvDecorations(update.state);
    }
  }
}

const envViewPlugin = ViewPlugin.fromClass(EnvDecorationPlugin, {
  decorations: (v) => v.decorations,
});

/** Extensions to add when env var chip decoration is desired. */
export function envDecorationExtensions(): Extension[] {
  return [resolvedNamesField, envViewPlugin];
}

/** Dispatch an effect to update resolved names on an existing editor view. */
export function updateResolvedNames(view: EditorView, names: ReadonlySet<string>) {
  view.dispatch({ effects: setResolvedNamesEffect.of(names) });
}
