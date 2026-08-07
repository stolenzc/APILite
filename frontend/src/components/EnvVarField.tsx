import { useRef, useEffect, useCallback, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { useEnvVarSuggest } from '../hooks/useEnvVarSuggest';
import { useEnvVarCaretSuggestStyle } from '../hooks/useEnvVarCaretSuggestStyle';
import { useResolvedEnvNames } from '../hooks/useResolvedEnvNames';
import EnvVarSuggestList from './EnvVarSuggestList';
import { isImeComposing } from '../utils/keyboard';
import { parseEnvSegments } from '../utils/envInterpolation';

type CommonProps = {
  value: string;
  onValueChange: (value: string) => void;
  onSuggestOpenChange?: (open: boolean) => void;
  suggestListId?: string;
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
}: {
  value: string;
  resolvedNames: Set<string>;
}) {
  const segments = parseEnvSegments(value);
  return (
    <div className="env-var-backdrop" aria-hidden="true">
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

  if (props.as === 'textarea') {
    const {
      as: _,
      value,
      onValueChange,
      onSuggestOpenChange,
      suggestListId,
      onKeyDown,
      className,
      ...rest
    } = props;
    const { inputRef, envSuggest, envSuggestIndex, setEnvSuggestIndex, applyEnvSuggestion, handleEnvKeyDown, onChangeWithSuggest, envInputHandlers, isOpen } =
      useEnvFieldSuggest(value, onValueChange, onSuggestOpenChange);
    const backdropRef = useRef<HTMLDivElement>(null);
    const syncScroll = useBackdropScrollSync(inputRef, backdropRef, value);

    return (
      <div className="env-var-field">
        <EnvVarBackdrop value={value} resolvedNames={resolvedNames} />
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

  const {
    as: _,
    value,
    onValueChange,
    onSuggestOpenChange,
    suggestListId,
    onKeyDown,
    className,
    ...rest
  } = props;
  const { inputRef, envSuggest, envSuggestIndex, setEnvSuggestIndex, applyEnvSuggestion, handleEnvKeyDown, onChangeWithSuggest, envInputHandlers, isOpen } =
    useEnvFieldSuggest(value, onValueChange, onSuggestOpenChange);
  const backdropRef = useRef<HTMLDivElement>(null);
  const syncScroll = useBackdropScrollSync(inputRef, backdropRef, value);

  return (
    <div className="env-var-field">
      <EnvVarBackdrop value={value} resolvedNames={resolvedNames} />
      <input
        {...rest}
        ref={inputRef as React.RefObject<HTMLInputElement>}
        className={`env-var-input ${className ?? ''}`.trim()}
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
