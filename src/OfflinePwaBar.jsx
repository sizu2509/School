import React, { useEffect, useState } from "react";
import { useLang, fmtNum } from "./i18n.js";
import { getOfflineSyncCount, subscribeOfflineQueue } from "./offlineSync.js";

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return isOnline;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const isStandalone =
      Boolean(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      Boolean(window.navigator && window.navigator.standalone === true) ||
      Boolean(window.desktopApp);
    setIsInstalled(isStandalone);

    const ua = String(window.navigator?.userAgent || "").toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice && choice.outcome === "accepted") {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function PWAInstallButton() {
  const { L } = useLang();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          padding: "3px 10px",
          borderRadius: 7,
          border: "1px solid rgba(255,255,255,0.38)",
          background: "rgba(255,255,255,0.16)",
          color: "#fff",
          fontSize: 12,
          fontWeight: 700,
          cursor: "pointer",
        }}
      >
        ⬇ {L("অ্যাপ ইনস্টল", "Install App")}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            padding: "3px 10px",
            borderRadius: 7,
            border: "1px solid rgba(255,255,255,0.38)",
            background: "rgba(255,255,255,0.16)",
            color: "#fff",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          ⬇ {L("ইনস্টল গাইড", "Install")}
        </button>
        {showIOSGuide && (
          <div className="modal-bg" onClick={(e) => { if (e.target === e.currentTarget) setShowIOSGuide(false); }}>
            <div className="modal" style={{ maxWidth: 380 }}>
              <h3 style={{ marginTop: 0 }}>{L("iPhone / iPad-এ ইনস্টল করুন", "Install on iPhone / iPad")}</h3>
              <p style={{ fontSize: 14, lineHeight: 1.6, color: "var(--ink2)" }}>
                {L(
                  "১. Safari-এর নিচের Share বাটনে ট্যাপ করুন।",
                  "1. Tap the Share button in Safari."
                )}
                <br />
                {L(
                  "২. “Add to Home Screen” নির্বাচন করুন।",
                  "2. Scroll down and tap Add to Home Screen."
                )}
              </p>
              <button type="button" className="btn btn-brand btn-sm" onClick={() => setShowIOSGuide(false)}>
                {L("বন্ধ করুন", "Close")}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineSyncIndicator({ canSync = false, syncing = false, onSyncNow }) {
  const { lang, L } = useLang();
  const isOnline = useOnlineStatus();
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    let mounted = true;
    getOfflineSyncCount().then((n) => {
      if (mounted) setPendingCount(n);
    });
    const unsub = subscribeOfflineQueue((n) => {
      if (mounted) setPendingCount(n);
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  if (isOnline && pendingCount === 0) return null;

  return (
    <div
      role="status"
      style={{
        position: "fixed",
        bottom: 14,
        left: 14,
        zIndex: 9999,
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        flexWrap: "wrap",
        padding: "8px 12px",
        borderRadius: 10,
        background: isOnline ? "#1d4ed8" : "#d97706",
        color: "#fff",
        fontSize: 12.5,
        fontWeight: 700,
        boxShadow: "0 8px 24px rgba(15,23,42,0.22)",
        maxWidth: "calc(100vw - 28px)",
      }}
    >
      <span>{isOnline ? "↻" : "📡"}</span>
      <span>
        {!isOnline
          ? pendingCount > 0
            ? L(
                `অফলাইন মোড • ${fmtNum(pendingCount, lang)}টি পরিবর্তন সিঙ্কের অপেক্ষায়`,
                `Offline Mode • ${pendingCount} pending change(s)`
              )
            : L("অফলাইন মোড — ক্যাশ করা তথ্য দেখানো হচ্ছে", "Offline Mode — Showing cached data")
          : L(
              `${fmtNum(pendingCount, lang)}টি অফলাইন পরিবর্তন সিঙ্ক বাকি`,
              `${pendingCount} offline change(s) pending sync`
            )}
      </span>
      {isOnline && pendingCount > 0 && canSync && typeof onSyncNow === "function" && (
        <button
          type="button"
          disabled={syncing}
          onClick={onSyncNow}
          style={{
            border: "1px solid rgba(255,255,255,0.6)",
            background: "rgba(255,255,255,0.18)",
            color: "#fff",
            borderRadius: 7,
            padding: "3px 9px",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          {syncing ? L("সিঙ্ক হচ্ছে…", "Syncing…") : L("এখনই সিঙ্ক", "Sync Now")}
        </button>
      )}
    </div>
  );
}
