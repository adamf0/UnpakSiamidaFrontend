import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthProvider";
import { isEmpty } from "@/Common/Utils";
import { apiClient } from "@/Common/api";
import { APP_VERSIONS, getVersionConfig } from "@/Common/versionConfig";

const ContentContext = createContext(null);

// const isUUID = (v) =>
//   /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

export const ContentProvider = ({ children }) => {
  const { user } = useAuth();
  const [serverYears, setServerYears] = useState([]);
  const [positionYear, setPositionYear] = useState(() => {
    return localStorage.getItem("positionYear") || "2027";
  });

  /* ================= VERSIONING ================= */
  const [appVersion, setAppVersion] = useState(() => {
    const savedYear = localStorage.getItem("positionYear");
    const yNum = parseInt(savedYear, 10);
    if (!isNaN(yNum)) {
      return yNum >= 2027 ? "v3" : yNum <= 2023 ? "v1" : "v2";
    }
    return localStorage.getItem("appVersion") || "v3";
  });

  const changeAppVersion = (verId) => {
    setAppVersion(verId);
    localStorage.setItem("appVersion", verId);

    // Otomatis sesuaikan tahun jika relevan dengan versi
    const cfg = getVersionConfig(verId);
    if (cfg?.defaultYear) {
      setPositionYear(cfg.defaultYear);
      localStorage.setItem("positionYear", cfg.defaultYear);
    }
  };

  /* ================= YEAR ================= */
  const fetchYears = async () => {
    try {
      const [renstraRes, prokerRes] = await Promise.allSettled([
        apiClient.get("/tahunrenstras?mode=all"),
        apiClient.get("/mastertahuns?mode=all"),
      ]);

      const renstraList = renstraRes.status === "fulfilled" ? (renstraRes.value?.data || []) : [];
      const prokerList = prokerRes.status === "fulfilled" ? (prokerRes.value?.data || []) : [];

      const map = new Map();
      [...prokerList, ...renstraList].forEach((item) => {
        const y = String(item.Tahun ?? item.tahun ?? "").trim();
        if (y && !map.has(y)) {
          map.set(y, {
            ...item,
            Tahun: y,
            tahun: y,
            Status: item.Status || item.status || "no-active",
            status: item.Status || item.status || "no-active",
          });
        }
      });

      setServerYears(Array.from(map.values()));
    } catch (err) {
      console.error("Fetch years error:", err);
    }
  };

  useEffect(() => {
    if (!user?.uuid) return;
    fetchYears();
  }, [user?.uuid]);

  // Gabungkan tahun dari server dan tahun dari penugasan ABAC (user.extra_role)
  const availableYears = useMemo(() => {
    const list = [...(serverYears || [])];
    const existing = new Set(list.map((item) => String(item.Tahun ?? item.tahun)));

    if (Array.isArray(user?.extra_role)) {
      user.extra_role.forEach((r) => {
        const y = String(r.tahun ?? r.Tahun ?? "").trim();
        if (y && !existing.has(y)) {
          existing.add(y);
          list.push({
            Tahun: y,
            tahun: y,
            Status: "active",
            status: "active",
            isExtraRole: true,
          });
        }
      });
    }

    return list.sort((a, b) => {
      const ya = parseInt(a.Tahun ?? a.tahun ?? 0, 10);
      const yb = parseInt(b.Tahun ?? b.tahun ?? 0, 10);
      return yb - ya;
    });
  }, [serverYears, user?.extra_role]);

  const activeYear = useMemo(() => {
    const stored = localStorage.getItem("positionYear");
    if (stored) return stored;

    // Prioritaskan tahun dari penugasan ABAC (extra_role)
    if (Array.isArray(user?.extra_role) && user.extra_role.length > 0) {
      const uYear = String(user.extra_role[0].tahun ?? user.extra_role[0].Tahun ?? "");
      if (uYear) return uYear;
    }

    // Default ke tahun active dari list
    const activeFromList = availableYears.find(
      (y) => {
        const s = String(y.Status || y.status || "").toLowerCase();
        return s === "active" || s === "aktif";
      }
    );
    if (activeFromList) return String(activeFromList.Tahun ?? activeFromList.tahun);

    if (availableYears.length > 0) {
      return String(availableYears[0].Tahun ?? availableYears[0].tahun);
    }

    return "2027";
  }, [availableYears, user?.extra_role]);

  /* ================= LEVEL ================= */
  const [level, setLevelState] = useState(() => {
    return localStorage.getItem("activeLevel") || null;
  });
  const [listLevel, setListLevel] = useState([]);

  const persistLevel = (nextLevel) => {
    if (nextLevel) {
      localStorage.setItem("activeLevel", String(nextLevel));
      const yr = String(positionYear || localStorage.getItem("positionYear") || "").trim();
      if (yr) {
        localStorage.setItem("activeLevelYear", yr);
      }
    } else {
      localStorage.removeItem("activeLevel");
      localStorage.removeItem("activeLevelYear");
    }
  };

  const setLevel = (val) => {
    if (typeof val === "function") {
      setLevelState((prev) => {
        const next = val(prev);
        persistLevel(next);
        return next;
      });
      return;
    }
    persistLevel(val);
    setLevelState(val);
  };

  /* ================= MODAL ================= */
  const [openChangeLevel, setOpenChangeLevel] = useState(false);

  /* ================= EFFECT ================= */
  useEffect(() => {
    if (!user) return;

    // === ADMIN / FAKULTAS ===
    if (user?.level === "admin" || user?.level === "fakultas") {
      setLevel(user.level);
      setListLevel([user.level]);
      return;
    }

    // === ROLE BASED ON YEAR (ABAC / Extra Roles) ===
    const userBaseLevel = (user?.level || "user").toLowerCase();
    
    // Ambil semua role yang cocok dengan tahun yang sedang aktif (positionYear)
    const matchingRoles = (user?.extra_role ?? [])
      .filter((m) => String(m.tahun ?? m.Tahun) === String(positionYear))
      .map((m) => String(m.role ?? m.Role).toLowerCase());

    // Cek apakah user memiliki peran audit (auditee, auditor1, auditor2) di tahun manapun
    const auditRolesAllYears = (user?.extra_role ?? [])
      .map((m) => String(m.role ?? m.Role).toLowerCase())
      .filter((r) => ["auditee", "auditor1", "auditor2"].includes(r));

    // Jika pada tahun aktif V2 (2024-2026) belum ada penugasan spesifik tetapi user adalah auditor/auditee,
    // tetap sertakan role audit tersebut agar menu Auditing dan hak akses audit tetap aktif di semua tahun nav V2.
    // Pada V3 (>= 2027), fokus utama adalah Proker/SWOT/Risiko berbasis unit dasar ("user").
    const isV3Year = parseInt(positionYear, 10) >= 2027;
    const effectiveRoles =
      matchingRoles.length > 0
        ? matchingRoles
        : !isV3Year && parseInt(positionYear, 10) >= 2024 && auditRolesAllYears.length > 0
        ? [auditRolesAllYears[0]]
        : [];

    // Jika user memiliki penugasan role spesifik untuk tahun/konteks ini (effectiveRoles),
    // gunakan HANYA role yang ditugaskan (termasuk "user" jika memang ditugaskan sebagai user).
    // Jangan menambahkan "user" secara otomatis jika tidak didaftarkan dalam penugasan ABAC.
    const allRoles =
      effectiveRoles.length > 0
        ? Array.from(new Set(effectiveRoles)).filter(Boolean)
        : [userBaseLevel];

    setListLevel(allRoles);

    // Tentukan level yang aktif
    const savedLevel = localStorage.getItem("activeLevel");
    const savedLevelYear = localStorage.getItem("activeLevelYear");

    if (savedLevel && savedLevelYear === String(positionYear) && allRoles.includes(savedLevel)) {
      setLevel(savedLevel);
    } else if (effectiveRoles.length > 0) {
      // Prioritaskan role penugasan (auditee, auditor1, auditor2, dll.) agar langsung aktif
      setLevel(effectiveRoles[0]);
      localStorage.setItem("activeLevel", effectiveRoles[0]);
      localStorage.setItem("activeLevelYear", String(positionYear));
    } else {
      setLevel(userBaseLevel);
      localStorage.setItem("activeLevel", userBaseLevel);
      localStorage.setItem("activeLevelYear", String(positionYear));
    }
  }, [positionYear, user]);

  useEffect(() => {
    if (activeYear && !positionYear) {
      setPositionYear(String(activeYear));
      localStorage.setItem("positionYear", String(activeYear));
    } else if (positionYear && availableYears.length > 0 && user?.level !== "admin") {
      const exists = availableYears.some((y) => String(y.Tahun ?? y.tahun) === String(positionYear));
      if (!exists && activeYear) {
        setPositionYear(String(activeYear));
        localStorage.setItem("positionYear", String(activeYear));
      }
    }
  }, [activeYear, positionYear, availableYears, user?.level]);

  useEffect(() => {
    if (positionYear) {
      localStorage.setItem("positionYear", positionYear);
      const yNum = parseInt(positionYear, 10);
      if (!isNaN(yNum)) {
        const targetVer = yNum >= 2027 ? "v3" : yNum <= 2023 ? "v1" : "v2";
        setAppVersion(targetVer);
        localStorage.setItem("appVersion", targetVer);
      }
    }
  }, [positionYear]);

  /* ================= ACTIONS ================= */
  const changeYear = (year) => {
    const yStr = String(year);
    setPositionYear(yStr);
    localStorage.setItem("positionYear", yStr);
    localStorage.removeItem("activeLevel");
    localStorage.removeItem("activeLevelYear");

    const yNum = parseInt(yStr, 10);
    if (!isNaN(yNum)) {
      const targetVer = yNum >= 2027 ? "v3" : yNum <= 2023 ? "v1" : "v2";
      setAppVersion(targetVer);
      localStorage.setItem("appVersion", targetVer);
    }
  };

  const changeLevel = (val) => {
    if (!listLevel.includes(val)) return;
    setLevel(val);
    setOpenChangeLevel(false);
  };

  return (
    <ContentContext.Provider
      value={{
        // versioning
        appVersion,
        setAppVersion: changeAppVersion,
        changeAppVersion,
        APP_VERSIONS,

        // year
        serverYears: availableYears,
        availableYears,
        activeYear,
        positionYear,
        setPositionYear,
        changeYear,

        // level
        level,
        setLevel,
        listLevel,
        changeLevel,

        // modal
        openChangeLevel,
        setOpenChangeLevel,
      }}
    >
      {children}
    </ContentContext.Provider>
  );
};

export const useContent = () => {
  const ctx = useContext(ContentContext);
  if (!ctx) {
    throw new Error("useContent must be used inside ContentProvider");
  }
  return ctx;
};
