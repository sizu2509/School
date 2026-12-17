/**
 * Isolates a printable DOM node (preserving inline CSS custom properties and exact colors)
 * into a dedicated print portal so surrounding app layout never spills onto extra pages.
 */
export async function printIsolatedElement(sourceEl, {
  pageSizeCss = "@page { size: A4 portrait; margin: 0; }",
  maxSinglePageWidthPx = 794,
  maxSinglePageHeightPx = 0,
  setupClone,
} = {}) {
  if (typeof window !== "undefined" && window.__SCHOOL_SITE_LOCKED__) {
    if (typeof window.__SCHOOL_SITE_LOCKED_NOTIFY__ === "function") {
      window.__SCHOOL_SITE_LOCKED_NOTIFY__("download");
    }
    return;
  }
  if (!sourceEl || typeof document === "undefined") return;

  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font readiness error
    }
  }

  const prevRoot = document.getElementById("print-only-root");
  if (prevRoot) prevRoot.remove();
  const prevStyle = document.getElementById("isolated-print-style");
  if (prevStyle) prevStyle.remove();

  const styleEl = document.createElement("style");
  styleEl.id = "isolated-print-style";
  styleEl.textContent = `
    ${pageSizeCss}
    @media screen {
      #print-only-root { display: none !important; }
    }
    @media print {
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        height: auto !important;
        min-height: 0 !important;
        background: #ffffff !important;
        overflow: visible !important;
      }
      body.isolated-print-mode > *:not(#print-only-root) {
        display: none !important;
      }
      #print-only-root {
        display: block !important;
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        background: #ffffff !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      #print-only-root * {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
    }
  `;
  document.head.appendChild(styleEl);

  const root = document.createElement("div");
  root.id = "print-only-root";

  const clone = sourceEl.cloneNode(true);
  if (typeof setupClone === "function") {
    setupClone(clone);
  }

  // Optional single-page fit calculation (for variable-height forms like Admission Form)
  if (maxSinglePageHeightPx > 0) {
    const measurer = document.createElement("div");
    measurer.style.position = "fixed";
    measurer.style.left = "-99999px";
    measurer.style.top = "0";
    measurer.style.width = `${maxSinglePageWidthPx}px`;
    measurer.style.background = "#ffffff";
    measurer.style.pointerEvents = "none";
    const measureClone = clone.cloneNode(true);
    measureClone.style.width = `${maxSinglePageWidthPx}px`;
    measureClone.style.maxWidth = `${maxSinglePageWidthPx}px`;
    measureClone.style.setProperty("height", "auto", "important");
    measureClone.style.setProperty("min-height", "0", "important");
    measureClone.style.setProperty("max-height", "none", "important");
    measurer.appendChild(measureClone);
    document.body.appendChild(measurer);
    const naturalH = measureClone.scrollHeight || 0;
    measurer.remove();

    if (naturalH > maxSinglePageHeightPx) {
      const zoomScale = Math.max(0.68, Math.min(1, (maxSinglePageHeightPx - 8) / naturalH));
      clone.style.zoom = String(zoomScale);
      const compensatedH = Math.round((maxSinglePageHeightPx - 8) / zoomScale);
      clone.style.setProperty("height", `${compensatedH}px`, "important");
      clone.style.setProperty("min-height", `${compensatedH}px`, "important");
      clone.style.setProperty("max-height", "none", "important");
    }
  }

  root.appendChild(clone);
  document.body.appendChild(root);
  document.body.classList.add("isolated-print-mode");

  const cleanup = () => {
    document.body.classList.remove("isolated-print-mode");
    const r = document.getElementById("print-only-root");
    if (r) r.remove();
    const s = document.getElementById("isolated-print-style");
    if (s) s.remove();
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);

  setTimeout(() => {
    window.print();
    setTimeout(cleanup, 1500);
  }, 60);
}
