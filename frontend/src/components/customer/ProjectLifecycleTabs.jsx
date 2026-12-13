import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function ProjectLifecycleTabs({ tabs, activeTab, onSelect }) {
  const scrollerRef = useRef(null);
  const [scrollState, setScrollState] = useState({ canScroll: false, atStart: true, atEnd: true });

  const updateScrollState = useCallback(() => {
    const element = scrollerRef.current;
    if (!element) return;
    const maxScroll = Math.max(0, element.scrollWidth - element.clientWidth);
    setScrollState({
      canScroll: maxScroll > 1,
      atStart: element.scrollLeft <= 1,
      atEnd: element.scrollLeft >= maxScroll - 1,
    });
  }, []);

  useEffect(() => {
    const element = scrollerRef.current;
    if (!element) return undefined;
    updateScrollState();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(element);
    return () => observer.disconnect();
  }, [updateScrollState, tabs.length]);

  const scrollByPage = (direction) => {
    const element = scrollerRef.current;
    if (!element) return;
    element.scrollBy({ left: direction * Math.max(180, element.clientWidth * 0.72), behavior: 'smooth' });
  };

  return (
    <div className="lifecycle-navigation" role="tablist" aria-label="Project lifecycle steps">
      <button
        type="button"
        className="lifecycle-scroll-control"
        aria-label="Scroll lifecycle tabs left"
        disabled={!scrollState.canScroll || scrollState.atStart}
        onClick={() => scrollByPage(-1)}
      >
        <ChevronLeft aria-hidden="true" size={20} />
      </button>
      <div ref={scrollerRef} className="lifecycle-stepper" onScroll={updateScrollState}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`lifecycle-tab ${isActive ? 'active' : ''}`}
              onClick={() => onSelect(tab.id)}
              role="tab"
              aria-selected={isActive}
            >
              <span className={`lifecycle-tab-step ${isActive ? 'active' : ''}`}>{tab.step}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className="lifecycle-scroll-control"
        aria-label="Scroll lifecycle tabs right"
        disabled={!scrollState.canScroll || scrollState.atEnd}
        onClick={() => scrollByPage(1)}
      >
        <ChevronRight aria-hidden="true" size={20} />
      </button>
    </div>
  );
}
