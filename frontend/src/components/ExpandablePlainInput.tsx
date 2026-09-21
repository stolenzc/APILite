import { useLayoutEffect, useEffect, useRef, useState, type CSSProperties } from 'react';
import { elementTextOverflows } from '../utils/inputOverflow';

type Props = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  style?: CSSProperties;
  mono?: boolean;
  onMouseDown?: (e: React.MouseEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
};

/**
 * Single-line input that becomes a textarea only while the text is wider
 * than the field. It switches back as soon as the text fits again.
 */
export default function ExpandablePlainInput({
  value,
  onChange,
  placeholder,
  className,
  style,
  mono,
  onMouseDown,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const handoffRef = useRef(false);
  const pendingSelection = useRef<{ start: number; end: number } | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);

  const mergedStyle: CSSProperties = {
    ...style,
    ...(mono ? { fontFamily: 'var(--font-mono)' } : null),
  };

  const rememberSelection = (el: HTMLInputElement | HTMLTextAreaElement) => {
    handoffRef.current = true;
    pendingSelection.current = {
      start: el.selectionStart ?? value.length,
      end: el.selectionEnd ?? value.length,
    };
  };

  const beginExpand = (el: HTMLInputElement) => {
    rememberSelection(el);
    setExpanded(true);
  };

  const beginCollapse = (el: HTMLTextAreaElement) => {
    rememberSelection(el);
    setExpanded(false);
  };

  const syncExpandedToOverflow = () => {
    const el = expanded ? areaRef.current : inputRef.current;
    if (!el || document.activeElement !== el) return;
    const overflows = elementTextOverflows(el);
    if (!expanded && el instanceof HTMLInputElement && overflows) beginExpand(el);
    else if (expanded && el instanceof HTMLTextAreaElement && !overflows) beginCollapse(el);
  };

  useLayoutEffect(() => {
    if (!pendingSelection.current) return;
    const el = expanded ? areaRef.current : inputRef.current;
    if (!el) return;
    const { start, end } = pendingSelection.current;
    pendingSelection.current = null;
    el.focus();
    try {
      el.setSelectionRange(start, end);
    } catch {
      /* ignore */
    }
    handoffRef.current = false;
  }, [expanded]);

  useEffect(() => {
    syncExpandedToOverflow();
  }, [value, expanded]);

  useEffect(() => {
    const root = fieldRef.current;
    if (!root) return;
    const ro = new ResizeObserver(() => syncExpandedToOverflow());
    ro.observe(root);
    return () => ro.disconnect();
  }, [expanded, value]);

  const wrapClass = [
    'expandable-plain-input',
    expanded ? 'expandable-plain-input--expanded' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  if (expanded) {
    return (
      <div className={wrapClass} ref={fieldRef}>
        <textarea
          ref={areaRef}
          className="expandable-plain-input__field"
          value={value}
          placeholder={placeholder}
          style={mergedStyle}
          rows={4}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => {
            if (handoffRef.current) return;
            setExpanded(false);
          }}
          onMouseDown={onMouseDown}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) e.preventDefault();
          }}
        />
      </div>
    );
  }

  return (
    <div className={wrapClass} ref={fieldRef}>
      <input
        ref={inputRef}
        type="text"
        className="expandable-plain-input__field"
        value={value}
        placeholder={placeholder}
        style={mergedStyle}
        onChange={(e) => onChange(e.target.value)}
        onMouseDown={onMouseDown}
        onFocus={(e) => {
          const el = e.currentTarget;
          requestAnimationFrame(() => {
            if (document.activeElement !== el) return;
            if (!elementTextOverflows(el)) return;
            beginExpand(el);
          });
        }}
        onBlur={() => {
          if (handoffRef.current) return;
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault();
        }}
      />
    </div>
  );
}
