import { useEffect, useLayoutEffect, useRef } from "react";

export type RectBounds = {
  t: number;
  r: number;
  b: number;
  l: number;
};

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const power3Out = (t: number): number => 1 - Math.pow(1 - t, 3);
const power3InOut = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function safeScrollElement(
  el: HTMLElement | null | undefined,
  opts: { left?: number; top?: number; behavior?: ScrollBehavior }
): void {
  if (!el) return;
  try {
    if (typeof el.scrollTo === "function") {
      el.scrollTo(opts);
      return;
    }
  } catch {
    // Fallback below for browsers/WebViews that reject ScrollToOptions
  }
  if (typeof opts.left === "number") el.scrollLeft = opts.left;
  if (typeof opts.top === "number") el.scrollTop = opts.top;
}

export function safeScrollWindowTop(smooth = true): void {
  if (typeof window === "undefined") return;
  try {
    if (typeof window.scrollTo === "function") {
      window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
      return;
    }
  } catch {
    // Fallback below
  }
  try {
    window.scrollTo(0, 0);
  } catch {
    if (document?.documentElement) document.documentElement.scrollTop = 0;
    if (document?.body) document.body.scrollTop = 0;
  }
}

function findDirectChildByClass(container: HTMLElement, className: string): HTMLSpanElement | null {
  const kids = container.children;
  for (let i = 0; i < kids.length; i++) {
    const ch = kids[i];
    if (ch instanceof HTMLElement && ch.classList.contains(className)) {
      return ch as HTMLSpanElement;
    }
  }
  return null;
}

function measureRelativeBounds(container: HTMLElement, el: HTMLElement): RectBounds {
  const cr = container.getBoundingClientRect();
  const er = el.getBoundingClientRect();
  const l = er.left - cr.left + container.scrollLeft;
  const t = er.top - cr.top + container.scrollTop;
  return {
    t,
    l,
    r: l + er.width,
    b: t + er.height,
  };
}

/**
 * Video-accurate "the leading edge goes first, the trailing edge catches up"
 * elastic indicator pill for horizontal & vertical navs/tab strips.
 */
export function useElasticIndicator(
  activeKey: unknown,
  options?: {
    selector?: string;
    pillClass?: string;
    scrollIntoView?: boolean;
  }
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prevBoundsRef = useRef<RectBounds | null>(null);
  const rafRef = useRef<number>(0);

  const selector = options?.selector || "button.on, .on";
  const pillClass = options?.pillClass || "motion-pill";
  const scrollIntoView = options?.scrollIntoView !== false;

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reduced = prefersReducedMotion();

    // Ensure positioning context so pill coordinates align with container
    const cs = window.getComputedStyle(container);
    if (cs.position === "static") {
      container.style.position = "relative";
    }

    let pill = findDirectChildByClass(container, pillClass);
    const activeEl = container.querySelector(selector) as HTMLElement | null;

    if (!activeEl) {
      if (pill) pill.style.opacity = "0";
      prevBoundsRef.current = null;
      return;
    }

    if (reduced) {
      container.removeAttribute("data-motion-ready");
      if (pill) pill.style.opacity = "0";
      return;
    }

    container.setAttribute("data-motion-ready", "1");

    if (!pill) {
      pill = document.createElement("span");
      pill.className = pillClass;
      pill.setAttribute("aria-hidden", "true");
      container.appendChild(pill);
    }

    const to = measureRelativeBounds(container, activeEl);
    const prev = prevBoundsRef.current;

    const paint = (at: RectBounds, traveling = false) => {
      if (!pill) return;
      pill.style.opacity = "1";
      pill.style.transform = `translate3d(${at.l}px, ${at.t}px, 0)`;
      pill.style.width = `${Math.max(0, at.r - at.l)}px`;
      pill.style.height = `${Math.max(0, at.b - at.t)}px`;
      if (traveling) pill.classList.add("is-moving");
      else pill.classList.remove("is-moving");
    };

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }

    if (prev && scrollIntoView && container.scrollWidth > container.clientWidth + 2) {
      const viewLeft = container.scrollLeft;
      const viewRight = viewLeft + container.clientWidth;
      if (to.l < viewLeft + 8) {
        safeScrollElement(container, { left: Math.max(0, to.l - 12), behavior: "smooth" });
      } else if (to.r > viewRight - 8) {
        safeScrollElement(container, { left: Math.max(0, to.r - container.clientWidth + 12), behavior: "smooth" });
      }
    }

    if (!prev || (Math.abs(to.l - prev.l) < 1 && Math.abs(to.t - prev.t) < 1 && Math.abs(to.r - prev.r) < 1 && Math.abs(to.b - prev.b) < 1)) {
      paint(to, false);
      prevBoundsRef.current = to;
      return;
    }

    // Core algorithm from the uploaded video:
    // the leading edge goes first, the trailing edge catches up
    const vertical = Math.abs(to.t - prev.t) > Math.abs(to.l - prev.l);
    const fwd = vertical ? to.t > prev.t : to.l > prev.l;
    const [lead, trail]: [keyof RectBounds, keyof RectBounds] = vertical
      ? (fwd ? ["b", "t"] : ["t", "b"])
      : (fwd ? ["r", "l"] : ["l", "r"]);
    const cross: [keyof RectBounds, keyof RectBounds] = vertical ? ["l", "r"] : ["t", "b"];

    const LEAD_MS = 360;
    const TRAIL_MS = 550;
    const CROSS_MS = 500;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const pLead = power3Out(Math.min(1, elapsed / LEAD_MS));
      const pTrail = power3InOut(Math.min(1, elapsed / TRAIL_MS));
      const pCross = power3InOut(Math.min(1, elapsed / CROSS_MS));

      const at: RectBounds = { ...prev };
      at[lead] = prev[lead] + (to[lead] - prev[lead]) * pLead;
      at[trail] = prev[trail] + (to[trail] - prev[trail]) * pTrail;
      at[cross[0]] = prev[cross[0]] + (to[cross[0]] - prev[cross[0]]) * pCross;
      at[cross[1]] = prev[cross[1]] + (to[cross[1]] - prev[cross[1]]) * pCross;

      const done = elapsed >= TRAIL_MS;
      paint(done ? to : at, !done);
      prevBoundsRef.current = done ? to : at;

      if (!done) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = 0;
        prevBoundsRef.current = to;
      }
    };

    paint(prev, true);
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [activeKey, selector, pillClass, scrollIntoView]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      const pill = findDirectChildByClass(container, pillClass);
      const activeEl = container.querySelector(selector) as HTMLElement | null;
      if (!pill || !activeEl || rafRef.current) return;
      const to = measureRelativeBounds(container, activeEl);
      pill.style.transform = `translate3d(${to.l}px, ${to.t}px, 0)`;
      pill.style.width = `${Math.max(0, to.r - to.l)}px`;
      pill.style.height = `${Math.max(0, to.b - to.t)}px`;
      prevBoundsRef.current = to;
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [selector, pillClass]);

  return containerRef;
}

/**
 * Directional clip-path wipe + staggered child entrance when switching pages/modules,
 * mirroring the video's edge-catch-up content transition.
 */
export function useClipReveal(
  activeKey: string,
  options?: {
    axis?: "horizontal" | "vertical";
    order?: string[];
    staggerSelector?: string;
  }
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const prevKeyRef = useRef<string>(activeKey);
  const rafRef = useRef<number>(0);

  const axis = options?.axis || "horizontal";
  const order = options?.order;
  const staggerSelector =
    options?.staggerSelector ||
    ".kpi, .dash-color-card, .dash-quick-bar, .stat, .why-item, .dash-chart-card, .grid2 > .card, .grid3 > .card, .grid4 > .card, .t-card, .cls-card, .edu-link-card, .gallery figure";

  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const prevKey = prevKeyRef.current;
    prevKeyRef.current = activeKey;

    if (prefersReducedMotion()) {
      el.style.clipPath = "";
      el.style.opacity = "";
      el.style.transform = "";
      return;
    }

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }

    let fwd = true;
    if (order && prevKey !== activeKey) {
      const pi = order.indexOf(prevKey);
      const ni = order.indexOf(activeKey);
      if (pi !== -1 && ni !== -1) fwd = ni >= pi;
    }

    const isInitialMount = prevKey === activeKey;

    // 1) Directional clip-path inset leading/trailing wipe on view switch
    if (!isInitialMount) {
      el.style.willChange = "clip-path, transform, opacity";
      const DURATION = 460;
      const start = performance.now();

      const tick = (now: number) => {
        const raw = Math.min(1, (now - start) / DURATION);
        const lead = power3Out(Math.min(1, raw * 1.25));
        const trail = power3InOut(raw);

        if (axis === "vertical") {
          const topInset = fwd ? (1 - trail) * 6 : (1 - lead) * 14;
          const bottomInset = fwd ? (1 - lead) * 14 : (1 - trail) * 6;
          el.style.clipPath = `inset(${topInset.toFixed(2)}% 0% ${bottomInset.toFixed(2)}% 0% round 10px)`;
          el.style.transform = `translate3d(0, ${((1 - lead) * (fwd ? 14 : -14)).toFixed(2)}px, 0)`;
        } else {
          const leftInset = fwd ? (1 - trail) * 5 : (1 - lead) * 12;
          const rightInset = fwd ? (1 - lead) * 12 : (1 - trail) * 5;
          el.style.clipPath = `inset(0% ${rightInset.toFixed(2)}% 0% ${leftInset.toFixed(2)}% round 10px)`;
          el.style.transform = `translate3d(${((1 - lead) * (fwd ? 16 : -16)).toFixed(2)}px, 0, 0)`;
        }
        el.style.opacity = String(0.35 + 0.65 * lead);

        if (raw < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          el.style.clipPath = "";
          el.style.opacity = "";
          el.style.transform = "";
          el.style.willChange = "";
          rafRef.current = 0;
        }
      };

      rafRef.current = requestAnimationFrame(tick);
    }

    // 2) Staggered entrance for cards / KPIs / bento tiles / charts
    const items = Array.from(el.querySelectorAll(staggerSelector)) as HTMLElement[];
    const cap = Math.min(items.length, 16);
    for (let i = 0; i < cap; i++) {
      const item = items[i];
      if (!item || typeof item.animate !== "function") continue;
      try {
        item.animate(
          [
            { opacity: 0, transform: "translate3d(0, 14px, 0) scale(0.985)" },
            { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
          ],
          {
            duration: 380,
            delay: Math.min(i * 34, 340),
            easing: "cubic-bezier(0.215, 0.61, 0.355, 1)",
            fill: "backwards",
          }
        );
      } catch {
        // Ignore animation failures in legacy WebViews
      }
    }

    // 3) Subtle cascade on visible table rows (capped to first 12 rows for snappiness)
    const rows = Array.from(el.querySelectorAll(".table-wrap tbody tr")) as HTMLElement[];
    const rowCap = Math.min(rows.length, 12);
    for (let i = 0; i < rowCap; i++) {
      const row = rows[i];
      if (!row || typeof row.animate !== "function") continue;
      try {
        row.animate(
          [
            { opacity: 0, transform: "translate3d(10px, 0, 0)" },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          {
            duration: 300,
            delay: 40 + i * 22,
            easing: "cubic-bezier(0.215, 0.61, 0.355, 1)",
            fill: "backwards",
          }
        );
      } catch {
        // Ignore animation failures in legacy WebViews
      }
    }

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      el.style.clipPath = "";
      el.style.opacity = "";
      el.style.transform = "";
      el.style.willChange = "";
    };
  }, [activeKey, axis]);

  return hostRef;
}
