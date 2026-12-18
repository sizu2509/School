// Client-side Bangladesh Birth Certificate OCR with watermark seal removal & bilingual column parser

function loadImageElement(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image for OCR"));
    img.src = dataUrl;
  });
}

async function preprocessBirthCertCanvas(dataUrl, opts = {}) {
  const lumCutoff = typeof opts.lumCutoff === "number" ? opts.lumCutoff : 148;
  const satCutoff = typeof opts.satCutoff === "number" ? opts.satCutoff : 48;
  const img = await loadImageElement(dataUrl);
  const w0 = img.naturalWidth || img.width || 1;
  const h0 = img.naturalHeight || img.height || 1;
  const scale = w0 < 1300 ? 2 : 1;
  const w = Math.max(1, Math.round(w0 * scale));
  const h = Math.max(1, Math.round(h0 * scale));

  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const px = imgData.data;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum < lumCutoff && sat < satCutoff) {
      const v = lum < 92 ? 0 : Math.min(255, Math.round((lum - 82) * 3));
      px[i] = v;
      px[i + 1] = v;
      px[i + 2] = v;
      px[i + 3] = 255;
    } else {
      px[i] = 255;
      px[i + 1] = 255;
      px[i + 2] = 255;
      px[i + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return {
    cleanDataUrl: cv.toDataURL("image/png"),
    width: w,
    height: h,
  };
}

function cleanFieldVal(s) {
  return String(s || "")
    .normalize("NFC")
    .replace(/^[:;ঃ\-–—.\s|]+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isCertFooterLine(text) {
  return /(Seals?\s*[&|8]?\s*Signature|Seal\s+and\s+Signature|Assistant\s+to\s+Registrar|\bRegistrar\b|Preparation,\s*Verifi|please\s+scan|scan\s+the\s+QR|\bQR\s*Code\b|bdris\.gov|br\.lgd\.gov|সীল\s*ও\s*স্বাক্ষর|সহকারী\s*নিবন্ধক|নিবন্ধকের\s*স্বাক্ষর|প্রস্তুত,\s*যাচাই)/i.test(
    String(text || "")
  );
}

function stripCertFooterTail(text) {
  return String(text || "")
    .replace(
      /\s*[|]?\s*(Seals?\s*[&|8]?\s*Signature|Seal\s+and\s+Signature|Assistant\s+to\s+Registrar|\bRegistrar\s+please\s+scan|\bRegistrar\s*\(|Preparation,\s*Verifi|please\s+scan\s+(the\s+)?QR|সীল\s*ও\s*স্বাক্ষর|সহকারী\s*নিবন্ধক|নিবন্ধকের\s*স্বাক্ষর|প্রস্তুত,\s*যাচাই).*$/i,
      ""
    )
    .replace(/\s*\|\s*$/, "")
    .replace(/(,\s*){2,}/g, ", ")
    .replace(/\s+,/g, ",")
    .replace(/\s+/g, " ")
    .trim();
}

function groupWordsToLineObjs(wordList) {
  const sorted = [...wordList].sort(
    (a, b) => a.bbox.y0 - b.bbox.y0 || a.bbox.x0 - b.bbox.x0
  );
  const lines = [];
  for (const w of sorted) {
    const cy = (w.bbox.y0 + w.bbox.y1) / 2;
    const h = Math.max(8, w.bbox.y1 - w.bbox.y0);
    let line = lines.find((l) => Math.abs(l.cy - cy) <= Math.max(10, h * 0.65));
    if (!line) {
      line = { cy, words: [] };
      lines.push(line);
    }
    line.words.push(w);
    line.cy =
      line.words.reduce((sum, x) => sum + (x.bbox.y0 + x.bbox.y1) / 2, 0) /
      line.words.length;
  }
  return lines
    .sort((a, b) => a.cy - b.cy)
    .map((l) => {
      const y0 = Math.min(...l.words.map((w) => w.bbox.y0));
      const y1 = Math.max(...l.words.map((w) => w.bbox.y1));
      const text = l.words
        .sort((a, b) => a.bbox.x0 - b.bbox.x0)
        .map((w) => String(w.text || "").normalize("NFC").trim())
        .filter(Boolean)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      return { text, y0, y1, h: Math.max(8, y1 - y0) };
    })
    .filter((l) => Boolean(l.text));
}

export function parseBangladeshBirthCertFromBlocks(blocks, imgWidth) {
  const words = [];
  for (const blk of blocks || []) {
    for (const para of blk.paragraphs || []) {
      for (const ln of para.lines || []) {
        for (const wd of ln.words || []) {
          if (wd && wd.bbox && String(wd.text || "").trim()) {
            words.push({
              ...wd,
              text: String(wd.text).normalize("NFC").trim(),
            });
          }
        }
      }
    }
  }
  if (!words.length) return {};

  const enAnchors = words.filter(
    (w) =>
      /^(Name|Mother|Father|Permanent)($|[:;.\-–—|])/i.test(w.text) &&
      w.bbox.x0 > imgWidth * 0.34 &&
      w.bbox.x0 < imgWidth * 0.74
  );
  const splitX = enAnchors.length
    ? Math.min(...enAnchors.map((w) => w.bbox.x0)) - 10
    : Math.round(imgWidth * 0.48);

  const bodyAnchors = words.filter((w) => /^(নাম|Name)($|[:;ঃ.\-–—|])/i.test(w.text));
  const bodyStartY = bodyAnchors.length
    ? Math.min(...bodyAnchors.map((w) => w.bbox.y0)) - 14
    : 0;

  const headerLines = groupWordsToLineObjs(
    words.filter((w) => w.bbox.y1 <= bodyStartY + 14)
  ).map((l) => l.text);
  const leftLineObjs = groupWordsToLineObjs(
    words.filter((w) => w.bbox.y0 >= bodyStartY && w.bbox.x0 < splitX)
  );
  const rightLineObjs = groupWordsToLineObjs(
    words.filter((w) => w.bbox.y0 >= bodyStartY && w.bbox.x0 >= splitX)
  );

  const headerText = headerLines.join("\n");

  // Date of Birth (prefer line containing Date of Birth / জন্ম তারিখ)
  const dobLine =
    headerLines.find((l) => /Date\s*of\s*Birth|জন্ম\s*তারিখ/i.test(l)) || headerText;
  const dobMatch =
    dobLine.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/) ||
    headerText.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
  const dobIso = dobMatch
    ? `${dobMatch[3]}-${dobMatch[2].padStart(2, "0")}-${dobMatch[1].padStart(2, "0")}`
    : "";
  const dobRaw = dobMatch
    ? `${dobMatch[1].padStart(2, "0")}/${dobMatch[2].padStart(2, "0")}/${dobMatch[3]}`
    : "";

  const sexMatch = headerText.match(/Sex\s*[:;\-]?\s*(Male|Female|Other|পুরুষ|মহিলা)/i);
  let gender = "";
  if (sexMatch) {
    const rawSex = sexMatch[1].toLowerCase();
    if (rawSex === "female" || rawSex === "মহিলা") gender = "Female";
    else if (rawSex === "male" || rawSex === "পুরুষ") gender = "Male";
    else gender = "Other";
  }

  let dobInWords = "";
  const inWordLine = headerLines.find((l) => /In\s*Word/i.test(l));
  if (inWordLine) {
    dobInWords = cleanFieldVal(inWordLine.replace(/.*In\s*Word/i, ""));
  }

  // Left Bengali column
  let nameBn = "";
  let motherNameBn = "";
  let motherNatBn = "";
  let fatherNameBn = "";
  let fatherNatBn = "";
  let birthPlaceBn = "";
  let permanentAddressBn = "";

  const isBnFieldHeader = (t) =>
    /^[:;\s|]*(নাম|মাতা|মাতার\s*জাত|পিতা|পিতার\s*জাত|জন্মস্থান|স্থায়ী)(?=$|[\s:;ঃ.\-–—|])/.test(t);

  for (let i = 0; i < leftLineObjs.length; i++) {
    const obj = leftLineObjs[i];
    const ln = obj.text;
    if (isCertFooterLine(ln) && !/স্থায়ী/.test(ln)) break;
    const takeLineOrNext = (strippedVal) => {
      if (strippedVal) return strippedVal;
      const nextObj = leftLineObjs[i + 1];
      if (
        nextObj &&
        !isBnFieldHeader(nextObj.text) &&
        !isCertFooterLine(nextObj.text) &&
        nextObj.y0 - obj.y1 <= Math.max(24, obj.h * 2)
      ) {
        return cleanFieldVal(nextObj.text);
      }
      return "";
    };
    if (!nameBn && /^[:;\s|]*নাম(?=$|[\s:;ঃ.\-–—|])/.test(ln)) {
      nameBn = takeLineOrNext(cleanFieldVal(ln.replace(/^[:;\s|]*নাম\s*[:;ঃ\-–—.]?/, "")));
    } else if (/মাতার\s*জাত/.test(ln)) {
      motherNatBn = cleanFieldVal(ln.replace(/.*মাতার\s*জাত[^\s:]*\s*[:;ঃ\-–—.]?/, ""));
    } else if (/পিতার\s*জাত/.test(ln)) {
      fatherNatBn = cleanFieldVal(ln.replace(/.*পিতার\s*জাত[^\s:]*\s*[:;ঃ\-–—.]?/, ""));
    } else if (!motherNameBn && /^[:;\s|]*মাতা(?=$|[\s:;ঃ.\-–—|])/.test(ln)) {
      motherNameBn = takeLineOrNext(cleanFieldVal(ln.replace(/^[:;\s|]*মাতা\s*[:;ঃ\-–—.]?/, "")));
    } else if (!fatherNameBn && /^[:;\s|]*পিতা(?=$|[\s:;ঃ.\-–—|])/.test(ln)) {
      fatherNameBn = takeLineOrNext(cleanFieldVal(ln.replace(/^[:;\s|]*পিতা\s*[:;ঃ\-–—.]?/, "")));
    } else if (!birthPlaceBn && /জন্মস্থান/.test(ln)) {
      birthPlaceBn = takeLineOrNext(cleanFieldVal(ln.replace(/.*জন্মস্থান\s*[:;ঃ\-–—.]?/, "")));
    } else if (/স্থায়ী\s*ঠিকানা|স্থায়ী/.test(ln)) {
      const rest = [
        stripCertFooterTail(cleanFieldVal(ln.replace(/.*স্থায়ী(\s*ঠিকানা)?\s*[:;ঃ\-–—.]?/, ""))),
      ];
      let prevObj = obj;
      for (let j = i + 1; j < leftLineObjs.length; j++) {
        const nextObj = leftLineObjs[j];
        if (isBnFieldHeader(nextObj.text)) break;
        if (nextObj.y0 - prevObj.y1 > Math.max(28, prevObj.h * 2.4)) break;
        const hadFooter = isCertFooterLine(nextObj.text);
        const sub = stripCertFooterTail(cleanFieldVal(nextObj.text));
        if (sub && !isCertFooterLine(sub)) rest.push(sub);
        if (hadFooter) break;
        prevObj = nextObj;
      }
      permanentAddressBn = stripCertFooterTail(
        rest
          .filter(Boolean)
          .join(" ")
          .replace(/^শগ্রাম\s*:/, "গ্রাম:")
      );
      break;
    }
  }

  // Right English column
  let nameEn = "";
  let motherNameEn = "";
  let motherNatEn = "";
  let fatherNameEn = "";
  let fatherNatEn = "";
  let birthPlaceEn = "";
  let permanentAddressEn = "";
  let seenMother = false;
  let seenFather = false;

  for (let i = 0; i < rightLineObjs.length; i++) {
    const obj = rightLineObjs[i];
    const ln = obj.text;
    if (isCertFooterLine(ln) && !/Permanent/i.test(ln)) break;
    if (!nameEn && /^Name\b/i.test(ln)) {
      nameEn = cleanFieldVal(ln.replace(/^Name\s*[:;\-]?/i, ""));
    } else if (!motherNameEn && /^Mother\b/i.test(ln)) {
      seenMother = true;
      motherNameEn = cleanFieldVal(ln.replace(/^Mother\s*[:;\-]?/i, ""));
    } else if (!fatherNameEn && /^Father\b/i.test(ln)) {
      seenFather = true;
      fatherNameEn = cleanFieldVal(ln.replace(/^Father\s*[:;\-]?/i, ""));
    } else if (/^Nationality\b/i.test(ln)) {
      const val = cleanFieldVal(ln.replace(/^Nationality\s*[:;\-]?/i, ""));
      if (seenFather && !fatherNatEn) fatherNatEn = val;
      else if (seenMother && !motherNatEn) motherNatEn = val;
    } else if (!birthPlaceEn && /Place\s*of\s*Birth/i.test(ln)) {
      birthPlaceEn = cleanFieldVal(ln.replace(/.*Place\s*of\s*Birth\s*[:;\-]?/i, ""));
    } else if (/Permanent/i.test(ln)) {
      const rest = [
        stripCertFooterTail(cleanFieldVal(ln.replace(/.*Permanent(\s*Address)?\s*[:;\-]?/i, ""))),
      ];
      let prevObj = obj;
      for (let j = i + 1; j < rightLineObjs.length; j++) {
        const nextObj = rightLineObjs[j];
        if (nextObj.y0 - prevObj.y1 > Math.max(28, prevObj.h * 2.4)) break;
        const hadFooter = isCertFooterLine(nextObj.text);
        const sub = stripCertFooterTail(
          cleanFieldVal(nextObj.text.replace(/^Address\s*[:;\-]?/i, ""))
        );
        if (sub && !isCertFooterLine(sub)) rest.push(sub);
        if (hadFooter) break;
        prevObj = nextObj;
      }
      permanentAddressEn = stripCertFooterTail(rest.filter(Boolean).join(" "));
      break;
    }
  }

  const joinNat = (bn, en) =>
    bn && en && bn.toLowerCase() !== en.toLowerCase() ? `${bn} (${en})` : bn || en || "";

  return {
    dob: dobIso || dobRaw,
    dobRaw,
    dobInWords,
    gender,
    nameBn,
    nameEn,
    motherNameBn,
    motherNameEn,
    motherNationality: joinNat(motherNatBn, motherNatEn),
    fatherNameBn,
    fatherNameEn,
    fatherNationality: joinNat(fatherNatBn, fatherNatEn),
    birthPlaceBn,
    birthPlaceEn,
    permanentAddressBn,
    permanentAddressEn,
  };
}

export async function scanBirthCertificateLocally(dataUrl) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("ben+eng");
  try {
    const pass1 = await preprocessBirthCertCanvas(dataUrl, { lumCutoff: 148, satCutoff: 48 });
    const res1 = await worker.recognize(pass1.cleanDataUrl, {}, { blocks: true });
    let fields = parseBangladeshBirthCertFromBlocks(res1?.data?.blocks, pass1.width);
    const countPopulated = (obj) =>
      Object.values(obj || {}).filter((v) => typeof v === "string" && v.trim().length > 0).length;

    if (countPopulated(fields) < 3 || !fields.nameBn) {
      const pass2 = await preprocessBirthCertCanvas(dataUrl, { lumCutoff: 162, satCutoff: 68 });
      const res2 = await worker.recognize(pass2.cleanDataUrl, {}, { blocks: true });
      const fields2 = parseBangladeshBirthCertFromBlocks(res2?.data?.blocks, pass2.width);
      const merged = { ...fields };
      for (const [k, v] of Object.entries(fields2 || {})) {
        if (!String(merged[k] || "").trim() && String(v || "").trim()) {
          merged[k] = v;
        }
      }
      fields = countPopulated(fields2) > countPopulated(fields) ? { ...merged, ...Object.fromEntries(Object.entries(fields2).filter(([, v]) => String(v || "").trim())) } : merged;
    }

    const ok = countPopulated(fields) >= 2 || Boolean(fields.nameBn || fields.nameEn || fields.dob);
    return { ok, fields };
  } finally {
    await worker.terminate().catch(() => {});
  }
}
