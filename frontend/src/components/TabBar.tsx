import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store/useStore';
import { useSettingsStore } from '../store/useSettings';
import { methodColors } from '../constants';
import RequestEnvToolbar from './RequestEnvToolbar';

const TAB_SCROLL_PAD = 4;

function scrollTabIntoView(tabEl: HTMLElement, container: HTMLElement) {
  const tabRect = tabEl.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  const leftInView = tabRect.left - containerRect.left;
  const rightInView = tabRect.right - containerRect.left;
  const viewWidth = containerRect.width;
  const maxVisible = viewWidth - TAB_SCROLL_PAD * 2;

  if (leftInView >= TAB_SCROLL_PAD && rightInView <= viewWidth - TAB_SCROLL_PAD) {
    return;
  }

  if (leftInView < TAB_SCROLL_PAD) {
    container.scrollLeft += leftInView - TAB_SCROLL_PAD;
    return;
  }

  // Tab wider than the scrollport (common when the folder sidebar is open):
  // align the leading edge so method + URL stay visible.
  if (tabRect.width > maxVisible) {
    container.scrollLeft += leftInView - TAB_SCROLL_PAD;
    return;
  }

  container.scrollLeft += rightInView - viewWidth + TAB_SCROLL_PAD;
}

export default function TabBar() {
  const { tabs, activeTabId, switchTab, closeTab, createTab } = useStore(
    useShallow((s) => ({
      tabs: s.tabs,
      activeTabId: s.activeTabId,
      switchTab: s.switchTab,
      closeTab: s.closeTab,
      createTab: s.createTab,
    })),
  );
  const folderSidebarOpen = useSettingsStore((s) => s.folderSidebarOpen);
  const folderSidebarWidth = useSettingsStore((s) => s.folderSidebarWidth);
  const scrollRef = useRef<HTMLDivElement>(null);
  const tabElRefs = useRef(new Map<string, HTMLDivElement>());
  const tabIdsKey = useMemo(() => tabs.map((t) => t.id).join('|'), [tabs]);

  const setTabRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) tabElRefs.current.set(id, el);
    else tabElRefs.current.delete(id);
  }, []);

  const scrollActiveTabIntoView = useCallback(() => {
    if (!activeTabId) return;
    const tabEl = tabElRefs.current.get(activeTabId);
    const container = scrollRef.current;
    if (!tabEl || !container) return;
    scrollTabIntoView(tabEl, container);
  }, [activeTabId]);

  // Scroll active tab into view when selection changes (click, shortcuts, open/close tab).
  // Manual wheel/drag scroll does not change activeTabId, so it is left alone.
  useLayoutEffect(() => {
    scrollActiveTabIntoView();
  }, [activeTabId, tabIdsKey, folderSidebarOpen, folderSidebarWidth, scrollActiveTabIntoView]);

  // Flag: user is manually scrolling (drag or wheel). While true, the
  // ResizeObserver must NOT auto-scroll back to the active tab, otherwise
  // the overflow indicator appearing/disappearing (which narrows the
  // container) would fight the user's scroll.
  const userScrollingRef = useRef(false);
  const userScrollingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const markUserScrolling = useCallback(() => {
    userScrollingRef.current = true;
    if (userScrollingTimer.current) clearTimeout(userScrollingTimer.current);
    userScrollingTimer.current = setTimeout(() => {
      userScrollingRef.current = false;
      userScrollingTimer.current = null;
    }, 150);
  }, []);

  useLayoutEffect(() => {
    const container = scrollRef.current;
    if (!container || !activeTabId) return;

    const ro = new ResizeObserver(() => {
      if (userScrollingRef.current) return;
      scrollActiveTabIntoView();
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [activeTabId, scrollActiveTabIntoView]);

  // Track how many tabs are hidden off-screen on each side.
  const [hiddenLeft, setHiddenLeft] = useState(0);
  const [hiddenRight, setHiddenRight] = useState(0);

  const recomputeHidden = useCallback(() => {
    const container = scrollRef.current;
    if (!container) return;
    const children = Array.from(container.children).filter(
      (el) => el instanceof HTMLElement && el.classList.contains('tab-item'),
    ) as HTMLDivElement[];
    const cRect = container.getBoundingClientRect();
    // Count a tab when any part of it is clipped, not only when it is fully off-screen.
    const edge = 1;
    let left = 0;
    let right = 0;
    for (const el of children) {
      const r = el.getBoundingClientRect();
      if (r.left < cRect.left - edge) left++;
      if (r.right > cRect.right + edge) right++;
    }
    setHiddenLeft(left);
    setHiddenRight(right);
  }, []);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    recomputeHidden();
    const onScroll = () => recomputeHidden();
    container.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(() => recomputeHidden());
    ro.observe(container);
    // Also recompute when tabs change.
    recomputeHidden();
    return () => {
      container.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, [recomputeHidden, tabIdsKey]);

  // Convert vertical mouse-wheel scrolling into horizontal scrolling on the tab bar.
  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    const container = scrollRef.current;
    if (!container) return;
    // Use deltaY (vertical wheel) as horizontal scroll. If deltaX is provided
    // (trackpad horizontal swipe), use that directly.
    const dy = e.deltaY;
    const dx = e.deltaX;
    const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    if (delta !== 0) {
      markUserScrolling();
      container.scrollLeft += delta;
      e.preventDefault();
    }
  }, [markUserScrolling]);

  // Mouse drag to scroll the tab bar horizontally.
  const dragState = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });

  const handleTabBarMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    // Only start drag on primary button and when clicking the bar/tabs area
    // (not on buttons or close icons — those have their own click handlers).
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    const container = scrollRef.current;
    if (!container) return;
    dragState.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: container.scrollLeft,
      moved: false,
    };
    e.preventDefault();
  }, []);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      const ds = dragState.current;
      if (!ds.active) return;
      const dx = e.clientX - ds.startX;
      const container = scrollRef.current;
      if (!container) return;
      if (Math.abs(dx) > 2) {
        ds.moved = true;
        markUserScrolling();
      }
      container.scrollLeft = ds.startScrollLeft - dx;
    };
    const onMouseUp = () => {
      dragState.current.active = false;
    };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, [markUserScrolling]);

  if (tabs.length === 0) {
    return (
      <div className="tab-bar">
        <div className="tab-bar-tabs" ref={scrollRef}>
          <button className="tab-add" onClick={createTab} title="New Tab">+</button>
        </div>
        <RequestEnvToolbar />
      </div>
    );
  }

  return (
    <div className="tab-bar">
      {hiddenLeft > 0 && (
        <div className="tab-bar-overflow-indicator tab-bar-overflow-indicator--left" title={`${hiddenLeft} tab(s) hidden to the left`}>
          ‹{hiddenLeft}
        </div>
      )}
      <div
        className="tab-bar-tabs"
        ref={scrollRef}
        onWheel={handleWheel}
        onMouseDown={handleTabBarMouseDown}
      >
      {tabs.map(tab => {
        const isActive = tab.id === activeTabId;
        const method = tab.request.method;
        const truncated = tab.name.length > 20 ? tab.name.slice(0, 20) + '…' : tab.name;
        const isFolderTab = tab.sourceType === 'folder';
        return (
          <div
            key={tab.id}
            ref={(el) => setTabRef(tab.id, el)}
            className={`tab-item ${isActive ? 'active' : ''}${isFolderTab ? ' folder-tab' : ''}`}
            onClick={() => switchTab(tab.id)}
          >
            <span className="tab-method" style={{ color: (methodColors as any)[method] }}>
              {method}
            </span>
            <span className="tab-url">{truncated}</span>
            {tab.unsaved && <span className="tab-unsaved" title="Unsaved" />}
            <button className="tab-close" onClick={e => { e.stopPropagation(); closeTab(tab.id); }}>
              ×
            </button>
          </div>
        );
      })}
      <button className="tab-add" onClick={createTab} title="New Tab">+</button>
      </div>
      {hiddenRight > 0 && (
        <div className="tab-bar-overflow-indicator tab-bar-overflow-indicator--right" title={`${hiddenRight} tab(s) hidden to the right`}>
          {hiddenRight}›
        </div>
      )}
      <RequestEnvToolbar />
    </div>
  );
}
