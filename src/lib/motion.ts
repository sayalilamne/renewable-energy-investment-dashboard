import { useEffect } from 'react';

/**
 * Section motion shared with the PPA risk engine: each box glides up into place as it scrolls into view,
 * scrolling settles a box just under the sticky header, and a box that has mostly slid behind the header
 * fades back. Boxes with controls (sliders, toggles) never fade, so they stay readable while in use.
 */
export function useSectionMotion(key: string) {
  useEffect(() => {
    const main = document.querySelector('main');
    if (!main) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const revealer =
      'IntersectionObserver' in window && !reduce
        ? new IntersectionObserver(
            (entries) =>
              entries.forEach((e) => {
                if (e.isIntersecting) {
                  e.target.classList.add('in');
                  revealer!.unobserve(e.target);
                }
              }),
            { rootMargin: '0px 0px -6% 0px', threshold: 0.04 },
          )
        : null;

    const boxes = () => Array.from(main.querySelectorAll<HTMLElement>('.card')).filter((c) => !c.parentElement?.closest('.card'));

    // Bottom edge of the sticky header: section line, scenario bar, and the KPI strip once it is stuck.
    const headerBottom = () => {
      let h = 0;
      document.querySelectorAll<HTMLElement>('.steps, .bar, .kpi-strip').forEach((el) => {
        const cs = getComputedStyle(el);
        if (cs.position !== 'sticky' || cs.display === 'none') return;
        const r = el.getBoundingClientRect();
        if (r.top <= parseFloat(cs.top) + 1) h = Math.max(h, r.bottom);
      });
      return h;
    };

    let raf = 0;
    const markPast = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const H = headerBottom();
        document.documentElement.style.scrollPaddingTop = `${H + 16}px`;
        boxes().forEach((c) => {
          if (c.querySelector('input, select, .seg, .toggle')) return c.classList.remove('past');
          const r = c.getBoundingClientRect();
          // Fade once little of the box is left below the header, so long tables stay readable to the end.
          c.classList.toggle('past', r.top < H && r.bottom - H < Math.min(r.height * 0.6, 260));
        });
      });
    };

    const seen = new WeakSet<Element>();
    const scan = () => {
      if (revealer) {
        boxes().forEach((c) => {
          if (seen.has(c) || c.classList.contains('in')) return;
          seen.add(c);
          c.classList.add('reveal');
          revealer.observe(c);
        });
      }
      markPast();
    };

    scan();
    // Tabs and toggles re-render boxes without a page change.
    const mo = new MutationObserver(scan);
    mo.observe(main, { childList: true, subtree: true });
    window.addEventListener('scroll', markPast, { passive: true });
    window.addEventListener('resize', markPast);
    return () => {
      mo.disconnect();
      revealer?.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', markPast);
      window.removeEventListener('resize', markPast);
    };
  }, [key]);
}
