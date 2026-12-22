import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./index.css";

function isChunkError(err) {
  const msg = String(err?.message || err || "");
  return /ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk/i.test(msg);
}

if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => {
    try {
      const key = "vite_preload_auto_reloaded";
      if (!sessionStorage.getItem(key)) {
        event.preventDefault();
        sessionStorage.setItem(key, "1");
        window.location.reload();
      }
    } catch {
      // ignore storage errors
    }
  });
}

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error && error.message ? String(error.message) : "Unexpected rendering error",
    };
  }

  componentDidCatch(error) {
    console.error("AppErrorBoundary caught:", error);
    if (isChunkError(error) && typeof window !== "undefined") {
      try {
        const key = "root_chunk_auto_reloaded";
        if (!sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, "1");
          window.location.reload();
        }
      } catch {
        // ignore storage errors
      }
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            background: "linear-gradient(150deg, #061226 0%, #0b2248 100%)",
            color: "#f8fafc",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          <div
            style={{
              maxWidth: "460px",
              width: "100%",
              padding: "24px",
              borderRadius: "18px",
              background: "rgba(13, 30, 64, 0.78)",
              backdropFilter: "blur(20px)",
              border: "1px solid rgba(147,197,253,0.28)",
              textAlign: "center",
            }}
          >
            <h2 style={{ margin: "0 0 8px", fontSize: "20px" }}>পৃষ্ঠাটি লোড করতে সমস্যা হয়েছে</h2>
            <p style={{ margin: "0 0 12px", fontSize: "14px", color: "#cbd5e1", lineHeight: 1.5 }}>
              অনুগ্রহ করে পুনরায় লোড করুন অথবা লোকাল ক্যাশ পরিষ্কার করে আবার চেষ্টা করুন।
            </p>
            {this.state.message && (
              <p
                style={{
                  margin: "0 0 16px",
                  padding: "7px 10px",
                  borderRadius: "8px",
                  background: "rgba(239,68,68,0.16)",
                  border: "1px solid rgba(248,113,113,0.35)",
                  color: "#fecaca",
                  fontSize: "12px",
                  wordBreak: "break-word",
                }}
              >
                {this.state.message}
              </p>
            )}
            <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => {
                  try {
                    window.sessionStorage.removeItem("root_chunk_auto_reloaded");
                    window.sessionStorage.removeItem("vite_preload_auto_reloaded");
                  } catch {
                    // Ignore storage error
                  }
                  window.location.reload();
                }}
                style={{
                  padding: "10px 16px",
                  borderRadius: "10px",
                  border: "none",
                  background: "linear-gradient(135deg, #2563eb, #0ea5e9)",
                  color: "#fff",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                রিলোড করুন
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    window.localStorage.clear();
                    window.sessionStorage.clear();
                    if ("serviceWorker" in navigator) {
                      const regs = await navigator.serviceWorker.getRegistrations();
                      await Promise.all(regs.map((r) => r.unregister()));
                    }
                    if ("caches" in window) {
                      const keys = await window.caches.keys();
                      await Promise.all(keys.map((k) => window.caches.delete(k)));
                    }
                  } catch {
                    // Ignore storage error
                  }
                  window.location.reload();
                }}
                style={{
                  padding: "10px 16px",
                  borderRadius: "10px",
                  border: "1px solid rgba(255,255,255,0.22)",
                  background: "transparent",
                  color: "#e2e8f0",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                ক্যাশ রিসেট করে লোড
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

try {
  const rootEl = document.getElementById("root");
  if (rootEl) {
    ReactDOM.createRoot(rootEl).render(
      <React.StrictMode>
        <AppErrorBoundary>
          <App />
        </AppErrorBoundary>
      </React.StrictMode>
    );
    window.__APP_BOOTED__ = true;
  }
} catch (err) {
  console.error("Root mount failed:", err);
  if (typeof window !== "undefined" && typeof window.__showBootRecovery === "function") {
    window.__showBootRecovery();
  }
}

if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    if (import.meta.env.PROD) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // ignore service worker registration errors in unsupported environments
      });
    } else {
      navigator.serviceWorker.getRegistrations().then(async (regs) => {
        const hadSw = regs.length > 0;
        await Promise.all(regs.map((r) => r.unregister()));
        if ("caches" in window) {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((k) => window.caches.delete(k)));
        }
        if (hadSw && !sessionStorage.getItem("dev_sw_cleaned")) {
          sessionStorage.setItem("dev_sw_cleaned", "1");
          window.location.reload();
        }
      }).catch(() => {});
    }
  });
}

