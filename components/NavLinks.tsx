'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export function NavLinks({ items }: { items: { href: string; label: string; exact?: boolean }[] }) {
  const path = usePathname();
  const containerRef = useRef<HTMLElement>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);

  const activeIndex = items.findIndex((it) => (it.exact ? path === it.href : path === it.href || path.startsWith(it.href + '/')));

  useEffect(() => {
    function measure() {
      const el = linkRefs.current[activeIndex];
      const container = containerRef.current;
      if (el && container) {
        setIndicator({ left: el.offsetLeft, width: el.offsetWidth });
      }
    }
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [activeIndex, path]);

  return (
    <nav ref={containerRef} className="relative flex flex-1 items-center gap-1 overflow-x-auto">
      {indicator && (
        <span
          className="absolute inset-y-1 rounded-[10px] bg-white/15 transition-all duration-300 ease-out"
          style={{ left: indicator.left, width: indicator.width }}
        />
      )}
      {items.map((it, i) => {
        const active = i === activeIndex;
        return (
          <Link
            key={it.href}
            ref={(el) => { linkRefs.current[i] = el; }}
            href={it.href}
            className={`relative z-10 whitespace-nowrap rounded-[10px] px-3 py-2 text-sm font-semibold transition-colors duration-150 ${active ? 'text-white' : 'text-white/75 hover:text-white'}`}
          >
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
