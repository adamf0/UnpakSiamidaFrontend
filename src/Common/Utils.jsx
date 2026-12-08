import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { apiClient } from "@/Common/api";

export function formatDate(dateString) {
  const date = new Date(dateString);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "pm" : "am";

  hours = hours % 12 || 12; // ubah 0 jadi 12

  return (
    <span className="flex gap-2">
      <p>{`${year}/${month}/${day}`}</p>
      <span className="text-[#e0e0e0] text-[16px]">|</span>
      <p>{`${hours}:${minutes} ${ampm}`}</p>
    </span>
  );
}

export const isValidUuid = (val) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    String(val || "").trim()
  );

export const formatTanggalIndo = (value) => {
  if (!value) return "-";

  const date = new Date(value);

  return date.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

export const formatTanggalBulanTahun = (value) => {
  if (!value) return "-";
  const str = String(value).trim();

  const bulanIndo = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  // Jika string bukan tanggal sama sekali
  if (!/\d{4}/.test(str) && !/\d{1,2}/.test(str)) {
    return str;
  }

  // Handle format YYYY-MM-DD atau YYYY/MM/DD persis
  const ymdMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymdMatch) {
    const year = ymdMatch[1];
    const monthIdx = parseInt(ymdMatch[2], 10) - 1;
    const day = String(parseInt(ymdMatch[3], 10)).padStart(2, "0");
    const month = bulanIndo[monthIdx] || ymdMatch[2];
    return `${day} ${month} ${year}`;
  }

  // Handle format DD-MM-YYYY atau DD/MM/YYYY persis
  const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const day = String(parseInt(dmyMatch[1], 10)).padStart(2, "0");
    const monthIdx = parseInt(dmyMatch[2], 10) - 1;
    const month = bulanIndo[monthIdx] || dmyMatch[2];
    const year = dmyMatch[3];
    return `${day} ${month} ${year}`;
  }

  // Jika berupa kalimat atau rentang tanggal (misal: "2027-12-01 s/d 2027-12-31" atau kalimat pemberitahuan)
  let res = str;
  if (/\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/.test(res)) {
    res = res.replace(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/g, (_, y, m, d) => {
      const mIdx = parseInt(m, 10) - 1;
      const dayStr = String(parseInt(d, 10)).padStart(2, "0");
      return `${dayStr} ${bulanIndo[mIdx] || m} ${y}`;
    });
  }
  if (/\b\d{1,2}[-/]\d{1,2}[-/]\d{4}\b/.test(res)) {
    res = res.replace(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/g, (_, d, m, y) => {
      const mIdx = parseInt(m, 10) - 1;
      const dayStr = String(parseInt(d, 10)).padStart(2, "0");
      return `${dayStr} ${bulanIndo[mIdx] || m} ${y}`;
    });
  }
  if (res !== str) {
    return res;
  }

  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const day = String(d.getDate()).padStart(2, "0");
    const month = bulanIndo[d.getMonth()];
    const year = d.getFullYear();
    return `${day} ${month} ${year}`;
  }

  return str;
};

export function formatYMD(dateString) {
  if (!dateString) return "-";

  const date = new Date(dateString);

  if (isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("en-CA").format(date);
}

export function isValidDateTime(dateString) {
  if (isEmpty(dateString)) {
    return false;
  }

  const regex = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
  if (!regex.test(dateString)) return false;

  const parsed = new Date(dateString);
  return isValid(parsed);
}

export const isEmpty = (str) =>
  !str || str?.trim()?.length === 0 || str === undefined || str === null;

export const isNumeric = (val) => {
  if (val === null || val === undefined) return false;
  if (typeof val === "number") return !Number.isNaN(val);
  if (typeof val === "string" && val.trim() !== "") {
    return !Number.isNaN(Number(val));
  }
  return false;
};

export const get = (obj, path, defaultValue = undefined) => {
  if (!obj || !path) return defaultValue;
  const parts = Array.isArray(path)
    ? path
    : String(path)
        .replace(/\[(\w+)\]/g, ".$1")
        .split(".");
  let current = obj;
  for (const part of parts) {
    if (current == null) return defaultValue;
    current = current[part];
  }
  return current !== undefined ? current : defaultValue;
};

export function buildHeaders(old, token, isjson = true) {
  let latitude = old.lat;
  let longitude = old.lng;

  // Extract ASN number: "AS24203 PT XL Axiata" → 24203
  let asnNumber = null;
  if (old.org) {
    const match = old.org.match(/AS(\d+)/i);
    if (match) asnNumber = match[1];
  }

  // Extract ISP: "AS24203 PT XL Axiata" → "PT XL Axiata"
  let isp = null;
  if (old.org) {
    const parts = old.org.split(" ");
    parts.shift(); // remove "AS24203"
    isp = parts.join(" ");
  }

  const base = {
    Authorization: `Bearer ${token}`,
    ip_address: old.ip || null,
    country: old.country || null,
    state: old.region || null,
    city: old.city || null,
    latitude: latitude,
    longitude: longitude,
    "asn-number": asnNumber,
    "asn-organization": old.org || null,
    isp: isp,
    "postal-code": old.postal || null,
  };

  // ONLY set JSON content-type if needed
  if (isjson) {
    base["Content-Type"] = "application/json";
  }

  return base;
}
export function getRoleBaseName(roleKey) {
  const low = String(roleKey || "").toLowerCase().trim();
  if (low === "admin") return "Admin";
  if (low === "auditee") return "Auditee";
  if (low === "auditor1") return "Auditor Utama";
  if (low === "auditor2") return "Auditor Pendamping";
  if (low === "fakultas") return "Fakultas";
  if (low === "anggaran" || low === "keuangan") return "Tim Anggaran";
  if (low === "evaluator") return "Evaluator";
  if (low === "upml") return "UPML";
  if (low === "upmf") return "UPMF";
  if (low === "upms") return "UPMS";
  if (low === "user") return "User";
  return roleKey ? String(roleKey).toUpperCase() : "User";
}

export function getRoleTargetUnits(roleKey, user, positionYear, unitOptions = []) {
  if (!user) return [];
  const lowRole = String(roleKey || "").toLowerCase().trim();
  const collected = [];

  const resolveUnitName = (fuId, rawName) => {
    if (
      rawName &&
      String(rawName).trim() !== "" &&
      String(rawName).trim() !== "null" &&
      String(rawName).trim() !== "-"
    ) {
      return String(rawName).trim();
    }
    const fuStr = String(fuId ?? "").trim();
    if (
      fuStr &&
      fuStr !== "0" &&
      fuStr !== "null" &&
      fuStr !== "undefined" &&
      Array.isArray(unitOptions) &&
      unitOptions.length > 0
    ) {
      const found = unitOptions.find((u) => {
        const uid = String(u.id ?? u.Id ?? "").trim();
        const uuid = String(u.uuid ?? u.UUID ?? "").trim().toLowerCase();
        return (
          (uid !== "" && uid === fuStr) ||
          (uuid !== "" && uuid === fuStr.toLowerCase())
        );
      });
      if (found) {
        return renderLabelFakultasUnit(found);
      }
    }
    return "";
  };

  const extra = Array.isArray(user?.extra_role)
    ? user.extra_role
    : Array.isArray(user?.ExtraRole)
    ? user.ExtraRole
    : [];

  if (extra.length > 0) {
    // 1. Cari penugasan yang cocok dengan role dan tahun aktif
    const matchesYear = extra.filter(
      (r) =>
        String(r.role || r.Role || "").toLowerCase() === lowRole &&
        (!positionYear || String(r.tahun ?? r.Tahun) === String(positionYear))
    );

    // 2. Jika tidak ada di tahun aktif, fallback ke role yang cocok di tahun manapun
    const targetMatches =
      matchesYear.length > 0
        ? matchesYear
        : extra.filter(
            (r) => String(r.role || r.Role || "").toLowerCase() === lowRole
          );

    targetMatches.forEach((r) => {
      const name = resolveUnitName(
        r.id_fakultas_unit ?? r.IdFakultasUnit,
        r.nama_fakultas_unit ?? r.NamaFakultasUnit
      );
      if (name) {
        name
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((s) => collected.push(s));
      }
    });
  }

  // Khusus level "user", jika akun dasar memiliki unit dan tidak ada penugasan role spesifik di tahun ini
  if (lowRole === "user" && collected.length === 0) {
    const hasAssignmentsThisYear = extra.some(
      (r) => !positionYear || String(r.tahun ?? r.Tahun) === String(positionYear)
    );
    if (!hasAssignmentsThisYear) {
      const rawFuName = user?.nama_fakultas_unit || user?.NamaFakultasUnit;
      const rawFu = user?.fakultas_unit ?? user?.id_fakultas_unit ?? user?.FakultasUnit;

      if (
        rawFuName &&
        String(rawFuName).trim() !== "" &&
        String(rawFuName).trim() !== "null" &&
        String(rawFuName).trim() !== "-"
      ) {
        String(rawFuName)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((s) => collected.push(s));
      } else if (rawFu) {
        const parts = String(rawFu).split(",").map((s) => s.trim()).filter(Boolean);
        parts.forEach((fuPart) => {
          const resolved = resolveUnitName(fuPart, "");
          if (resolved) {
            collected.push(resolved);
          } else if (fuPart && fuPart !== "0" && fuPart !== "null" && fuPart !== "undefined") {
            collected.push(fuPart);
          }
        });
      }
    }
  }

  // Deduplikasi case-insensitive
  const seen = new Set();
  const uniqueUnits = [];
  for (const item of collected) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      uniqueUnits.push(item);
    }
  }

  return uniqueUnits;
}

export function hasConcreteUnitId(entry) {
  const raw = entry?.id_fakultas_unit ?? entry?.IdFakultasUnit;
  if (raw == null) return false;
  const s = String(raw).trim();
  return s !== "" && s !== "0" && s !== "null" && s !== "undefined";
}

export function matchesExtraRole(entry, activeRole) {
  const cur = String(activeRole || "").toLowerCase().trim();
  const rRole = String(entry?.role ?? entry?.Role ?? "").toLowerCase().trim();
  if (!cur || !rRole) return true;
  if (rRole === cur) return true;
  // Legacy auditee accounts run under active level "user".
  return cur === "user" && rRole === "auditee";
}

export function resolveActiveRoleUnit(user, curRole, positionYear) {
  const fallback = {
    id: user?.id_fakultas_unit || user?.fakultas_unit || null,
    uuid: user?.uuid_fakultas_unit || user?.UuidFakultasUnit || "",
    name:
      user?.nama_fakultas_unit ||
      user?.NamaFakultasUnit ||
      user?.fakultas ||
      "",
    isGlobal: false,
  };
  const extra = Array.isArray(user?.extra_role)
    ? user.extra_role
    : Array.isArray(user?.ExtraRole)
      ? user.ExtraRole
      : [];
  if (extra.length === 0) return fallback;

  const role = String(curRole || "").toLowerCase().trim();
  const effYear = String(positionYear || "").trim();
  const yearMatches = (r) => {
    const rYear = String(r?.tahun ?? r?.Tahun ?? "").trim();
    return !rYear || !effYear || rYear === effYear;
  };
  const roleMatches = (r, target) =>
    String(r?.role ?? r?.Role ?? "").toLowerCase().trim() === target;
  const toUnit = (m) => {
    const concrete = hasConcreteUnitId(m);
    return {
      id: concrete ? (m.id_fakultas_unit ?? m.IdFakultasUnit) : null,
      uuid: concrete ? (m.uuid_fakultas_unit ?? m.UuidFakultasUnit ?? "") : "",
      name: m.nama_fakultas_unit ?? m.NamaFakultasUnit ?? "",
      isGlobal: !concrete,
    };
  };

  const candidates = role
    ? role === "user"
      ? ["user", "auditee"]
      : [role]
    : ["user", "auditee"];
  for (const target of candidates) {
    const m =
      extra.find(
        (r) => roleMatches(r, target) && yearMatches(r) && hasConcreteUnitId(r),
      ) || extra.find((r) => roleMatches(r, target) && hasConcreteUnitId(r));
    if (m) return toUnit(m);
  }

  if (role) {
    const globalMatch =
      extra.find((r) => roleMatches(r, role) && yearMatches(r)) ||
      extra.find((r) => roleMatches(r, role));
    if (globalMatch) return toUnit(globalMatch);
  }

  return fallback;
}

export function canAccessProkerUnit(
  rawProker,
  { user, curRole, isAdmin = false, activeRoleUnit = null, positionYear = "" } = {},
) {
  if (!rawProker) return true;
  const role = String(curRole || "").toLowerCase().trim();
  if (
    isAdmin ||
    role === "anggaran" ||
    role === "keuangan" ||
    role === "evaluator" ||
    role === "lpm"
  ) {
    return true;
  }

  const unit = activeRoleUnit || resolveActiveRoleUnit(user, role, positionYear);
  const prokerUnitId =
    rawProker.IdFakultasUnit != null
      ? Number(rawProker.IdFakultasUnit)
      : rawProker.id_fakultas_unit != null
        ? Number(rawProker.id_fakultas_unit)
        : null;
  const prokerUnitUuid = String(
    rawProker.UuidFakultasUnit || rawProker.uuid_fakultas_unit || "",
  )
    .trim()
    .toLowerCase();
  const prokerUnitName = String(
    rawProker.NamaFakultasUnit || rawProker.nama_fakultas_unit || "",
  )
    .trim()
    .toLowerCase();
  const prokerParentFakultas = String(
    rawProker.ParentFakultas || rawProker.parent_fakultas || "",
  )
    .trim()
    .toLowerCase();

  const assignedId = unit?.id != null ? Number(unit.id) : null;
  const assignedRawId = String(unit?.id ?? "").trim().toLowerCase();
  const assignedUuid = String(unit?.uuid || "").trim().toLowerCase();
  const assignedName = String(unit?.name || "").trim().toLowerCase();

  if (!unit?.isGlobal) {
    if (assignedId && prokerUnitId && assignedId === prokerUnitId) {
      return true;
    }
    if (
      prokerUnitUuid &&
      ((assignedUuid && assignedUuid === prokerUnitUuid) ||
        (assignedRawId && assignedRawId === prokerUnitUuid))
    ) {
      return true;
    }
    if (
      assignedName &&
      prokerUnitName &&
      (assignedName === prokerUnitName ||
        prokerUnitName.includes(assignedName) ||
        assignedName.includes(prokerUnitName))
    ) {
      return true;
    }
  }

  const extra = Array.isArray(user?.extra_role)
    ? user.extra_role
    : Array.isArray(user?.ExtraRole)
      ? user.ExtraRole
      : [];
  const targetYear = String(
    rawProker.Tahun || rawProker.tahun || positionYear || "",
  ).trim();
  if (extra.length > 0) {
    const extraMatch = extra.some((r) => {
      if (!matchesExtraRole(r, role) || !hasConcreteUnitId(r)) return false;
      const rYear = String(r.tahun ?? r.Tahun ?? "").trim();
      if (rYear && targetYear && rYear !== targetYear) return false;

      const rId = Number(r.id_fakultas_unit ?? r.IdFakultasUnit);
      if (rId && prokerUnitId && rId === prokerUnitId) return true;

      const rUuid = String(r.uuid_fakultas_unit ?? r.UuidFakultasUnit ?? "")
        .trim()
        .toLowerCase();
      if (rUuid && prokerUnitUuid && rUuid === prokerUnitUuid) return true;

      const rName = String(r.nama_fakultas_unit ?? r.NamaFakultasUnit ?? "")
        .trim()
        .toLowerCase();
      return (
        Boolean(rName && prokerUnitName) &&
        (rName === prokerUnitName ||
          prokerUnitName.includes(rName) ||
          rName.includes(prokerUnitName))
      );
    });
    if (extraMatch) return true;
  }

  if (role === "upml" || role === "upms" || role === "user") {
    return false;
  }

  if (role === "upmf" || role === "fakultas") {
    if (
      !unit?.isGlobal &&
      assignedName &&
      prokerParentFakultas &&
      (assignedName === prokerParentFakultas ||
        prokerParentFakultas.includes(assignedName) ||
        assignedName.includes(prokerParentFakultas))
    ) {
      return true;
    }
    if (prokerParentFakultas && extra.length > 0) {
      return extra.some((r) => {
        if (!matchesExtraRole(r, role) || !hasConcreteUnitId(r)) return false;
        const rYear = String(r.tahun ?? r.Tahun ?? "").trim();
        if (rYear && targetYear && rYear !== targetYear) return false;
        const rName = String(r.nama_fakultas_unit ?? r.NamaFakultasUnit ?? "")
          .trim()
          .toLowerCase();
        return (
          Boolean(rName) &&
          (rName === prokerParentFakultas ||
            prokerParentFakultas.includes(rName) ||
            rName.includes(prokerParentFakultas))
        );
      });
    }
    return false;
  }

  return false;
}

export function formatRoleTargetSummary(units, maxDisplay = 2) {
  if (!Array.isArray(units) || units.length === 0) return "";
  if (units.length <= maxDisplay) {
    return units.join(", ");
  }
  const displayed = units.slice(0, maxDisplay).join(", ");
  const remaining = units.length - maxDisplay;
  return `${displayed} +${remaining} lainnya`;
}

export function mappedText(text, user, positionYear, unitOptions = []) {
  const low = String(text || "").toLowerCase().trim();
  const baseName = getRoleBaseName(low);

  if (
    [
      "admin",
      "auditee",
      "auditor1",
      "auditor2",
      "fakultas",
      "anggaran",
      "keuangan",
      "evaluator",
    ].includes(low)
  ) {
    return baseName;
  }

  const units = getRoleTargetUnits(low, user, positionYear, unitOptions);
  if (units.length > 0) {
    const summary = formatRoleTargetSummary(units, 2);
    return `${baseName} (${summary})`;
  }

  return baseName;
}

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export const isValidationError = (code) =>
  typeof code === "string" && code.endsWith(".Validation");

export const normalizeValidationMessage = (messageObj) => {
  if (!messageObj || typeof messageObj !== "object") return "Validasi gagal";

  return Object.entries(messageObj)
    .map(([field, msg]) => `${field} : ${msg}`)
    .join("\n");
};

export const isOverlap = (aStart, aEnd, bStart, bEnd) => {
  if (!aStart || !aEnd || !bStart || !bEnd) return false;

  const s1 = new Date(aStart);
  const e1 = new Date(aEnd);
  const s2 = new Date(bStart);
  const e2 = new Date(bEnd);

  return s1 <= e2 && s2 <= e1;
};

export const delay = (ms) => new Promise((res) => setTimeout(res, ms));

export const STATUS_LEGEND = {
  verifikasi: {
    label: "Belum Diverifikasi",
    color: "bg-[#1a82c3]",
  },
  gagal: {
    label: "Gagal Verifikasi",
    color: "bg-[#d9534f]",
  },
  sukses: {
    label: "Terverifikasi",
    color: "bg-[#26b99a]",
  },
  kosong: {
    label: "Belum Ada Dokumen",
    color: "bg-[#777]",
  },
};

export function getBackground({ r0 = 0, r1 = 0, r2 = 0, r3 = 0 } = {}) {
  if (r1 > 0 || r0 > 0) return STATUS_LEGEND.verifikasi.color;
  if (r3 > 0) return STATUS_LEGEND.gagal.color;
  if (r2 > 0) return STATUS_LEGEND.sukses.color;
  return STATUS_LEGEND.kosong.color;
}

export function getStatusText({ r0 = 0, r1 = 0, r2 = 0, r3 = 0 } = {}) {
  if (r1 > 0 || r0 > 0) return STATUS_LEGEND.verifikasi.label;
  if (r3 > 0) return STATUS_LEGEND.gagal.label;
  if (r2 > 0) return STATUS_LEGEND.sukses.label;
  return STATUS_LEGEND.kosong.label;
}

export function cleanDuplicateJenjang(str) {
  if (!str) return "";
  let res = String(str).trim();
  // Tangani duplikasi berulang seperti "(S1) (S1)", "(s1) (S1)", "(D3) (D3)", dll
  res = res.replace(/(\((?:S1|S2|S3|D3|D4|Profesi)\))\s*(?:\1)+/gi, "$1");
  // Tangani duplikasi kurung apapun yang berulang seperti "(XXX) (XXX)"
  res = res.replace(/(\([^)]+\))\s*(?:\1)+/gi, "$1");
  return res.trim();
}

export function formatProdiWithJenjang(nama, jenjang, type) {
  if (!nama) return "-";
  let strNama = cleanDuplicateJenjang(String(nama).trim());
  const strJenjang = String(jenjang || "").trim().toUpperCase();
  const strType = String(type || "").trim().toLowerCase();

  // Jika bertipe prodi atau memiliki jenjang, dan nama belum mengandung jenjang
  if ((strType === "prodi" || strJenjang) && strJenjang) {
    const regex = new RegExp(`\\(${strJenjang}\\)|\\b${strJenjang}\\b`, "i");
    if (!regex.test(strNama)) {
      strNama = `${strNama} (${strJenjang})`;
    }
  }
  return cleanDuplicateJenjang(strNama);
}

export function renderLabelFakultasUnit(row) {
  if (!row) return "-";
  if (typeof row === "string") return row;

  const label =
    row?.NamaFakultasUnit ??
    row?.nama_fak_prod_unit ??
    row?.nama_fakultas_unit ??
    row?.FakultasUnit ??
    row?.TargetAudit ??
    row?.target_audit ??
    row?.Nama ??
    row?.nama;

  if (!label || label === "-") {
    const role = String(
      row?.Role || row?.role || row?.ComputedRole || row?.computed_role || ""
    ).toLowerCase();
    if (role === "upms") {
      return "Seluruh Unit (Tingkat Universitas / Sekolah)";
    }
    return "-";
  }

  const jenjang =
    row?.Jenjang ??
    row?.jenjang ??
    row?.KodeJenjang ??
    row?.kode_jenjang ??
    row?.JenjangFakultasUnit ??
    row?.jenjang_fakultas_unit;

  const type =
    row?.Type ??
    row?.type ??
    row?.TypeFakultasUnit ??
    row?.type_fakultas_unit;

  return formatProdiWithJenjang(label, jenjang, type);
}

/**
 * Format satu item fakultas / prodi / unit untuk SearchSelect dropdown options.
 * Menghasilkan badge fu.Type.toUpperCase() di samping kiri nama item.
 */
export const formatFakultasUnitOption = (f) => {
  if (!f) return null;
  const type = String(f.type || f.Type || "unit").toLowerCase().trim();
  const rawBaseName = f.Nama || f.nama_fak_prod_unit || f.nama || "";
  const baseName = cleanDuplicateJenjang(rawBaseName);
  const jenjang =
    f.Jenjang ||
    f.jenjang ||
    f.JenjangFakultasUnit ||
    f.jenjang_fakultas_unit ||
    f.KodeJenjang ||
    f.kode_jenjang ||
    "";

  let label = baseName;
  if (type === "prodi") {
    label = formatProdiWithJenjang(baseName, jenjang, type);
  } else {
    label = baseName;
  }

  // fu.Type.toUpperCase() untuk badge di samping kiri nama item
  const rawType = String(
    f.Type || f.type || (type === "prodi" ? "PRODI" : type === "fakultas" ? "FAKULTAS" : "UNIT")
  ).toUpperCase().trim();
  const badgeText = rawType || "UNIT";

  let badgeClass = "bg-purple-50 text-purple-700 border border-purple-200";
  if (type === "fakultas" || badgeText === "FAKULTAS" || type === "sekolah") {
    badgeClass = "bg-indigo-50 text-indigo-700 border border-indigo-200";
  } else if (type === "unit" || badgeText === "UNIT" || badgeText.includes("LEMBAGA")) {
    badgeClass = "bg-emerald-50 text-emerald-700 border border-emerald-200";
  }

  const uuid = f.UUID || f.uuid;
  const numericId = f.ID || f.id;

  return {
    ...f,
    id: uuid || numericId,
    uuid: uuid,
    rawId: numericId,
    id_numeric: numericId,
    nama: label,
    label: label,
    name: label,
    display_name: label,
    pureName: baseName,
    raw_nama: baseName,
    type: type,
    jenjang: jenjang,
    badge: badgeText,
    badgeClass: badgeClass,
  };
};

/**
 * Single refactored function untuk mengambil master fakultas, prodi, dan unit
 * dari API /fakultasunits?mode=all dengan format badge di samping kiri nama item.
 */
export const fetchFakultasUnits = async () => {
  const res = await apiClient.get("/fakultasunits?mode=all");
  const list = res?.data ?? res ?? [];
  const safe = Array.isArray(list) ? list : (list.data || []);
  return safe.map(formatFakultasUnitOption).filter(Boolean);
};

export const fetchFakultas = fetchFakultasUnits;
export const fetchFakultasUnitOptions = fetchFakultasUnits;

export async function throwIfResponseNotOk(
  res,
  fallbackMsg = "Gagal memuat data"
) {
  if (res.ok) return;
  let detail = `HTTP ${res.status}`;
  try {
    const text = await res.text();
    if (text) {
      try {
        const json = JSON.parse(text);
        detail =
          json?.message ||
          json?.Message ||
          json?.error ||
          json?.Error ||
          detail;
      } catch {
        detail = text.slice(0, 120);
      }
    }
  } catch {
    // ignore body read error
  }
  const err = new Error(`[BE Golang] ${detail}`);
  err.source = "BE Golang";
  err.status = res.status;
  err.fallback = fallbackMsg;
  throw err;
}

export function formatFetchError(err, fallbackMsg = "Gagal memuat data") {
  if (!err) return null;
  if (typeof err === "string") {
    if (err.startsWith("[Network]") || err.startsWith("[BE Golang]")) {
      return err;
    }
    return `[BE Golang] ${err}`;
  }
  const msg = err?.message || "";
  if (msg.startsWith("[Network]") || msg.startsWith("[BE Golang]")) {
    return msg;
  }
  if (err?.source === "BE Golang" || err?.status) {
    return `[BE Golang] ${msg || fallbackMsg}`;
  }
  return `[Network] Layanan tidak dapat dihubungi (${msg || fallbackMsg})`;
}

