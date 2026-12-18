import React, { useState, useMemo, useEffect } from "react";
import { useLang, fmtNum, fmtDate, fmtYear } from "./i18n.js";
import { useElasticIndicator } from "./motion";
import { EditHistoryBadge } from "./AuditLogModule.jsx";

export const ACHIEVEMENT_CATEGORIES = [
  { id: "result", bn: "রেজাল্ট / একাডেমিক সাফল্য", en: "Results & Academic" },
  { id: "sports", bn: "খেলাধুলায় অর্জনসমূহ", en: "Sports Achievements" },
  { id: "competition", bn: "বিভিন্ন প্রতিযোগিতায় অর্জন", en: "Competitions & Awards" },
  { id: "other", bn: "অন্যান্য অর্জনসমূহ", en: "Other Achievements" },
];

const ACH_IDB_NAME = "school_achievement_files_v1";
const ACH_IDB_STORE = "files";

function openAchIdb() {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(ACH_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(ACH_IDB_STORE)) {
        db.createObjectStore(ACH_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IDB open failed"));
  });
}

async function saveAchPhotoToIdb(photoId, dataUrl) {
  try {
    const db = await openAchIdb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(ACH_IDB_STORE, "readwrite");
      tx.objectStore(ACH_IDB_STORE).put(dataUrl, photoId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal fallback
  }
}

async function loadAchPhotoFromIdb(photoId) {
  try {
    const db = await openAchIdb();
    const val = await new Promise((resolve, reject) => {
      const tx = db.transaction(ACH_IDB_STORE, "readonly");
      const req = tx.objectStore(ACH_IDB_STORE).get(photoId);
      req.onsuccess = () => resolve(req.result || "");
      req.onerror = () => reject(req.error);
    });
    db.close();
    return val;
  } catch {
    return "";
  }
}

async function removeAchPhotoFromIdb(photoId) {
  try {
    const db = await openAchIdb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(ACH_IDB_STORE, "readwrite");
      tx.objectStore(ACH_IDB_STORE).delete(photoId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

function makeAchievementId() {
  return `ach-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function makePhotoId() {
  return `achp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("File read failed"));
    reader.readAsDataURL(file);
  });
}

function safePhotoUrl(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("data:image/jpeg;") ||
    trimmed.startsWith("data:image/jpg;") ||
    trimmed.startsWith("data:image/png;") ||
    trimmed.startsWith("data:image/webp;") ||
    trimmed.startsWith("data:image/gif;")
  ) {
    return trimmed;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
    } catch {
      return "";
    }
  }
  return "";
}

function safeLinkUrl(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return "";
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function detectImageFile(file) {
  const name = String(file?.name || "").toLowerCase();
  const mime = String(file?.type || "").toLowerCase();
  if (mime === "image/jpeg" || mime === "image/jpg" || name.endsWith(".jpg") || name.endsWith(".jpeg")) {
    return { ok: true, mimeType: "image/jpeg" };
  }
  if (mime === "image/png" || name.endsWith(".png")) {
    return { ok: true, mimeType: "image/png" };
  }
  if (mime === "image/webp" || name.endsWith(".webp")) {
    return { ok: true, mimeType: "image/webp" };
  }
  if (mime === "image/gif" || name.endsWith(".gif")) {
    return { ok: true, mimeType: "image/gif" };
  }
  return { ok: false, mimeType: mime };
}

function getCatLabel(catId, lang) {
  const found = ACHIEVEMENT_CATEGORIES.find(c => c.id === catId);
  if (!found) return catId || (lang === "en" ? "Achievement" : "অর্জন");
  return lang === "en" ? found.en : found.bn;
}

function useResolvedPhotoSrc(photo) {
  const direct = safePhotoUrl(photo?.fileUrl) || safePhotoUrl(photo?.fileDataUrl);
  const [src, setSrc] = useState(direct);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    const immediate = safePhotoUrl(photo?.fileUrl) || safePhotoUrl(photo?.fileDataUrl);
    if (immediate) {
      setSrc(immediate);
      return () => { active = false; };
    }
    if (photo?.id) {
      loadAchPhotoFromIdb(photo.id).then(val => {
        if (!active) return;
        const safe = safePhotoUrl(val);
        if (safe) setSrc(safe);
      });
    } else {
      setSrc("");
    }
    return () => { active = false; };
  }, [photo?.id, photo?.fileUrl, photo?.fileDataUrl]);

  return { src, failed, setFailed };
}

function AchievementPhotoThumb({ photo, alt, className, onClick }) {
  const { L } = useLang();
  const { src, failed, setFailed } = useResolvedPhotoSrc(photo);

  return (
    <button
      type="button"
      className={className || "ach-thumb-btn"}
      onClick={onClick}
      aria-label={alt || L("ছবি বড় করে দেখুন", "View full photo")}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt || L("অর্জনের ছবি", "Achievement photo")}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="ach-img-fallback">
          <span>{photo?.caption || alt || L("অর্জনের ছবি", "Achievement Photo")}</span>
        </div>
      )}
    </button>
  );
}

function AchievementLightboxModal({ item, initialPhotoIdx, onClose }) {
  const { lang, L } = useLang();
  const photos = Array.isArray(item?.photos) ? item.photos : [];
  const [idx, setIdx] = useState(() =>
    photos.length ? Math.max(0, Math.min(initialPhotoIdx || 0, photos.length - 1)) : 0
  );

  useEffect(() => {
    setIdx(photos.length ? Math.max(0, Math.min(initialPhotoIdx || 0, photos.length - 1)) : 0);
  }, [item?.id, initialPhotoIdx, photos.length]);

  useEffect(() => {
    if (!item) return;
    const onKey = e => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && photos.length > 1) {
        setIdx(i => (i + 1) % photos.length);
      }
      if (e.key === "ArrowLeft" && photos.length > 1) {
        setIdx(i => (i - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, photos.length, onClose]);

  const currentPhoto = photos[idx] || null;
  const { src, failed, setFailed } = useResolvedPhotoSrc(currentPhoto);

  if (!item) return null;

  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal xl" style={{ maxWidth: 920 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2 style={{ margin: "0 0 4px" }}>{item.title}</h2>
            <div className="circular-meta" style={{ marginTop: 2 }}>
              <span>{fmtYear(item.year, lang)}</span>
              <span>·</span>
              <span>{getCatLabel(item.category, lang)}</span>
              {item.awardLevel && <><span>·</span><span>{item.awardLevel}</span></>}
              {item.date && <><span>·</span><span>{fmtDate(item.date, lang)}</span></>}
              {photos.length > 0 && <><span>·</span><span>{L(`ছবি ${fmtNum(idx + 1, lang)}/${fmtNum(photos.length, lang)}`, `Photo ${idx + 1}/${photos.length}`)}</span></>}
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            {L("বন্ধ করুন", "Close")}
          </button>
        </div>

        {photos.length > 0 && (
          <div className="ach-lightbox-stage">
            {src && !failed ? (
              <img
                src={src}
                alt={currentPhoto?.caption || item.title}
                referrerPolicy="no-referrer"
                onError={() => setFailed(true)}
              />
            ) : (
              <div className="ach-img-fallback" style={{ minHeight: 280 }}>
                <span>{currentPhoto?.caption || item.title}</span>
              </div>
            )}

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  className="ach-lb-nav prev"
                  onClick={() => setIdx(i => (i - 1 + photos.length) % photos.length)}
                  aria-label={L("আগের ছবি", "Previous photo")}
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="ach-lb-nav next"
                  onClick={() => setIdx(i => (i + 1) % photos.length)}
                  aria-label={L("পরের ছবি", "Next photo")}
                >
                  ›
                </button>
              </>
            )}
          </div>
        )}

        {currentPhoto?.caption && (
          <div className="ach-lb-caption">{currentPhoto.caption}</div>
        )}

        {photos.length > 1 && (
          <div className="ach-lb-thumbs">
            {photos.map((ph, pIdx) => (
              <AchievementPhotoThumb
                key={ph.id || pIdx}
                photo={ph}
                alt={ph.caption || `${item.title} ${pIdx + 1}`}
                className={`ach-lb-thumb${pIdx === idx ? " on" : ""}`}
                onClick={() => setIdx(pIdx)}
              />
            ))}
          </div>
        )}

        {item.description && (
          <div className="hw-written-box" style={{ marginTop: 14, marginBottom: 0 }}>
            <div className="hw-written-head">{L("বিস্তারিত বিবরণ", "Detailed Report")}</div>
            <div className="hw-written-body">{item.description}</div>
          </div>
        )}

        {safeLinkUrl(item.linkUrl) && (
          <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end" }}>
            <a
              href={safeLinkUrl(item.linkUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-brand btn-sm"
              style={{ textDecoration: "none" }}
            >
              🔗 {L("সংশ্লিষ্ট লিংক দেখুন ↗", "Open Related Link ↗")}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================================================================
   পাবলিক ভিউ — হেডারের "আমাদের অর্জনসমূহ" বাটন ক্লিক করলে প্রদর্শিত হয়
   ধাপ: ১. সাল নির্বাচন -> ২. বিভাগ (রেজাল্ট / খেলাধুলা / প্রতিযোগিতা / সব) -> বিস্তারিত ও ছবির গ্যালারি
================================================================ */
export function AchievementsPublicSection({
  achievements,
  availableYears,
  activeYear,
  onBackHome,
  canManage,
  onOpenConsoleAchievements,
}) {
  const { lang, L } = useLang();
  const list = Array.isArray(achievements) ? achievements : [];

  const yearOptions = useMemo(() => {
    const set = new Set((availableYears || []).map(String));
    if (activeYear) set.add(String(activeYear));
    list.forEach(item => {
      if (item?.year) set.add(String(item.year));
    });
    return Array.from(set).filter(Boolean).sort((a, b) => Number(b) - Number(a));
  }, [availableYears, activeYear, list]);

  const [selectedYear, setSelectedYear] = useState(() => {
    const active = String(activeYear || "");
    if (active && list.some(x => String(x?.year || "") === active)) return active;
    if (list.length > 0 && list[0]?.year) return String(list[0].year);
    return active || yearOptions[0] || "all";
  });
  const [selectedCategory, setSelectedCategory] = useState("all");
  const achYearBarRef = useElasticIndicator(selectedYear);
  const achCatBarRef = useElasticIndicator(selectedCategory);
  const [search, setSearch] = useState("");
  const [lightboxState, setLightboxState] = useState(null); // { item, photoIdx }

  const yearFiltered = useMemo(() => {
    return list
      .filter(item => {
        if (!item) return false;
        if (selectedYear !== "all" && String(item.year || "") !== selectedYear) return false;
        return true;
      })
      .slice()
      .sort((a, b) => String(b.date || b.createdAt || "").localeCompare(String(a.date || a.createdAt || "")));
  }, [list, selectedYear]);

  const categoryCounts = useMemo(() => {
    const counts = { all: yearFiltered.length, result: 0, sports: 0, competition: 0, other: 0 };
    yearFiltered.forEach(item => {
      const cat = item.category || "other";
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [yearFiltered]);

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return yearFiltered.filter(item => {
      if (selectedCategory !== "all" && (item.category || "other") !== selectedCategory) return false;
      if (q) {
        const hay = `${item.title || ""} ${item.awardLevel || ""} ${item.description || ""} ${getCatLabel(item.category, lang)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [yearFiltered, selectedCategory, search, lang]);

  const galleryPhotos = useMemo(() => {
    const items = [];
    visibleItems.forEach(ach => {
      const photos = Array.isArray(ach.photos) ? ach.photos : [];
      photos.forEach((ph, photoIdx) => {
        items.push({
          key: `${ach.id}-${ph.id || photoIdx}`,
          ach,
          photo: ph,
          photoIdx,
        });
      });
    });
    return items;
  }, [visibleItems]);

  return (
    <section className="section">
      <div className="cls-sec-head">
        <div className="sec-head">
          <h2>{L("আমাদের অর্জনসমূহ", "Our Achievements")}</h2>
          <p>
            {L(
              "প্রথমে সাল ও বিভাগ নির্বাচন করে রেজাল্ট, খেলাধুলা ও বিভিন্ন প্রতিযোগিতার বিস্তারিত ও ছবির গ্যালারি দেখুন",
              "Select a year and category to explore academic results, sports, competitions, and photo gallery"
            )}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {canManage && typeof onOpenConsoleAchievements === "function" && (
            <button type="button" className="btn btn-brand btn-sm" onClick={onOpenConsoleAchievements}>
              + {L("অর্জন যুক্ত করুন", "Add Achievement")}
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBackHome}>
            ← {L("হোমপেজে ফিরুন", "Back to Home")}
          </button>
        </div>
      </div>

      {/* ধাপ ১: সাল ও বিভাগ নির্বাচন */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
          <div>
            <label htmlFor="ach-pub-year" style={{ marginBottom: 4 }}>
              {L("১. সাল নির্বাচন করুন", "1. Select Year")}
            </label>
            <div className="ach-year-bar" ref={achYearBarRef}>
              {yearOptions.map(y => (
                <button
                  key={y}
                  type="button"
                  className={`edu-filter-btn${selectedYear === y ? " on" : ""}`}
                  onClick={() => setSelectedYear(y)}
                >
                  {fmtYear(y, lang)}
                </button>
              ))}
              <button
                type="button"
                className={`edu-filter-btn${selectedYear === "all" ? " on" : ""}`}
                onClick={() => setSelectedYear("all")}
              >
                {L("সকল সাল", "All Years")}
              </button>
            </div>
          </div>

          <div style={{ minWidth: 220, flex: "0 1 280px" }}>
            <label htmlFor="ach-pub-search">{L("খুঁজুন", "Search")}</label>
            <input
              id="ach-pub-search"
              type="search"
              placeholder={L("অর্জন, খেলা বা প্রতিযোগিতা খুঁজুন…", "Search results, sports, awards…")}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div style={{ borderTop: "1px solid var(--line)", paddingTop: 12 }}>
          <label style={{ marginBottom: 6 }}>
            {L("২. অর্জনের ধরন / বিভাগ", "2. Achievement Category")}
          </label>
          <div className="edu-filter-bar" ref={achCatBarRef} style={{ paddingBottom: 4, marginBottom: 0 }}>
            <button
              type="button"
              className={`edu-filter-btn${selectedCategory === "all" ? " on" : ""}`}
              onClick={() => setSelectedCategory("all")}
            >
              {L(`সব অর্জন (${fmtNum(categoryCounts.all, lang)})`, `All (${categoryCounts.all})`)}
            </button>
            {ACHIEVEMENT_CATEGORIES.map(c => (
              <button
                key={c.id}
                type="button"
                className={`edu-filter-btn${selectedCategory === c.id ? " on" : ""}`}
                onClick={() => setSelectedCategory(c.id)}
              >
                {lang === "en" ? c.en : c.bn} ({fmtNum(categoryCounts[c.id] || 0, lang)})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* অর্জনসমূহের বিস্তারিত তালিকা */}
      {visibleItems.length === 0 ? (
        <div className="card empty">
          <b>
            {selectedYear === "all"
              ? L("কোনো অর্জন এখনো প্রকাশ করা হয়নি", "No achievements published yet")
              : L(`${fmtYear(selectedYear, lang)} সালের কোনো অর্জন পাওয়া যায়নি`, `No achievements found for ${selectedYear}`)}
          </b>
          {canManage
            ? L("উপরের “+ অর্জন যুক্ত করুন” বাটনে ক্লিক করে কনসোল থেকে অর্জন ও ছবি প্রকাশ করুন।", "Click '+ Add Achievement' above to publish achievements and photos from the Console.")
            : L("প্রতিষ্ঠান কর্তৃপক্ষ অর্জনসমূহ যুক্ত করলে এখানে বিস্তারিত ও ছবি দেখা যাবে।", "Published achievements and photos will appear here.")}
        </div>
      ) : (
        <>
          <div className="ach-list">
            {visibleItems.map(item => {
              const photos = Array.isArray(item.photos) ? item.photos : [];
              const shownThumbs = photos.slice(0, 4);
              const extraCount = photos.length - shownThumbs.length;
              return (
                <article className="card ach-card" key={item.id}>
                  <div className="ach-card-body">
                    <div className="circular-meta" style={{ marginTop: 0, marginBottom: 6 }}>
                      <span>{fmtYear(item.year, lang)}</span>
                      <span>·</span>
                      <span>{getCatLabel(item.category, lang)}</span>
                      {item.awardLevel && <><span>·</span><span>{item.awardLevel}</span></>}
                      {item.date && <><span>·</span><span>{fmtDate(item.date, lang)}</span></>}
                      {photos.length > 0 && (
                        <>
                          <span>·</span>
                          <span>{L(`${fmtNum(photos.length, lang)}টি ছবি`, `${photos.length} photos`)}</span>
                        </>
                      )}
                    </div>

                    <h3 className="ach-card-title">{item.title}</h3>

                    {item.description && (
                      <p className="ach-card-desc">{item.description}</p>
                    )}

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                      <button
                        type="button"
                        className="btn btn-brand btn-sm"
                        onClick={() => setLightboxState({ item, photoIdx: 0 })}
                      >
                        {photos.length > 0
                          ? L("বিস্তারিত ও ছবি গ্যালারি দেখুন", "View Details & Photo Gallery")
                          : L("বিস্তারিত দেখুন", "View Details")}
                      </button>
                      {safeLinkUrl(item.linkUrl) && (
                        <a
                          href={safeLinkUrl(item.linkUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-ghost btn-sm"
                          style={{ textDecoration: "none" }}
                        >
                          🔗 {L("বিস্তারিত লিংক ↗", "Open Link ↗")}
                        </a>
                      )}
                    </div>
                  </div>

                  {shownThumbs.length > 0 && (
                    <div className={`ach-card-media ach-media-count-${shownThumbs.length}`}>
                      {shownThumbs.map((ph, pIdx) => (
                        <div className="ach-thumb-wrap" key={ph.id || pIdx}>
                          <AchievementPhotoThumb
                            photo={ph}
                            alt={ph.caption || `${item.title} ${pIdx + 1}`}
                            className="ach-thumb-btn"
                            onClick={() => setLightboxState({ item, photoIdx: pIdx })}
                          />
                          {pIdx === shownThumbs.length - 1 && extraCount > 0 && (
                            <button
                              type="button"
                              className="ach-more-overlay"
                              onClick={() => setLightboxState({ item, photoIdx: pIdx })}
                            >
                              +{fmtNum(extraCount, lang)} {L("আরও", "more")}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* সম্পূর্ণ ছবির গ্যালারি (নির্বাচিত সাল ও বিভাগের সব ছবি একসাথে) */}
          {galleryPhotos.length > 0 && (
            <div style={{ marginTop: 26 }}>
              <div className="sec-head" style={{ marginBottom: 12 }}>
                <h2 style={{ fontSize: 21 }}>
                  {selectedYear === "all"
                    ? L("অর্জনসমূহের ছবির গ্যালারি", "Achievements Photo Gallery")
                    : L(`${fmtYear(selectedYear, lang)} সালের অর্জনসমূহের ছবির গ্যালারি`, `Achievements Photo Gallery (${selectedYear})`)}
                </h2>
                <p>
                  {L(`মোট ${fmtNum(galleryPhotos.length, lang)}টি ছবি — বড় করে দেখতে ছবিতে ক্লিক করুন`, `${galleryPhotos.length} photos — click any photo to enlarge`)}
                </p>
              </div>
              <div className="ach-gallery-grid">
                {galleryPhotos.map(({ key, ach, photo, photoIdx }) => (
                  <figure className="ach-gallery-item" key={key}>
                    <AchievementPhotoThumb
                      photo={photo}
                      alt={photo.caption || ach.title}
                      className="ach-gallery-btn"
                      onClick={() => setLightboxState({ item: ach, photoIdx })}
                    />
                    <figcaption className="ach-gallery-cap">
                      <b>{photo.caption || ach.title}</b>
                      <span>
                        {fmtYear(ach.year, lang)} · {getCatLabel(ach.category, lang)}
                      </span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <AchievementLightboxModal
        item={lightboxState?.item || null}
        initialPhotoIdx={lightboxState?.photoIdx || 0}
        onClose={() => setLightboxState(null)}
      />
    </section>
  );
}

/* ================================================================
   অ্যাডমিন / শিক্ষক কনসোল — আমাদের অর্জনসমূহ ব্যবস্থাপনা ও গ্যালারি আপলোড
================================================================ */
export default function AchievementsModule({
  data,
  setData,
  user,
  authToken,
  isStudent,
  canEdit = true,
  canDelete = true,
  activeYear,
  availableYears,
  toast,
}) {
  const { lang, L } = useLang();
  const allowEdit = !isStudent && canEdit;
  const allowDelete = !isStudent && canDelete;
  const list = Array.isArray(data?.achievements) ? data.achievements : [];

  const yearOptions = useMemo(() => {
    const set = new Set((availableYears || []).map(String));
    if (activeYear) set.add(String(activeYear));
    list.forEach(item => {
      if (item?.year) set.add(String(item.year));
    });
    return Array.from(set).filter(Boolean).sort((a, b) => Number(a) - Number(b));
  }, [availableYears, activeYear, list]);

  const [editingId, setEditingId] = useState("");
  const [formYear, setFormYear] = useState(() => String(activeYear || yearOptions[0] || "2026"));
  const [formCategory, setFormCategory] = useState("result");
  const [formTitle, setFormTitle] = useState("");
  const [formAwardLevel, setFormAwardLevel] = useState("");
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formDescription, setFormDescription] = useState("");
  const [formLinkUrl, setFormLinkUrl] = useState("");
  const [draftPhotos, setDraftPhotos] = useState([]);
  const [uploading, setUploading] = useState(false);

  const [filterYear, setFilterYear] = useState("all");
  const [filterCat, setFilterCat] = useState("all");
  const [search, setSearch] = useState("");
  const [lightboxState, setLightboxState] = useState(null);

  useEffect(() => {
    if (activeYear && !editingId) {
      setFormYear(String(activeYear));
    }
  }, [activeYear, editingId]);

  const resetForm = () => {
    setEditingId("");
    setFormYear(String(activeYear || yearOptions[0] || "2026"));
    setFormCategory("result");
    setFormTitle("");
    setFormAwardLevel("");
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormDescription("");
    setFormLinkUrl("");
    setDraftPhotos([]);
  };

  const handleFilesSelect = async e => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    if (draftPhotos.length + files.length > 12) {
      toast(L("একটি অর্জনের জন্য সর্বোচ্চ ১২টি ছবি যুক্ত করা যাবে", "Maximum 12 photos per achievement"), true);
      return;
    }

    const added = [];
    for (const file of files) {
      const check = detectImageFile(file);
      if (!check.ok) {
        toast(L(`"${file.name}" সঠিক ছবি নয় (JPG, PNG, WebP বা GIF দিন)`, `"${file.name}" must be JPG, PNG, WebP or GIF`), true);
        continue;
      }
      if (file.size > 15 * 1024 * 1024) {
        toast(L(`"${file.name}" ১৫ মেগাবাইটের বেশি হতে পারবে না`, `"${file.name}" must be under 15 MB`), true);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        added.push({
          id: makePhotoId(),
          fileName: file.name,
          mimeType: check.mimeType,
          fileSize: file.size,
          caption: "",
          fileDataUrl: dataUrl,
          fileUrl: "",
          storagePath: "",
        });
      } catch {
        toast(L(`"${file.name}" পড়া যায়নি`, `Failed to read "${file.name}"`), true);
      }
    }
    if (added.length) {
      setDraftPhotos(prev => [...prev, ...added]);
    }
  };

  const handleStartEdit = item => {
    if (!allowEdit || !item) return;
    setEditingId(item.id);
    setFormYear(String(item.year || activeYear || "2026"));
    setFormCategory(item.category || "result");
    setFormTitle(item.title || "");
    setFormAwardLevel(item.awardLevel || "");
    setFormDate(item.date || new Date().toISOString().slice(0, 10));
    setFormDescription(item.description || "");
    setFormLinkUrl(item.linkUrl || "");
    setDraftPhotos(Array.isArray(item.photos) ? item.photos.map(p => ({ ...p })) : []);
    try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { try { window.scrollTo(0, 0); } catch {} }
  };

  const handleSave = async e => {
    e.preventDefault();
    if (!allowEdit) return;
    const cleanTitle = formTitle.trim();
    const cleanDesc = formDescription.trim();
    const rawLink = formLinkUrl.trim();
    const cleanLink = rawLink ? safeLinkUrl(rawLink) : "";
    if (!cleanTitle) {
      toast(L("অর্জনের শিরোনাম লিখুন", "Enter achievement title"), true);
      return;
    }
    if (rawLink && !cleanLink) {
      toast(L("সঠিক লিংক দিন (http:// বা https:// দিয়ে শুরু হতে হবে)", "Please enter a valid link starting with http:// or https://"), true);
      return;
    }
    if (!cleanDesc && draftPhotos.length === 0 && !cleanLink) {
      toast(L("বিস্তারিত বিবরণ লিখুন অথবা কমপক্ষে একটি ছবি/লিংক যুক্ত করুন", "Enter description or add at least one photo/link"), true);
      return;
    }

    setUploading(true);
    try {
      const processedPhotos = [];
      let cloudFailed = 0;

      for (const ph of draftPhotos) {
        if (ph.fileUrl && !ph.fileDataUrl) {
          processedPhotos.push({
            id: ph.id || makePhotoId(),
            fileName: ph.fileName || "",
            mimeType: ph.mimeType || "image/jpeg",
            fileSize: ph.fileSize || 0,
            caption: String(ph.caption || "").trim(),
            fileUrl: ph.fileUrl,
            storagePath: ph.storagePath || "",
            fileDataUrl: "",
          });
          continue;
        }

        const photoId = ph.id || makePhotoId();
        let fileUrl = ph.fileUrl || "";
        let storagePath = ph.storagePath || "";
        const rawData = ph.fileDataUrl || "";

        if (rawData && authToken && !fileUrl) {
          try {
            const resp = await fetch("/api/media/upload", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: "Bearer " + authToken,
              },
              body: JSON.stringify({
                base64Data: rawData,
                mimeType: ph.mimeType || "image/jpeg",
                title: ph.caption ? `${cleanTitle} - ${ph.caption}` : cleanTitle,
                category: "অর্জনসমূহ",
                description: cleanDesc,
                saveToGallery: false,
              }),
            });
            const json = await resp.json().catch(() => null);
            if (resp.ok && json?.ok && json?.item?.fileUrl) {
              fileUrl = json.item.fileUrl;
              storagePath = json.item.storagePath || "";
            } else {
              cloudFailed += 1;
            }
          } catch {
            cloudFailed += 1;
          }
        }

        if (rawData) {
          await saveAchPhotoToIdb(photoId, rawData);
        }

        processedPhotos.push({
          id: photoId,
          fileName: ph.fileName || "",
          mimeType: ph.mimeType || "image/jpeg",
          fileSize: ph.fileSize || 0,
          caption: String(ph.caption || "").trim(),
          fileUrl,
          storagePath,
          fileDataUrl: !fileUrl && rawData && rawData.length <= 750000 ? rawData : "",
          hasAttachment: Boolean(fileUrl || rawData),
        });
      }

      const achId = editingId || makeAchievementId();
      const record = {
        id: achId,
        year: String(formYear || activeYear || "2026"),
        category: formCategory || "result",
        title: cleanTitle,
        awardLevel: formAwardLevel.trim(),
        date: formDate || new Date().toISOString().slice(0, 10),
        description: cleanDesc,
        ...(cleanLink ? { linkUrl: cleanLink } : {}),
        photos: processedPhotos,
        uploadedBy: user?.name || L("অ্যাডমিন", "Admin"),
        createdAt: editingId
          ? (list.find(x => x.id === editingId)?.createdAt || new Date().toISOString())
          : new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setData(prev => {
        const cur = Array.isArray(prev.achievements) ? prev.achievements : [];
        const next = editingId
          ? cur.map(x => (x.id === editingId ? record : x))
          : [record, ...cur];
        return { ...prev, achievements: next };
      });

      resetForm();
      if (cloudFailed > 0) {
        toast(L("অর্জন সংরক্ষিত হয়েছে (কিছু ছবি স্থানীয়ভাবে সেভ হয়েছে)", "Achievement saved (some photos cached locally)"));
      } else {
        toast(editingId
          ? L("অর্জনের তথ্য সফলভাবে আপডেট হয়েছে", "Achievement updated successfully")
          : L("অর্জন ও ছবির গ্যালারি সফলভাবে প্রকাশ হয়েছে", "Achievement and photo gallery published"));
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async item => {
    if (!allowDelete || !item) return;
    const photos = Array.isArray(item.photos) ? item.photos : [];
    for (const ph of photos) {
      if (ph?.id) await removeAchPhotoFromIdb(ph.id);
    }
    setData(prev => ({
      ...prev,
      achievements: (Array.isArray(prev.achievements) ? prev.achievements : []).filter(x => x.id !== item.id),
    }));
    if (editingId === item.id) resetForm();
    toast(L("অর্জন মুছে ফেলা হয়েছে", "Achievement deleted"));
  };

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list
      .filter(item => {
        if (!item) return false;
        if (filterYear !== "all" && String(item.year || "") !== filterYear) return false;
        if (filterCat !== "all" && (item.category || "other") !== filterCat) return false;
        if (q) {
          const hay = `${item.title || ""} ${item.awardLevel || ""} ${item.description || ""} ${getCatLabel(item.category, lang)}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .slice()
      .sort((a, b) => String(b.date || b.createdAt || "").localeCompare(String(a.date || a.createdAt || "")));
  }, [list, filterYear, filterCat, search, lang]);

  return (
    <div>
      <h1>{L("আমাদের অর্জনসমূহ", "Achievements Management")}</h1>

      {allowEdit && (
        <div className="card" style={{ marginBottom: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>
              {editingId
                ? L("অর্জনের তথ্য সম্পাদনা করুন", "Edit Achievement")
                : L("নতুন অর্জন ও গ্যালারি যোগ করুন", "Add New Achievement & Gallery")}
            </h3>
            {editingId && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetForm}>
                {L("সম্পাদনা বাতিল", "Cancel Edit")}
              </button>
            )}
          </div>

          <form onSubmit={handleSave} className="form-grid">
            <div>
              <label htmlFor="ach-form-year">{L("১. সাল *", "1. Year *")}</label>
              <select id="ach-form-year" value={formYear} onChange={e => setFormYear(e.target.value)} required>
                {yearOptions.map(y => (
                  <option key={y} value={y}>{fmtYear(y, lang)}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ach-form-cat">{L("২. অর্জনের ধরন / বিভাগ *", "2. Category *")}</label>
              <select id="ach-form-cat" value={formCategory} onChange={e => setFormCategory(e.target.value)}>
                {ACHIEVEMENT_CATEGORIES.map(c => (
                  <option key={c.id} value={c.id}>{lang === "en" ? c.en : c.bn}</option>
                ))}
              </select>
            </div>

            <div className="full">
              <label htmlFor="ach-form-title">{L("৩. অর্জনের শিরোনাম *", "3. Achievement Title *")}</label>
              <input
                id="ach-form-title"
                type="text"
                value={formTitle}
                onChange={e => setFormTitle(e.target.value)}
                placeholder={L("যেমন: আন্তঃস্কুল ফুটবল টুর্নামেন্ট ২০২৬ চ্যাম্পিয়ন / এসএসসি শতভাগ পাশ", "e.g., Inter-School Football Champion 2026 / 100% SSC Pass Rate")}
                required
              />
            </div>

            <div>
              <label htmlFor="ach-form-award">{L("৪. অবস্থান / মূল কৃতিত্ব (ঐচ্ছিক)", "4. Rank / Highlight (Optional)")}</label>
              <input
                id="ach-form-award"
                type="text"
                value={formAwardLevel}
                onChange={e => setFormAwardLevel(e.target.value)}
                placeholder={L("যেমন: জেলা পর্যায়ে ১ম স্থান / জিপিএ-৫ প্রাপ্ত ২২ জন", "e.g., 1st Place (District) / 22 GPA-5 Achievers")}
              />
            </div>

            <div>
              <label htmlFor="ach-form-date">{L("৫. তারিখ *", "5. Date *")}</label>
              <input id="ach-form-date" type="date" value={formDate} onChange={e => setFormDate(e.target.value)} required />
            </div>

            <div className="full">
              <label htmlFor="ach-form-desc">{L("৬. লিখিত বিস্তারিত বিবরণ *", "6. Detailed Description *")}</label>
              <textarea
                id="ach-form-desc"
                rows={4}
                value={formDescription}
                onChange={e => setFormDescription(e.target.value)}
                placeholder={L("প্রতিযোগিতা, খেলা বা পরীক্ষার ফলাফলের বিস্তারিত বর্ণনা, অংশগ্রহণকারী শিক্ষার্থী ও অর্জনের বিবরণ লিখুন…", "Write full details about the achievement, participating students, event, or results…")}
              />
            </div>

            <div className="full">
              <label htmlFor="ach-form-link">{L("৭. সংশ্লিষ্ট লিংক (ঐচ্ছিক)", "7. Related Link URL (Optional)")}</label>
              <input
                id="ach-form-link"
                type="url"
                value={formLinkUrl}
                onChange={e => setFormLinkUrl(e.target.value)}
                placeholder="https://... (বিস্তারিত প্রতিবেদন, ভিডিও বা অ্যালবামের লিংক)"
              />
            </div>

            <div className="full">
              <label htmlFor="ach-form-files">{L("৮. অর্জনের ছবিসমূহ (একাধিক JPG/PNG ছবি যুক্ত করা যাবে)", "8. Achievement Photos (Multiple JPG/PNG supported)")}</label>
              <input
                id="ach-form-files"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={handleFilesSelect}
              />

              {draftPhotos.length > 0 && (
                <div className="ach-draft-grid">
                  {draftPhotos.map((ph, idx) => (
                    <div className="ach-draft-card" key={ph.id || idx}>
                      <div className="ach-draft-img-box">
                        <AchievementPhotoThumb
                          photo={ph}
                          alt={ph.caption || ph.fileName || `Photo ${idx + 1}`}
                          className="ach-draft-img-btn"
                          onClick={() => {}}
                        />
                      </div>
                      <input
                        type="text"
                        value={ph.caption || ""}
                        placeholder={L("ছবির ক্যাপশন (ঐচ্ছিক)", "Photo caption (optional)")}
                        onChange={ev => {
                          const val = ev.target.value;
                          setDraftPhotos(prev => prev.map((x, i) => (i === idx ? { ...x, caption: val } : x)));
                        }}
                      />
                      <button
                        type="button"
                        className="mini-btn red"
                        onClick={() => setDraftPhotos(prev => prev.filter((_, i) => i !== idx))}
                      >
                        {L("সরান", "Remove")}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="full" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <button type="submit" className="btn btn-brand" disabled={uploading}>
                {uploading
                  ? L("প্রকাশ হচ্ছে...", "Publishing...")
                  : editingId
                  ? L("পরিবর্তন সংরক্ষণ করুন", "Save Changes")
                  : L("+ অর্জন প্রকাশ করুন", "+ Publish Achievement")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* প্রকাশিত অর্জনসমূহের তালিকা */}
      <div className="toolbar" style={{ marginBottom: 12 }}>
        <select style={{ maxWidth: 150 }} value={filterYear} onChange={e => setFilterYear(e.target.value)}>
          <option value="all">{L("সকল সাল", "All Years")}</option>
          {yearOptions.map(y => <option key={y} value={y}>{fmtYear(y, lang)}</option>)}
        </select>
        <select style={{ maxWidth: 215 }} value={filterCat} onChange={e => setFilterCat(e.target.value)}>
          <option value="all">{L("সকল বিভাগ", "All Categories")}</option>
          {ACHIEVEMENT_CATEGORIES.map(c => (
            <option key={c.id} value={c.id}>{lang === "en" ? c.en : c.bn}</option>
          ))}
        </select>
        <input
          type="search"
          placeholder={L("শিরোনাম বা বিবরণ খুঁজুন…", "Search title or details…")}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <span className="sp"></span>
        <span style={{ fontSize: 13.5, color: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>
          {L(`মোট ${fmtNum(filteredList.length, lang)}টি অর্জন`, `Total: ${filteredList.length}`)}
        </span>
      </div>

      {filteredList.length === 0 ? (
        <div className="card empty">
          <b>{L("কোনো অর্জন পাওয়া যায়নি", "No achievements found")}</b>
          {L("উপরের ফর্ম থেকে সাল, বিভাগ, লিখিত বিস্তারিত ও ছবি যুক্ত করে প্রকাশ করুন।", "Use the form above to publish achievements with photos and details.")}
        </div>
      ) : (
        <div className="ach-list">
          {filteredList.map(item => {
            const photos = Array.isArray(item.photos) ? item.photos : [];
            return (
              <div className="card ach-card" key={item.id}>
                <div className="ach-card-body">
                  <div className="circular-meta" style={{ marginTop: 0, marginBottom: 6 }}>
                    <span>{fmtYear(item.year, lang)}</span>
                    <span>·</span>
                    <span>{getCatLabel(item.category, lang)}</span>
                    {item.awardLevel && <><span>·</span><span>{item.awardLevel}</span></>}
                    {item.date && <><span>·</span><span>{fmtDate(item.date, lang)}</span></>}
                    <span>·</span>
                    <span>{L(`${fmtNum(photos.length, lang)}টি ছবি`, `${photos.length} photos`)}</span>
                  </div>
                  <h3 className="ach-card-title">{item.title}</h3>
                  {item.description && <p className="ach-card-desc">{item.description}</p>}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
                    <EditHistoryBadge
                      collectionKey="achievements"
                      recordId={item.id}
                      label={item.title}
                    />
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={() => setLightboxState({ item, photoIdx: 0 })}
                    >
                      {L("দেখুন", "View")}
                    </button>
                    {safeLinkUrl(item.linkUrl) && (
                      <a
                        href={safeLinkUrl(item.linkUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mini-btn"
                        style={{ textDecoration: "none" }}
                      >
                        🔗 {L("লিংক ↗", "Link ↗")}
                      </a>
                    )}
                    {allowEdit && (
                      <button type="button" className="mini-btn" onClick={() => handleStartEdit(item)}>
                        {L("সম্পাদনা", "Edit")}
                      </button>
                    )}
                    {allowDelete && (
                      <button type="button" className="mini-btn red" onClick={() => handleDelete(item)}>
                        {L("মুছুন", "Delete")}
                      </button>
                    )}
                  </div>
                </div>

                {photos.length > 0 && (
                  <div className={`ach-card-media ach-media-count-${Math.min(photos.length, 4)}`}>
                    {photos.slice(0, 4).map((ph, idx) => (
                      <div className="ach-thumb-wrap" key={ph.id || idx}>
                        <AchievementPhotoThumb
                          photo={ph}
                          alt={ph.caption || item.title}
                          className="ach-thumb-btn"
                          onClick={() => setLightboxState({ item, photoIdx: idx })}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <AchievementLightboxModal
        item={lightboxState?.item || null}
        initialPhotoIdx={lightboxState?.photoIdx || 0}
        onClose={() => setLightboxState(null)}
      />
    </div>
  );
}
