let probe: HTMLSpanElement | null = null;

function measureProbe(): HTMLSpanElement | null {
  if (typeof document === 'undefined') return null;
  if (!probe) {
    probe = document.createElement('span');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.position = 'fixed';
    probe.style.left = '-9999px';
    probe.style.top = '0';
    probe.style.visibility = 'hidden';
    probe.style.whiteSpace = 'pre';
    probe.style.pointerEvents = 'none';
    document.body.appendChild(probe);
  }
  return probe;
}

/** True when `value` is wider than the element's text box, or contains a newline. */
export function elementTextOverflows(el: HTMLInputElement | HTMLTextAreaElement): boolean {
  const value = el.value;
  if (!value) return false;
  if (value.includes('\n')) return true;

  const style = getComputedStyle(el);
  const pad =
    (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
  const contentWidth = el.clientWidth - pad;
  if (contentWidth <= 0) return false;

  const mirror = measureProbe();
  if (!mirror) return el.scrollWidth > el.clientWidth + 1;

  mirror.style.font = style.font;
  mirror.style.letterSpacing = style.letterSpacing;
  mirror.style.wordSpacing = style.wordSpacing;
  mirror.textContent = value;
  return mirror.scrollWidth > contentWidth + 1;
}
