import {
  useRef,
  useEffect,
  useLayoutEffect,
  useState,
  useCallback,
  type InputHTMLAttributes,
  type TextareaHTMLAttributes,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useEnvVarSuggest } from '../hooks/useEnvVarSuggest';
import { useEnvVarCaretSuggestStyle } from '../hooks/useEnvVarCaretSuggestStyle';
import { useResolvedEnvNames } from '../hooks/useResolvedEnvNames';
import EnvVarSuggestList from './EnvVarSuggestList';
import { isImeComposing } from '../utils/keyboard';
import { parseEnvSegments } from '../utils/envInterpolation';
import { elementTextOverflows } from '../utils/inputOverflow';

type CommonProps = {
  value: string;
  onValueChange: (value: string) => void;
  onSuggestOpenChange?: (open: boolean) => void;
  suggestListId?: string;
  /** Focus expands into a textarea only when the value is wider than the field. */
  expandOnFocus?: boolean;
};

type InputProps = CommonProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
    as?: 'input';
  };

type TextareaProps = CommonProps &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> & {
    as: 'textarea';
  };

export type EnvVarFieldProps = InputProps | TextareaProps;

function useEnvFieldSuggest(
  value: string,
  onValueChange: (value: string) => void,
  onSuggestOpenChange?: (open: boolean) => void,
) {
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const suggest = useEnvVarSuggest(value, onValueChange, inputRef);

  useEffect(() => {
    onSuggestOpenChange?.(suggest.isOpen);
  }, [suggest.isOpen, onSuggestOpenChange]);

  const { syncEnvSuggest } = suggest;
  useEffect(() => {
    const el = inputRef.current;
    if (!el || document.activeElement !== el) return;
    syncEnvSuggest(value, el.selectionStart ?? value.length);
  }, [value, syncEnvSuggest]);

  return { inputRef, ...suggest };
}

function EnvVarBackdrop({
  value,
  resolvedNames,
  backdropRef,
}: {
  value: string;
  resolvedNames: Set<string>;
  backdropRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const segments = parseEnvSegments(value);
  return (
    <div
      ref={backdropRef}
      className="env-var-backdrop"
      aria-hidden="true"
    >
      {segments.map((seg, i) => {
        if (seg.type === 'text') {
          // Render as text; append a zero-width char at end if the segment
          // ends at a newline to preserve line height in backdrop
          return <span key={i}>{seg.value || '​'}</span>;
        }
        const isDefined = !seg.name || resolvedNames.has(seg.name);
        return (
          <span
            key={i}
            className={`env-chip${isDefined ? '' : ' env-chip--undefined'}`}
          >
            {seg.raw}
          </span>
        );
      })}
      {/* Trailing space to ensure backdrop width matches input scroll */}
      {value.endsWith('\n') ? '​' : ''}
    </div>
  );
}

function useBackdropScrollSync(
  inputRef: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>,
  backdropRef: React.RefObject<HTMLDivElement | null>,
  value: string,
) {
  const syncScroll = useCallback(() => {
    const input = inputRef.current;
    const backdrop = backdropRef.current;
    if (!input || !backdrop) return;
    backdrop.scrollTop = input.scrollTop;
    backdrop.scrollLeft = input.scrollLeft;
  }, [inputRef, backdropRef]);

  useEffect(() => {
    syncScroll();
  }, [value, syncScroll]);

  return syncScroll;
}

function EnvVarSuggestDropdown({
  inputRef,
  isOpen,
  caretIndex,
  envSuggest,
  envSuggestIndex,
  setEnvSuggestIndex,
  applyEnvSuggestion,
  suggestListId,
}: {
  inputRef: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  isOpen: boolean;
  caretIndex: number;
  envSuggest: NonNullable<ReturnType<typeof useEnvVarSuggest>['envSuggest']>;
  envSuggestIndex: number;
  setEnvSuggestIndex: (index: number) => void;
  applyEnvSuggestion: (name: string) => void;
  suggestListId?: string;
}) {
  const floatStyle = useEnvVarCaretSuggestStyle(isOpen, inputRef, caretIndex);

  return createPortal(
    <EnvVarSuggestList
      id={suggestListId}
      suggest={envSuggest}
      activeIndex={envSuggestIndex}
      onActiveIndexChange={setEnvSuggestIndex}
      onPick={applyEnvSuggestion}
      className="env-var-suggest env-var-suggest--float"
      style={floatStyle}
    />,
    document.body,
  );
}

export function EnvVarField(props: EnvVarFieldProps) {
  const resolvedNames = useResolvedEnvNames();
  const expandOnFocus = props.expandOnFocus === true;
  const [expanded, setExpanded] = useState(false);
  // Set while moving focus from the single-line input to the expanded editor,
  // so the input's blur does not immediately collapse it.
  const handoffRef = useRef(false);
  const pendingSelection = useRef<{ start: number; end: number } | null>(null);
  const fieldRef = useRef<HTMLDivElement>(null);

  const {
    value,
    onValueChange,
    onSuggestOpenChange,
    suggestListId,
    className,
  } = props;

  const { inputRef, envSuggest, envSuggestIndex, setEnvSuggestIndex, applyEnvSuggestion, handleEnvKeyDown, onChangeWithSuggest, envInputHandlers, isOpen } =
    useEnvFieldSuggest(value, onValueChange, onSuggestOpenChange);
  const backdropRef = useRef<HTMLDivElement>(null);
  const syncScroll = useBackdropScrollSync(inputRef, backdropRef, value);

  if (props.as === 'textarea') {
    const { as: _, onKeyDown, expandOnFocus: _e, ...rest } = props;
    return (
      <div className="env-var-field">
        <EnvVarBackdrop value={value} resolvedNames={resolvedNames} backdropRef={backdropRef} />
        <textarea
          {...rest}
          ref={inputRef as React.RefObject<HTMLTextAreaElement>}
          className={`env-var-input env-var-input--textarea ${className ?? ''}`.trim()}
          value={value}
          onChange={onChangeWithSuggest}
          onScroll={syncScroll}
          {...envInputHandlers}
          onKeyDown={(e) => {
            if (isImeComposing(e)) return;
            if (handleEnvKeyDown(e)) return;
            onKeyDown?.(e);
          }}
          aria-autocomplete="list"
          aria-expanded={isOpen}
          autoComplete="off"
        />
        {isOpen && envSuggest && (
          <EnvVarSuggestDropdown
            inputRef={inputRef}
            isOpen={isOpen}
            caretIndex={envSuggest.innerEnd}
            envSuggest={envSuggest}
            envSuggestIndex={envSuggestIndex}
            setEnvSuggestIndex={setEnvSuggestIndex}
            applyEnvSuggestion={applyEnvSuggestion}
            suggestListId={suggestListId}
          />
        )}
      </div>
    );
  }

  const { as: _, onKeyDown, onFocus, onBlur, expandOnFocus: _e, type: _type, ...rest } = props;

  const beginExpand = (el: HTMLInputElement) => {
    handoffRef.current = true;
    pendingSelection.current = {
      start: el.selectionStart ?? value.length,
      end: el.selectionEnd ?? value.length,
    };
    setExpanded(true);
  };

  const beginCollapse = (el: HTMLTextAreaElement) => {
    handoffRef.current = true;
    pendingSelection.current = {
      start: el.selectionStart ?? value.length,
      end: el.selectionEnd ?? value.length,
    };
    setExpanded(false);
  };

  const syncExpandedToOverflow = () => {
    if (!expandOnFocus) return;
    const el = inputRef.current;
    if (!el || document.activeElement !== el) return;
    const overflows = elementTextOverflows(el);
    if (!expanded && el instanceof HTMLInputElement && overflows) beginExpand(el);
    else if (expanded && el instanceof HTMLTextAreaElement && !overflows) beginCollapse(el);
  };

  useLayoutEffect(() => {
    if (!expandOnFocus || !pendingSelection.current) return;
    const el = inputRef.current;
    if (!el) return;
    const want = expanded ? 'TEXTAREA' : 'INPUT';
    if (el.tagName !== want) return;
    const { start, end } = pendingSelection.current;
    pendingSelection.current = null;
    el.focus();
    try {
      el.setSelectionRange(start, end);
    } catch {
      /* ignore */
    }
    handoffRef.current = false;
  }, [expanded, expandOnFocus, inputRef]);

  const handleInputFocus = (e: FocusEvent<HTMLInputElement>) => {
    onFocus?.(e);
    if (!expandOnFocus || expanded) return;
    const el = e.currentTarget;
    // Wait until the click has placed the caret, then expand only if needed.
    requestAnimationFrame(() => {
      if (document.activeElement !== el) return;
      if (!elementTextOverflows(el)) return;
      beginExpand(el);
    });
  };

  useEffect(() => {
    syncExpandedToOverflow();
  }, [value, expandOnFocus, expanded, inputRef]);

  useEffect(() => {
    if (!expandOnFocus) return;
    const root = fieldRef.current;
    if (!root) return;
    const ro = new ResizeObserver(() => syncExpandedToOverflow());
    ro.observe(root);
    return () => ro.disconnect();
  }, [expandOnFocus, expanded, value]);

  const handleInputBlur = (e: FocusEvent<HTMLInputElement>) => {
    if (handoffRef.current) return;
    envInputHandlers.onBlur();
    onBlur?.(e);
  };

  const handleTextareaBlur = (e: FocusEvent<HTMLTextAreaElement>) => {
    if (handoffRef.current) return;
    envInputHandlers.onBlur();
    setExpanded(false);
    onBlur?.(e as unknown as FocusEvent<HTMLInputElement>);
  };

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (isImeComposing(e)) return;
    if (handleEnvKeyDown(e)) return;
    if (expandOnFocus && expanded && e.key === 'Enter' && !e.shiftKey) {
      onKeyDown?.(e as ReactKeyboardEvent<HTMLInputElement>);
      if (!e.defaultPrevented) e.preventDefault();
      return;
    }
    onKeyDown?.(e as ReactKeyboardEvent<HTMLInputElement>);
  };

  const wrapClass = [
    'env-var-field',
    expandOnFocus ? 'env-var-field--expandable' : '',
    expanded ? 'env-var-field--expanded' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const inputClass = ['env-var-input', className ?? ''].filter(Boolean).join(' ');
  const textareaClass = [
    'env-var-input',
    'env-var-input--textarea',
    'env-var-input--expanded',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={wrapClass} ref={fieldRef}>
      {!expanded && (
        <EnvVarBackdrop value={value} resolvedNames={resolvedNames} backdropRef={backdropRef} />
      )}
      {expandOnFocus && expanded ? (
        <textarea
          name={rest.name}
          id={rest.id}
          placeholder={rest.placeholder}
          disabled={rest.disabled}
          readOnly={rest.readOnly}
          required={rest.required}
          autoFocus={rest.autoFocus}
          tabIndex={rest.tabIndex}
          title={rest.title}
          spellCheck={rest.spellCheck}
          className={textareaClass}
          ref={inputRef as React.RefObject<HTMLTextAreaElement>}
          value={value}
          onChange={onChangeWithSuggest}
          onScroll={syncScroll}
          onSelect={envInputHandlers.onSelect}
          onClick={envInputHandlers.onClick}
          onBlur={handleTextareaBlur}
          onKeyDown={handleKeyDown}
          onPaste={rest.onPaste as TextareaHTMLAttributes<HTMLTextAreaElement>['onPaste']}
          rows={4}
          aria-autocomplete="list"
          aria-expanded={isOpen}
          autoComplete="off"
        />
      ) : (
        <input
          {...rest}
          ref={inputRef as React.RefObject<HTMLInputElement>}
          className={inputClass}
          value={value}
          onChange={onChangeWithSuggest}
          onScroll={syncScroll}
          onSelect={envInputHandlers.onSelect}
          onClick={envInputHandlers.onClick}
          onFocus={expandOnFocus ? handleInputFocus : onFocus}
          onBlur={expandOnFocus ? handleInputBlur : (e) => {
            envInputHandlers.onBlur();
            onBlur?.(e);
          }}
          onKeyDown={handleKeyDown}
          aria-autocomplete="list"
          aria-expanded={isOpen}
          autoComplete="off"
        />
      )}
      {isOpen && envSuggest && (
        <EnvVarSuggestDropdown
          inputRef={inputRef}
          isOpen={isOpen}
          caretIndex={envSuggest.innerEnd}
          envSuggest={envSuggest}
          envSuggestIndex={envSuggestIndex}
          setEnvSuggestIndex={setEnvSuggestIndex}
          applyEnvSuggestion={applyEnvSuggestion}
          suggestListId={suggestListId}
        />
      )}
    </div>
  );
}
