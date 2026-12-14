export const BULAN_LIST = [
  { key: "JANUARI", label: "Januari", short: "Jan" },
  { key: "FEBRUARI", label: "Februari", short: "Feb" },
  { key: "MARET", label: "Maret", short: "Mar" },
  { key: "APRIL", label: "April", short: "Apr" },
  { key: "MEI", label: "Mei", short: "Mei" },
  { key: "JUNI", label: "Juni", short: "Jun" },
  { key: "JULI", label: "Juli", short: "Jul" },
  { key: "AGUSTUS", label: "Agustus", short: "Agu" },
  { key: "SEPTEMBER", label: "September", short: "Sep" },
  { key: "OKTOBER", label: "Oktober", short: "Okt" },
  { key: "NOVEMBER", label: "November", short: "Nov" },
  { key: "DESEMBER", label: "Desember", short: "Des" },
];

export const WEEKS = ["M1", "M2", "M3", "M4"];

export function parseSlotArray(str) {
  if (!str) return [];
  const normalize = (arr) =>
    arr
      .map((s) =>
        typeof s === "string"
          ? s.trim().replace(/^PEBRUARI_/i, "FEBRUARI_")
          : s,
      )
      .filter(Boolean);
  if (Array.isArray(str)) return normalize(str);
  try {
    const parsed = JSON.parse(str);
    if (Array.isArray(parsed)) return normalize(parsed);
  } catch (e) {
    return normalize(str.split(","));
  }
  return [];
}

function parseLocalCalendarDate(val, endOfDay = false) {
  if (!val) return null;
  const clean = String(val).trim().slice(0, 10);
  const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    return new Date(
      Number(m[1]),
      Number(m[2]) - 1,
      Number(m[3]),
      endOfDay ? 23 : 0,
      endOfDay ? 59 : 0,
      endOfDay ? 59 : 0,
    );
  }
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

export function getSlotsFromDateRange(startStr, endStr) {
  const s = parseLocalCalendarDate(startStr, false);
  const e = parseLocalCalendarDate(endStr, true);
  if (!s || !e || e < s) return [];

  const weekToDayRange = {
    M1: [1, 7],
    M2: [8, 14],
    M3: [15, 21],
    M4: [22, 31],
  };

  const startYear = s.getFullYear();
  const endYear = Math.min(e.getFullYear(), startYear + 2);
  const matched = new Set();

  for (let yr = startYear; yr <= endYear; yr++) {
    BULAN_LIST.forEach((b, mIdx) => {
      // Clamp M4 end day to the real last day of the month so 30-day months and Feb never overflow into the next month.
      const lastDay = new Date(yr, mIdx + 1, 0).getDate();
      WEEKS.forEach((w) => {
        const [dStart, dEnd] = weekToDayRange[w] || [1, 7];
        const weekStart = new Date(yr, mIdx, Math.min(dStart, lastDay), 0, 0, 0);
        const weekEnd = new Date(yr, mIdx, Math.min(dEnd, lastDay), 23, 59, 59);
        if (weekEnd >= s && weekStart <= e) {
          matched.add(`${b.key}_${w}`);
        }
      });
    });
  }

  const slots = [];
  BULAN_LIST.forEach((b) => {
    WEEKS.forEach((w) => {
      const key = `${b.key}_${w}`;
      if (matched.has(key)) slots.push(key);
    });
  });
  return slots;
}

export function getTimelineRkSlots(tl) {
  if (!tl) return [];
  const parsed = parseSlotArray(tl.JadwalRk ?? tl.jadwal_rk);
  if (parsed && parsed.length > 0) return parsed;
  const start = tl.TanggalRkAwal ?? tl.tanggal_rk_awal;
  const end = tl.TanggalRkAkhir ?? tl.tanggal_rk_akhir;
  if (start && end) {
    return getSlotsFromDateRange(start, end);
  }
  return [];
}

export function getTimelineRSlots(tl) {
  if (!tl) return [];
  const parsed = parseSlotArray(tl.JadwalR ?? tl.jadwal_r);
  if (parsed && parsed.length > 0) return parsed;
  const start = tl.TanggalRAwal ?? tl.tanggal_r_awal;
  const end = tl.TanggalRAkhir ?? tl.tanggal_r_akhir;
  if (start && end) {
    return getSlotsFromDateRange(start, end);
  }
  return [];
}

export function summarizeSlots(slots) {
  if (!slots) return [];
  const list = Array.isArray(slots) ? slots : parseSlotArray(slots);
  if (!list || list.length === 0) return [];

  const monthWeeks = {};
  list.forEach((s) => {
    if (!s || typeof s !== "string" || !s.includes("_")) return;
    const [m, w] = s.split("_", 2);
    const mKey = m.toUpperCase() === "PEBRUARI" ? "FEBRUARI" : m.toUpperCase();
    const wNum = parseInt(w.replace(/\D/g, ""), 10);
    if (!isNaN(wNum) && wNum > 0) {
      if (!monthWeeks[mKey]) monthWeeks[mKey] = new Set();
      monthWeeks[mKey].add(wNum);
    }
  });

  const res = [];
  BULAN_LIST.forEach((b) => {
    const key = b.key;
    if (!monthWeeks[key] || monthWeeks[key].size === 0) return;
    const sortedWeeks = Array.from(monthWeeks[key]).sort((x, y) => x - y);

    const ranges = [];
    let start = sortedWeeks[0];
    let prev = sortedWeeks[0];
    for (let i = 1; i < sortedWeeks.length; i++) {
      const cur = sortedWeeks[i];
      if (cur === prev + 1) {
        prev = cur;
      } else {
        ranges.push(start === prev ? `M${start}` : `M${start}–M${prev}`);
        start = cur;
        prev = cur;
      }
    }
    ranges.push(start === prev ? `M${start}` : `M${start}–M${prev}`);

    res.push({
      key,
      text: `${key} (${ranges.join(", ")})`,
      title: `${b.label}: ` + sortedWeeks.map((w) => `Minggu ${w}`).join(", "),
    });
  });

  return res;
}

export function formatBytes(bytes) {
  if (!bytes || bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

export const TIMELINE_MAX_FILE_SIZE_MB = 10;
export const TIMELINE_MAX_FILE_SIZE_BYTES =
  TIMELINE_MAX_FILE_SIZE_MB * 1024 * 1024;
export const TIMELINE_ALLOWED_FILE_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".csv",
  ".txt",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".zip",
  ".rar",
];
export const TIMELINE_FILE_ACCEPT = TIMELINE_ALLOWED_FILE_EXTENSIONS.join(",");
export const TIMELINE_ALLOWED_FILE_TYPES_LABEL =
  "PDF, Word (.doc/.docx), Excel (.xls/.xlsx), PowerPoint (.ppt/.pptx), Gambar (.jpg/.jpeg/.png/.webp), CSV, TXT, Arsip (.zip/.rar)";
export const TIMELINE_MAX_LINK_URL_LENGTH = 500;

export function validateTimelineUploadFile(file) {
  if (!file) {
    return { valid: false, error: "Pilih berkas file terlebih dahulu." };
  }
  const fileName = String(file.name || "").trim();
  const dotIdx = fileName.lastIndexOf(".");
  const ext = dotIdx >= 0 ? fileName.slice(dotIdx).toLowerCase() : "";
  if (!TIMELINE_ALLOWED_FILE_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      error: `Format file "${ext || "tanpa ekstensi"}" tidak didukung. Gunakan: ${TIMELINE_ALLOWED_FILE_TYPES_LABEL}.`,
    };
  }
  if (
    typeof file.size === "number" &&
    file.size > TIMELINE_MAX_FILE_SIZE_BYTES
  ) {
    return {
      valid: false,
      error: `Ukuran file (${formatBytes(file.size)}) melebihi batas maksimal ${TIMELINE_MAX_FILE_SIZE_MB} MB.`,
    };
  }
  return { valid: true, error: "" };
}

export function validateTimelineLinkUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: "",
      fallbackName: "",
      error: "URL tautan bukti wajib diisi.",
    };
  }
  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      normalizedUrl: "",
      fallbackName: "",
      error: "URL tautan tidak boleh mengandung spasi.",
    };
  }
  if (trimmed.length > TIMELINE_MAX_LINK_URL_LENGTH) {
    return {
      valid: false,
      normalizedUrl: "",
      fallbackName: "",
      error: `URL tautan maksimal ${TIMELINE_MAX_LINK_URL_LENGTH} karakter.`,
    };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalizedUrl: "",
      fallbackName: "",
      error:
        "Format URL tidak valid. Gunakan awalan http:// atau https:// (contoh: https://drive.google.com/...).",
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      valid: false,
      normalizedUrl: "",
      fallbackName: "",
      error: "URL tautan bukti harus diawali http:// atau https://.",
    };
  }

  const host = parsed.hostname || "";
  if (!host || (!host.includes(".") && host.toLowerCase() !== "localhost")) {
    return {
      valid: false,
      normalizedUrl: "",
      fallbackName: "",
      error: "Nama host URL tidak valid. Pastikan alamat domain lengkap.",
    };
  }

  const normalizedUrl = parsed.toString();
  if (normalizedUrl.length > TIMELINE_MAX_LINK_URL_LENGTH) {
    return {
      valid: false,
      normalizedUrl: "",
      fallbackName: "",
      error: `URL tautan maksimal ${TIMELINE_MAX_LINK_URL_LENGTH} karakter.`,
    };
  }

  const cleanPath =
    parsed.pathname && parsed.pathname !== "/"
      ? parsed.pathname.replace(/\/+$/, "")
      : "";
  const fallbackName = (parsed.host + cleanPath).slice(0, 255);
  return { valid: true, normalizedUrl, fallbackName, error: "" };
}

export function isTimelineLinkRecord(file) {
  if (!file) return false;
  const fileType = String(file.FileType || file.file_type || "")
    .trim()
    .toLowerCase();
  const fileUrl = String(file.FileURL || file.file_url || "").trim();
  const filePath = String(file.File || file.file || "").trim();
  return (
    fileType === "link" ||
    /^https?:\/\//i.test(fileUrl) ||
    /^https?:\/\//i.test(filePath)
  );
}

export function resolveProkerFileUrl(file, apiBaseUrl = "") {
  if (!file) return null;
  const rawUrl = String(file.FileURL || file.file_url || "").trim();
  const rawFile = String(file.File || file.file || "").trim();
  const candidate = rawUrl || rawFile;
  if (!candidate) return null;
  if (/^https?:\/\//i.test(candidate)) {
    return candidate;
  }
  const base = String(apiBaseUrl || "").replace(/\/+$/, "");
  if (
    !rawUrl &&
    rawFile &&
    !rawFile.includes("/") &&
    !rawFile.includes("\\")
  ) {
    return `${base}/upload/proker_v3/${rawFile}`;
  }
  const normalizedPath = candidate.replace(/^\.\//, "").replace(/^\/+/, "");
  return `${base}/${normalizedPath}`;
}

export function formatRupiah(val, isCensored = false) {
  if (isCensored) return "***";
  if (!val && val !== 0) return "-";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);
}

export function hasRealisasiAnggaran(item) {
  if (!item) return false;
  const val = item.Realisasi !== undefined ? item.Realisasi : item.realisasi;
  return val !== null && val !== undefined && val !== "" && !isNaN(Number(val)) && Number(val) >= 0;
}

export function getRealisasiAnggaran(item) {
  if (!item) return null;
  const val = item.Realisasi !== undefined ? item.Realisasi : item.realisasi;
  return val !== null && val !== undefined && val !== "" && !isNaN(Number(val)) ? Number(val) : null;
}

export function isAnggaranRevised(item) {
  if (!item || !hasRealisasiAnggaran(item)) return false;
  const ang = Number(item.Anggaran !== undefined ? item.Anggaran : item.anggaran) || 0;
  const real = getRealisasiAnggaran(item);
  if (real === null || real === undefined) return false;
  return ang !== Number(real);
}

export const JENIS_DOKUMEN_PROKER = [
  {
    id: "SK",
    text: "SK (Wajib)",
    required: true,
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    id: "SOP",
    text: "SOP (Wajib)",
    required: true,
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    id: "PROPOSAL/TOR",
    text: "Proposal/TOR (Wajib)",
    required: true,
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
  },
  {
    id: "LAPORAN",
    text: "Laporan (Wajib)",
    required: true,
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  {
    id: "DOCUMENT PENDUKUNG",
    text: "Dokumen Pendukung",
    required: false,
    badgeClass: "bg-gray-100 text-gray-700 border-gray-300",
  },
];

// Memisahkan catatan gabungan per aktivitas tanpa memecah isi catatan multi-baris (mis. "REVISI:\n1. ...\n2. ...")
export function parseNumberedNoteEntries(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return [];

  const splitTitleNote = (block) => {
    const colonIdx = block.indexOf(": ");
    const colonNlIdx = block.indexOf(":\n");
    const splitIdx =
      colonIdx > 0 && (colonNlIdx < 0 || colonIdx < colonNlIdx)
        ? colonIdx
        : colonNlIdx > 0
          ? colonNlIdx
          : -1;
    if (splitIdx > 0) {
      return {
        title: block.slice(0, splitIdx).trim(),
        note: block.slice(splitIdx + 1).trim(),
      };
    }
    return { title: "", note: block.trim() };
  };

  if (/\r?\n---\r?\n/.test(text)) {
    return text
      .split(/\r?\n---\r?\n/)
      .map((block) => block.trim())
      .filter(Boolean)
      .map(splitTitleNote);
  }

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const listMarkerRe = /^(?:\d+[.)]|[a-zA-Z][.)]|[-*•])\s+/;
  const headingKeywordRe = /^(?:revisi|catatan|note|alasan|keterangan)\b/i;

  const entries = [];
  for (const line of lines) {
    if (entries.length === 0) {
      entries.push(splitTitleNote(line));
      continue;
    }

    const colonIdx = line.indexOf(": ");
    const prefix = colonIdx > 0 ? line.slice(0, colonIdx).trim() : "";
    const looksLikeNewActivity =
      colonIdx > 0 &&
      !listMarkerRe.test(line) &&
      !headingKeywordRe.test(prefix);

    if (looksLikeNewActivity) {
      entries.push(splitTitleNote(line));
    } else {
      const current = entries[entries.length - 1];
      current.note = current.note ? `${current.note}\n${line}` : line;
    }
  }

  return entries;
}
