'use client';
import { useEffect, useRef, useState } from 'react';

/** Horizontal moving row: scroll-snap, arrows, slow auto-advance (paused on hover/touch, off for reduced motion). */
export default function Carousel({ children, auto = true, label = 'Items' }) {
  const ref = useRef(null);
  const paused = useRef(false);
  const [edge, setEdge] = useState({ start: true, end: true });
  const sync = () => {
    const el = ref.current; if (!el) return;
    setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  };
  const move = (dir) => {
    const el = ref.current; if (!el) return;
    if (dir > 0 && el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) el.scrollTo({ left: 0, behavior: 'smooth' });
    else el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };
  useEffect(() => {
    sync();
    if (!auto || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => { if (!paused.current && !document.hidden) move(1); }, 4500);
    return () => clearInterval(t);
  }, [auto]);
  const overflow = !(edge.start && edge.end);
  const arrow = 'absolute top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-canvas text-brown shadow md:flex disabled:opacity-0';
  return (
    <div className="relative" role="region" aria-label={label} onMouseEnter={() => { paused.current = true; }} onMouseLeave={() => { paused.current = false; }} onTouchStart={() => { paused.current = true; }}>
      <button type="button" aria-label="Previous" disabled={edge.start} onClick={() => move(-1)} className={`${arrow} -left-3 ${overflow ? '' : '!hidden'}`}>‹</button>
      <div ref={ref} onScroll={sync} className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] sm:gap-4">
        {children}
      </div>
      <button type="button" aria-label="Next" onClick={() => move(1)} className={`${arrow} -right-3 ${overflow ? '' : '!hidden'}`}>›</button>
    </div>
  );
}
