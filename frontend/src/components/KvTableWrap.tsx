import type { CSSProperties, ReactNode } from 'react';
import { useRef } from 'react';
import { useKvKeyColumnWidth } from '../hooks/useKvKeyColumnWidth';
import { useKvNoteColumnWidth } from '../hooks/useKvNoteColumnWidth';

const CHECKBOX_COL_PX = 44;
const REMOVE_COL_PX = 30;
export const KV_FORM_FIELD_TYPE_COL_PX = 100;

type KvTableWrapProps = {
  children: ReactNode;
  withNoteCol?: boolean;
};

export function KvTableColGroup({
  withMiddleCol,
  withNoteCol,
}: {
  withMiddleCol?: boolean;
  withNoteCol?: boolean;
}) {
  return (
    <colgroup>
      <col style={{ width: CHECKBOX_COL_PX }} />
      <col className="kv-col-key" />
      {withMiddleCol && <col style={{ width: KV_FORM_FIELD_TYPE_COL_PX }} />}
      <col className="kv-col-value" />
      {withNoteCol && <col className="kv-col-note" />}
      <col style={{ width: REMOVE_COL_PX }} />
    </colgroup>
  );
}

export default function KvTableWrap({ children, withNoteCol }: KvTableWrapProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const { widthCh: keyWidthCh, startResize: startKeyResize } = useKvKeyColumnWidth(wrapRef);
  const { widthCh: noteWidthCh, startResize: startNoteResize } = useKvNoteColumnWidth(wrapRef);

  const keyResizerLeft = `calc(${CHECKBOX_COL_PX}px + ${keyWidthCh}ch)`;
  const noteResizerRight = `calc(${REMOVE_COL_PX}px + ${noteWidthCh}ch)`;

  const style = {
    '--kv-key-col-width': `${keyWidthCh}ch`,
    ...(withNoteCol ? { '--kv-note-col-width': `${noteWidthCh}ch` } : {}),
  } as CSSProperties;

  return (
    <div ref={wrapRef} className="kv-table-wrap" style={style}>
      <div
        className="kv-table-col-resizer"
        style={{ left: keyResizerLeft }}
        onMouseDown={startKeyResize}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize key column"
        title="Drag to resize key column"
      />
      {withNoteCol ? (
        <div
          className="kv-table-col-resizer kv-table-col-resizer--note"
          style={{ right: noteResizerRight }}
          onMouseDown={(e) => startNoteResize(e, { invert: true })}
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize note column"
          title="Drag to resize note column"
        />
      ) : null}
      {children}
    </div>
  );
}
