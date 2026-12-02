import React, { useRef, useState, useEffect, useMemo, useCallback, Fragment } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { useNavigate } from "react-router-dom";
import RemoteTable from "@/Components/RemoteTable";
import ProkerV3FormModal from "./ProkerV3FormModal";
import ProkerV3AktivitasModal from "./ProkerV3AktivitasModal";
import ProkerV3SwotView from "./ProkerV3SwotView";
import ProkerV3RiskModal from "./ProkerV3RiskModal";
import StateHistoryDrawer from "./StateHistoryDrawer";
import ConfirmDeleteDialog from "@/Components/ConfirmDeleteDialog";
import SearchSelect from "@/Components/SearchSelect";
import { useToast } from "@/Providers/ToastProvider";
import { useContent } from "@/Providers/ContentProvider";
import { useAuth } from "@/Providers/AuthProvider";
import { apiClient, API_BASE_URL } from "@/Common/api";
import Navbar from "@/Components/Navbar";
import ChangeLevelModal from "@/Components/ChangeLevelModal";
import PageHeader from "@/Components/PageHeader";
import Tooltip from "@/Components/Tooltip";
import { formatRupiah } from "./prokerConstants";
import {
  formatProdiWithJenjang,
  cleanDuplicateJenjang,
  formatTanggalBulanTahun,
  isValidUuid,
} from "@/Common/Utils";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  Calendar,
  Building2,
  DollarSign,
  Layers,
  FileSpreadsheet,
  CheckCircle2,
  CheckCheck,
  Clock,
  RotateCcw,
  Sparkles,
  Send,
  Check,
  X,
  AlertCircle,
  AlertTriangle,
  GraduationCap,
  School,
  Building,
  Upload,
  FileText,
  XCircle,
  RefreshCw,
  ShieldAlert,
  Activity,
  ChevronDown,
  Coins,
  TrendingUp,
  Copy,
} from "lucide-react";

const formatDateTimeId = (dateStr) => {
  if (!dateStr) return "-";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return (
      new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(d) + " WIB"
    );
  } catch {
    return String(dateStr);
  }
};

export default function ProkerV3Page() {
  const { getValidToken, user } = useAuth();
  const { addToast } = useToast();
  const {
    level,
    setLevel,
    listLevel,
    positionYear,
    openChangeLevel,
    setOpenChangeLevel,
    changeLevel,
  } = useContent();

  const isAdmin = level === "admin" || user?.level === "admin";
  const tableRef = useRef(null);

  // Modal States
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [formModalMode, setFormModalMode] = useState("create");
  const [selectedRow, setSelectedRow] = useState(null);

  const [aktivitasModalOpen, setAktivitasModalOpen] = useState(false);
  const [selectedProkerUuid, setSelectedProkerUuid] = useState(null);

  const [confirmDelete, setConfirmDelete] = useState(false);

  // Soft Delete Modal State (for non-admin unit users)
  const [softDeleteModalOpen, setSoftDeleteModalOpen] = useState(false);
  const [softDeleteRow, setSoftDeleteRow] = useState(null);
  const [alasanHapus, setAlasanHapus] = useState("");
  const [softDeleteError, setSoftDeleteError] = useState("");
  const [isSubmittingSoftDelete, setIsSubmittingSoftDelete] = useState(false);
  const alasanHapusRef = useRef(null);

  // State History Drawer State
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [historyItem, setHistoryItem] = useState(null);

  // Rejection Modal State (for Anggaran & Verifikator)
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectingRow, setRejectingRow] = useState(null);
  const [alasanPenolakan, setAlasanPenolakan] = useState("");
  const [isSubmittingReject, setIsSubmittingReject] = useState(false);

  // Revisi Modal State (for Evaluator / Verifikator)
  const [revisiModalOpen, setRevisiModalOpen] = useState(false);
  const [revisiRow, setRevisiRow] = useState(null);
  const [catatanRevisi, setCatatanRevisi] = useState("");
  const [isSubmittingRevisi, setIsSubmittingRevisi] = useState(false);

  // Revisi ke Draft Modal State (for Anggaran, Verifikator & Admin)
  const [revisiDraftModalOpen, setRevisiDraftModalOpen] = useState(false);
  const [rowToRevisiDraft, setRowToRevisiDraft] = useState(null);
  const [alasanRevisiDraft, setAlasanRevisiDraft] = useState("");
  const [isSubmittingRevisiDraft, setIsSubmittingRevisiDraft] = useState(false);

  // Batch Operations State
  const [selectedUuids, setSelectedUuids] = useState([]);
  const [currentPageRows, setCurrentPageRows] = useState([]);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const [batchRejectModalOpen, setBatchRejectModalOpen] = useState(false);
  const [batchRejectReason, setBatchRejectReason] = useState("");
  const [isSubmittingBatchReject, setIsSubmittingBatchReject] = useState(false);

  // Proker Batal State
  const [batalModalOpen, setBatalModalOpen] = useState(false);
  const [batalTargetProker, setBatalTargetProker] = useState(null);
  const [catatanBatalInput, setCatatanBatalInput] = useState("");
  const [isSubmittingBatal, setIsSubmittingBatal] = useState(false);
  const [confirmUnbatalOpen, setConfirmUnbatalOpen] = useState(false);
  const [batchRevisiModalOpen, setBatchRevisiModalOpen] = useState(false);
  const [batchRevisiReason, setBatchRevisiReason] = useState("");
  const [isSubmittingBatchRevisi, setIsSubmittingBatchRevisi] = useState(false);

  // Evaluator SWOT expansion & mobile modal
  const [expandedSwotGroup, setExpandedSwotGroup] = useState(null);
  const [mobileSwotModal, setMobileSwotModal] = useState({
    isOpen: false,
    groupKey: null,
    row: null,
    unitName: "",
  });

  // Analisis Risiko Detail Modal
  const [riskModalState, setRiskModalState] = useState({
    open: false,
    proker: null,
  });

  // State loading toggle Beban Yayasan per row UUID
  const [updatingBebanUuids, setUpdatingBebanUuids] = useState({});

  // Filters State
  const initialYear = positionYear || "all";
  const [selectedTahun, setSelectedTahun] = useState(initialYear);
  const [selectedTahunObj, setSelectedTahunObj] = useState({
    id: initialYear,
    tahun: initialYear,
    label: initialYear === "all" ? "Semua Tahun" : String(initialYear),
    name: initialYear === "all" ? "Semua Tahun" : String(initialYear),
  });

  useEffect(() => {
    if (positionYear && positionYear !== "all" && selectedTahun === "all") {
      setSelectedTahun(String(positionYear));
      setSelectedTahunObj({
        id: String(positionYear),
        tahun: String(positionYear),
        label: String(positionYear),
        name: String(positionYear),
      });
    }
  }, [positionYear]);

  const curRole = String(
    level || localStorage.getItem("activeLevel") || user?.level || "",
  )
    .toLowerCase()
    .trim();
  const isUpm = ["upml", "upmf", "upms"].includes(curRole);
  const isVerifier = ["fakultas", "evaluator"].includes(curRole);
  const isAnggaran = ["anggaran", "keuangan"].includes(curRole);
  const isLevelUser = curRole === "user";
  const isEvaluator = curRole === "evaluator" || curRole.includes("evaluator");

  // Level evaluator dan anggaran
  const isEvaluatorOrAnggaran = useMemo(() => {
    const normRole = curRole.toLowerCase().trim();
    const normLevel = String(
      level || localStorage.getItem("activeLevel") || "",
    )
      .toLowerCase()
      .trim();
    const userLevel = String(user?.level || "").toLowerCase().trim();
    const userRole = String(user?.role || "").toLowerCase().trim();
    const targets = ["evaluator", "anggaran", "keuangan"];
    return (
      targets.some((t) => normRole.includes(t)) ||
      targets.some((t) => normLevel.includes(t)) ||
      targets.some((t) => userLevel.includes(t)) ||
      targets.some((t) => userRole.includes(t))
    );
  }, [curRole, level, user]);

  // Level verifikator dan role verifikator (yang nominal anggarannya disensor)
  const isVerifikatorRoleOrLevel = useMemo(() => {
    // Role aktif saat ini (sedang akses pakai apa)
    const activeRole = String(
      level || localStorage.getItem("activeLevel") || user?.level || ""
    )
      .toLowerCase()
      .trim();

    // UPML, Admin, Anggaran/Keuangan, dan User pengusul BOLEH melihat uang anggaran
    if (isAdmin || activeRole === "admin") return false;
    if (activeRole === "upml") return false;
    if (activeRole === "anggaran" || activeRole === "keuangan") return false;
    if (activeRole === "user") return false;

    // Selain itu (UPMF, UPMS, Evaluator, Fakultas, dll): SENSOR ***
    return true;
  }, [level, user, isAdmin]);

  const [selectedUnit, setSelectedUnit] = useState("all");
  const [selectedUnitObj, setSelectedUnitObj] = useState(null);

  const [selectedProdi, setSelectedProdi] = useState("all");
  const [selectedProdiObj, setSelectedProdiObj] = useState(null);

  // Tab filter verifikasi & persetujuan ("semua" | "menunggu" | "revisi" | "terima" | "tolak" | "buang")
  const [activeTab, setActiveTab] = useState(
    isAdmin || (!isVerifier && !isAnggaran && !isUpm && !isEvaluator)
      ? "semua"
      : "menunggu",
  );

  const handleTabChange = (newTab) => {
    if (newTab === activeTab) {
      tableRef.current?.reload?.({ resetPage: true });
      return;
    }
    setActiveTab(newTab);
  };

  // Jadwal Proker V3 Status Check
  const [jadwalStatus, setJadwalStatus] = useState(null);
  const [loadingJadwalStatus, setLoadingJadwalStatus] = useState(false);

  // Pengaturan tanggal aktif Proker Batal (global app setting)
  const [prokerBatalStatus, setProkerBatalStatus] = useState(null);

  // Master Options
  const [unitOptions, setUnitOptions] = useState([]);
  const [tahunOptions, setTahunOptions] = useState([]);
  const [standarOptions, setStandarOptions] = useState([]);
  const [indikatorOptions, setIndikatorOptions] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  // User's matched unit info (mendukung penugasan role ABAC)
  const userUnitData = useMemo(() => {
    let userFU =
      user?.fakultas_unit || user?.id_fakultas_unit || user?.FakultasUnit;
    let fallbackName = user?.nama_fakultas_unit || user?.NamaFakultasUnit || "";

    if (Array.isArray(user?.extra_role) && user.extra_role.length > 0) {
      // 1. Role matching curRole on active positionYear
      const matchCurRoleYear = user.extra_role.find(
        (r) =>
          (!curRole ||
            String(r.role ?? r.Role ?? "").toLowerCase().trim() === curRole) &&
          (!positionYear ||
            String(r.tahun ?? r.Tahun) === String(positionYear)) &&
          (r.id_fakultas_unit || r.IdFakultasUnit),
      );
      // 2. Role 'user' on active positionYear
      const matchUserYear = user.extra_role.find(
        (r) =>
          String(r.role ?? r.Role ?? "").toLowerCase().trim() === "user" &&
          (!positionYear ||
            String(r.tahun ?? r.Tahun) === String(positionYear)) &&
          (r.id_fakultas_unit || r.IdFakultasUnit),
      );
      // 3. Any role on active positionYear with id_fakultas_unit
      const matchAnyYear = user.extra_role.find(
        (r) =>
          (!positionYear ||
            String(r.tahun ?? r.Tahun) === String(positionYear)) &&
          (r.id_fakultas_unit || r.IdFakultasUnit),
      );
      // 4. Fallback: role 'user' any year
      const matchUserAny = user.extra_role.find(
        (r) =>
          String(r.role ?? r.Role ?? "").toLowerCase().trim() === "user" &&
          (r.id_fakultas_unit || r.IdFakultasUnit),
      );
      // 5. Fallback: any role any year with id_fakultas_unit (e.g. upml bpsi)
      const matchAnyAll = user.extra_role.find(
        (r) => r.id_fakultas_unit || r.IdFakultasUnit,
      );

      const chosen =
        matchCurRoleYear ||
        matchUserYear ||
        matchAnyYear ||
        matchUserAny ||
        matchAnyAll;

      if (chosen?.id_fakultas_unit || chosen?.IdFakultasUnit) {
        userFU = chosen.id_fakultas_unit || chosen.IdFakultasUnit;
      }
      if (chosen?.nama_fakultas_unit || chosen?.NamaFakultasUnit) {
        fallbackName = chosen.nama_fakultas_unit || chosen.NamaFakultasUnit;
      }
    }

    const fuStr = String(userFU ?? "").trim();
    if (!fuStr || fuStr === "0" || fuStr === "null" || fuStr === "undefined")
      return null;

    const matchedUnit = unitOptions.find((u) => {
      const uid = String(u.id ?? u.Id ?? "").trim();
      const uuid = String(u.uuid ?? u.UUID ?? "")
        .trim()
        .toLowerCase();
      const uName = String(u.Nama ?? u.nama ?? u.nama_fak_prod_unit ?? "")
        .trim()
        .toLowerCase();
      return (
        (uid !== "" && uid === fuStr) ||
        (uuid !== "" && uuid === fuStr.toLowerCase()) ||
        (uName !== "" && uName === fuStr.toLowerCase())
      );
    });

    if (matchedUnit) {
      return {
        ...matchedUnit,
        raw_nama: matchedUnit.nama || matchedUnit.Nama || fallbackName,
      };
    }

    const displayName = fallbackName || `Unit #${userFU}`;
    return {
      id: userFU,
      uuid: userFU,
      nama: displayName,
      label: displayName,
      name: displayName,
      raw_nama: displayName,
    };
  }, [user, unitOptions, positionYear, curRole]);

  // Fetch Jadwal Proker V3 Status Check (Mendukung spesifik unit / global)
  const jadwalTargetYear =
    selectedTahun && selectedTahun !== "all"
      ? String(selectedTahun)
      : String(positionYear || "2027");
  const jadwalTargetUnitId =
    selectedUnit && selectedUnit !== "all" && selectedUnit !== "none"
      ? String(selectedUnit)
      : String(userUnitData?.id || "");

  useEffect(() => {
    let cancel = false;
    const fetchJadwalStatus = async () => {
      if (!jadwalTargetYear || jadwalTargetYear === "all") {
        setJadwalStatus(null);
        return;
      }
      setLoadingJadwalStatus(true);
      try {
        const unitParam = jadwalTargetUnitId
          ? `&id_fakultas_unit=${encodeURIComponent(jadwalTargetUnitId)}`
          : "";
        const res = await apiClient.get(
          `/proker_v3/jadwal_status?tahun=${encodeURIComponent(jadwalTargetYear)}${unitParam}`,
        );
        if (!cancel) setJadwalStatus(res?.data || null);
      } catch (err) {
        console.error("Gagal memeriksa jadwal proker:", err);
      } finally {
        if (!cancel) setLoadingJadwalStatus(false);
      }
    };

    fetchJadwalStatus();
    return () => {
      cancel = true;
    };
  }, [jadwalTargetYear, jadwalTargetUnitId]);

  // Fetch pengaturan tanggal aktif Proker Batal (bergantung pada UUID target agar tidak duplikat saat unitOptions selesai dimuat)
  const prokerBatalUnitUuid = useMemo(() => {
    if (selectedUnit && selectedUnit !== "all" && selectedUnit !== "none") {
      const foundInOptions = unitOptions.find(
        (u) =>
          String(u.id) === String(selectedUnit) ||
          String(u.uuid) === String(selectedUnit),
      );
      const candUuid =
        foundInOptions?.uuid ||
        (isValidUuid(selectedUnitObj?.uuid) ? selectedUnitObj.uuid : "") ||
        (isValidUuid(selectedUnit) ? selectedUnit : "");
      return isValidUuid(candUuid) ? candUuid : "";
    }
    const candUuid =
      userUnitData?.uuid ||
      user?.uuid_fakultas_unit ||
      user?.UuidFakultasUnit ||
      "";
    return isValidUuid(candUuid) ? candUuid : "";
  }, [selectedUnit, selectedUnitObj?.uuid, userUnitData?.uuid, unitOptions, user?.uuid_fakultas_unit, user?.UuidFakultasUnit]);

  useEffect(() => {
    let cancel = false;
    const unitParam = prokerBatalUnitUuid
      ? `?unit_uuid=${encodeURIComponent(prokerBatalUnitUuid)}`
      : "";
    apiClient
      .get(`/settings/proker-batal${unitParam}`)
      .then((res) => {
        if (!cancel) setProkerBatalStatus(res?.data || null);
      })
      .catch(() => {
        if (!cancel) setProkerBatalStatus(null);
      });
    return () => {
      cancel = true;
    };
  }, [prokerBatalUnitUuid]);

  const userTargetName =
    userUnitData?.raw_nama ||
    userUnitData?.nama ||
    user?.nama_fakultas_unit ||
    user?.NamaFakultasUnit ||
    "";

  // Semua unit yang ditugaskan ke user ini via user_abac untuk role & tahun ini
  const userAssignedUnits = useMemo(() => {
    if (!Array.isArray(user?.extra_role)) return [];
    let matched = user.extra_role.filter(
      (r) =>
        String(r.role ?? r.Role).toLowerCase() === curRole &&
        (!positionYear || String(r.tahun ?? r.Tahun) === String(positionYear)),
    );
    if (matched.length === 0 && curRole === "user") {
      matched = user.extra_role.filter(
        (r) =>
          (!positionYear || String(r.tahun ?? r.Tahun) === String(positionYear)) &&
          (r.id_fakultas_unit || r.IdFakultasUnit),
      );
      if (matched.length === 0) {
        matched = user.extra_role.filter((r) => r.id_fakultas_unit || r.IdFakultasUnit);
      }
    }
    const unique = [];
    const seen = new Set();
    matched.forEach((m) => {
      const uId = String(m.id_fakultas_unit ?? m.IdFakultasUnit ?? "");
      if (uId && uId !== "0" && !seen.has(uId)) {
        seen.add(uId);
        const found = unitOptions.find(
          (u) => String(u.id) === uId || String(u.uuid) === uId,
        );
        const mUuid = m.uuid_fakultas_unit || m.UuidFakultasUnit || "";
        unique.push(
          found || {
            id: uId,
            uuid: isValidUuid(mUuid) ? mUuid : isValidUuid(uId) ? uId : "",
            nama: m.nama_fakultas_unit || `Unit #${uId}`,
            label: m.nama_fakultas_unit || `Unit #${uId}`,
            name: m.nama_fakultas_unit || `Unit #${uId}`,
            raw_nama: m.nama_fakultas_unit || `Unit #${uId}`,
            type: "unit",
          },
        );
      }
    });
    return unique;
  }, [user?.extra_role, curRole, positionYear, unitOptions]);

  // Cek apakah user memiliki penugasan aktif untuk role & tahun ini di user_abac
  const hasActiveRoleAssignment = useMemo(() => {
    if (!Array.isArray(user?.extra_role)) return false;
    return user.extra_role.some(
      (r) =>
        String(r.role ?? r.Role).toLowerCase() === curRole &&
        (!positionYear || String(r.tahun ?? r.Tahun) === String(positionYear)),
    );
  }, [user?.extra_role, curRole, positionYear]);

  // Helper to format unit/fakultas/prodi filter options
  const formatUnitOption = (u) => {
    const rawName = u.raw_nama || u.nama;
    const t = (u.type || "").toLowerCase();
    const isFakultas = t === "fakultas" || t === "sekolah";
    const isProdi = t === "prodi";

    let displayName = rawName;
    if (isProdi) {
      const clean = cleanDuplicateJenjang(rawName);
      displayName = formatProdiWithJenjang(clean, u.jenjang);
    }

    const typeLabel = isFakultas ? "FAKULTAS" : isProdi ? "PRODI" : "UNIT";
    const badgeClass = isFakultas
      ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
      : isProdi
      ? "bg-purple-50 text-purple-700 border border-purple-200"
      : "bg-emerald-50 text-emerald-700 border border-emerald-200";

    return {
      ...u,
      badge: typeLabel,
      badgeClass,
      display_name: displayName,
      label: `${displayName} (${typeLabel})`,
      nama: `${displayName} (${typeLabel})`,
    };
  };

  // Ruang lingkup fakultas milik user (hanya fakultas dirinya & prodi 1 naungan)
  const fakultasOwnScope = useMemo(() => {
    if (curRole !== "fakultas" || unitOptions.length === 0) {
      return { fakultas: [], prodis: [], all: [] };
    }

    const ownFakultasMap = new Map();
    const resolveFromOptions = (raw) => {
      if (!raw) return null;
      if (typeof raw === "object") {
        const rid = String(raw.id ?? raw.Id ?? "").trim();
        const ruuid = String(raw.uuid ?? raw.UUID ?? "").trim().toLowerCase();
        const rname = String(raw.raw_nama ?? raw.nama ?? raw.Nama ?? "").trim().toLowerCase();
        return (
          unitOptions.find(
            (opt) =>
              (rid !== "" && String(opt.id) === rid) ||
              (ruuid !== "" && String(opt.uuid || "").toLowerCase() === ruuid) ||
              (rname !== "" &&
                (String(opt.raw_nama || "").toLowerCase().trim() === rname ||
                  String(opt.nama || "").toLowerCase().trim() === rname)),
          ) || raw
        );
      }
      const keyStr = String(raw).trim();
      if (!keyStr || keyStr === "0" || keyStr === "null" || keyStr === "undefined") {
        return null;
      }
      const keyLower = keyStr.toLowerCase();
      return (
        unitOptions.find(
          (opt) =>
            String(opt.id) === keyStr ||
            String(opt.uuid || "").toLowerCase() === keyLower ||
            String(opt.raw_nama || "").toLowerCase().trim() === keyLower ||
            String(opt.nama || "").toLowerCase().trim() === keyLower,
        ) || null
      );
    };

    const addFakultasFromUnit = (candidate) => {
      const resolved = resolveFromOptions(candidate);
      if (!resolved) return;
      const t = (resolved.type || "").toLowerCase();
      if (t === "fakultas" || t === "sekolah") {
        const key = String(resolved.id || resolved.uuid || resolved.raw_nama || "");
        if (key) ownFakultasMap.set(key, resolved);
        return;
      }
      // Jika unit user mengarah ke prodi/unit di dalam fakultas, tarik induk fakultasnya
      const kode = String(resolved.kode_fakultas || "").trim();
      const fakName = String(resolved.fakultas || "").toLowerCase().trim();
      const parentFak = unitOptions.find((opt) => {
        const ot = (opt.type || "").toLowerCase();
        if (ot !== "fakultas" && ot !== "sekolah") return false;
        if (kode && String(opt.kode_fakultas || "").trim() === kode) return true;
        const optName = String(opt.raw_nama || opt.nama || opt.fakultas || "")
          .toLowerCase()
          .trim();
        return Boolean(fakName && optName && optName === fakName);
      });
      if (parentFak) {
        const key = String(parentFak.id || parentFak.uuid || parentFak.raw_nama || "");
        if (key) ownFakultasMap.set(key, parentFak);
      }
    };

    userAssignedUnits.forEach(addFakultasFromUnit);
    if (ownFakultasMap.size === 0) {
      const directFU =
        user?.fakultas_unit || user?.id_fakultas_unit || user?.FakultasUnit;
      addFakultasFromUnit(directFU);
    }
    if (ownFakultasMap.size === 0 && userUnitData) {
      addFakultasFromUnit(userUnitData);
    }

    const ownFakultasList = Array.from(ownFakultasMap.values()).sort((a, b) =>
      (a.raw_nama || a.nama || "").localeCompare(b.raw_nama || b.nama || ""),
    );
    if (ownFakultasList.length === 0) {
      return { fakultas: [], prodis: [], all: [] };
    }

    const sameFakultasProdis = unitOptions
      .filter((u) => {
        if ((u.type || "").toLowerCase() !== "prodi") return false;
        return ownFakultasList.some((fak) => {
          const fKode = String(fak.kode_fakultas || "").trim();
          const pKode = String(u.kode_fakultas || "").trim();
          if (fKode && pKode) return fKode === pKode;
          const fName = String(fak.raw_nama || fak.nama || fak.fakultas || "")
            .toLowerCase()
            .trim();
          const pFak = String(u.fakultas || "").toLowerCase().trim();
          return Boolean(fName && pFak && pFak === fName);
        });
      })
      .sort((a, b) =>
        (a.nama || a.raw_nama || "").localeCompare(b.nama || b.raw_nama || ""),
      );

    return {
      fakultas: ownFakultasList,
      prodis: sameFakultasProdis,
      all: [...ownFakultasList, ...sameFakultasProdis],
    };
  }, [curRole, unitOptions, userAssignedUnits, user, userUnitData]);

  // Options unit untuk dropdown filter
  const unitFilterOptions = useMemo(() => {
    if (curRole === "fakultas") {
      if (fakultasOwnScope.fakultas.length === 0) return [];
      return [
        {
          id: "all",
          uuid: "all",
          label: "Semua Fakultas & Prodi",
          nama: "Semua Fakultas & Prodi",
          display_name: "Semua Fakultas & Prodi",
        },
        ...fakultasOwnScope.fakultas.map(formatUnitOption),
        ...fakultasOwnScope.prodis.map(formatUnitOption),
      ];
    }

    if (curRole === "upml") {
      if (userAssignedUnits.length > 0) {
        const formattedAssigned = userAssignedUnits.map(formatUnitOption);
        if (formattedAssigned.length === 1) return formattedAssigned;
        return [
          {
            id: "all",
            uuid: "all",
            label: "Semua Unit Penugasan",
            nama: "Semua Unit Penugasan",
            display_name: "Semua Unit Penugasan",
          },
          ...formattedAssigned,
        ];
      }
      return [];
    }

    if (curRole === "upmf") {
      // Hanya penugasan dengan target bertipe fakultas / sekolah
      const assignedFakultas = userAssignedUnits.filter((u) => {
        const t = (u.type || "").toLowerCase();
        return t === "fakultas" || t === "sekolah";
      });
      if (assignedFakultas.length > 0) {
        const formattedAssigned = assignedFakultas.map(formatUnitOption);
        if (formattedAssigned.length === 1) return formattedAssigned;
        return [
          {
            id: "all",
            uuid: "all",
            label: "Semua Fakultas Penugasan",
            nama: "Semua Fakultas Penugasan",
            display_name: "Semua Fakultas Penugasan",
          },
          ...formattedAssigned,
        ];
      }
      return [];
    }

    if (curRole === "upms") {
      if (userAssignedUnits.length > 0) {
        const formattedAssigned = userAssignedUnits.map(formatUnitOption);
        if (formattedAssigned.length === 1) return formattedAssigned;
        return [
          {
            id: "all",
            uuid: "all",
            label: "Semua Unit Penugasan",
            nama: "Semua Unit Penugasan",
            display_name: "Semua Unit Penugasan",
          },
          ...formattedAssigned,
        ];
      }
      // Jika tidak ada unit spesifik tapi memiliki penugasan UPMS di tahun ini (universal / tingkat universitas / sekolah):
      // Lanjut ke bawah agar menampilkan semua fakultas & unit
      if (!hasActiveRoleAssignment) {
        return [];
      }
    }

    // admin, verifikator umum, evaluator, anggaran, upms (universal)
    // Untuk admin, evaluator & anggaran: tampilkan fakultas, unit, dan prodi
    // DATA FAKULTAS HARUS PALING ATAS
    const includeProdi = isEvaluatorOrAnggaran || isAdmin || curRole === "admin";
    const fakultasUnits = [];
    const regularUnits = [];
    const prodiUnits = [];

    unitOptions.forEach((u) => {
      const t = (u.type || "").toLowerCase();
      if (t === "fakultas" || t === "sekolah") {
        fakultasUnits.push(u);
      } else if (t === "unit") {
        regularUnits.push(u);
      } else if (t === "prodi" && includeProdi) {
        prodiUnits.push(u);
      }
    });

    // Urutkan fakultas berdasarkan kode_fakultas (01, 02, ...), fallback ke nama
    fakultasUnits.sort((a, b) => {
      if (a.kode_fakultas && b.kode_fakultas) {
        return a.kode_fakultas.localeCompare(b.kode_fakultas, undefined, {
          numeric: true,
        });
      }
      return (a.raw_nama || a.nama || "").localeCompare(
        b.raw_nama || b.nama || "",
      );
    });

    // Urutkan unit secara alfabetis
    regularUnits.sort((a, b) =>
      (a.raw_nama || a.nama || "").localeCompare(b.raw_nama || b.nama || ""),
    );

    // Urutkan prodi secara alfabetis (sertakan jenjang agar deterministik)
    prodiUnits.sort((a, b) =>
      (a.nama || a.raw_nama || "").localeCompare(b.nama || b.raw_nama || ""),
    );

    const sortedUnits = includeProdi
      ? [...fakultasUnits, ...regularUnits, ...prodiUnits]
      : [...fakultasUnits, ...regularUnits];

    return [
      {
        id: "all",
        uuid: "all",
        label: includeProdi
          ? "Semua Unit / Fakultas / Prodi"
          : "Semua Unit / Fakultas",
        nama: includeProdi
          ? "Semua Unit / Fakultas / Prodi"
          : "Semua Unit / Fakultas",
        display_name: includeProdi
          ? "Semua Unit / Fakultas / Prodi"
          : "Semua Unit / Fakultas",
      },
      ...sortedUnits.map(formatUnitOption),
    ];
  }, [
    curRole,
    fakultasOwnScope,
    userAssignedUnits,
    unitOptions,
    hasActiveRoleAssignment,
    isEvaluatorOrAnggaran,
    isAdmin,
  ]);

  // Cek apakah dropdown unit/fakultas memilih item bertipe fakultas
  const isFakultasSelected = useMemo(() => {
    if (!selectedUnit || selectedUnit === "all") return false;
    const curUnit =
      unitOptions.find(
        (u) =>
          String(u.id) === String(selectedUnit) ||
          String(u.uuid) === String(selectedUnit),
      ) ||
      userAssignedUnits.find(
        (u) =>
          String(u.id) === String(selectedUnit) ||
          String(u.uuid) === String(selectedUnit),
      ) ||
      selectedUnitObj;

    const t = curUnit ? (curUnit.type || "").toLowerCase() : "";
    return t === "fakultas" || t === "sekolah";
  }, [selectedUnit, unitOptions, userAssignedUnits, selectedUnitObj]);

  // Reset prodi jika fakultas tidak dipilih
  useEffect(() => {
    if (!isFakultasSelected) {
      if (selectedProdi !== "all") {
        setSelectedProdi("all");
      }
      if (selectedProdiObj !== null) {
        setSelectedProdiObj(null);
      }
    }
  }, [isFakultasSelected, selectedProdi, selectedProdiObj]);

  // Options prodi untuk dropdown filter
  const prodiOptionsForFilter = useMemo(() => {
    // Kalau belum pilih item tipe fakultas, item prodi jangan ditampilkan
    if (!isFakultasSelected) {
      return [];
    }

    const curUnit =
      unitOptions.find(
        (u) =>
          String(u.id) === String(selectedUnit) ||
          String(u.uuid) === String(selectedUnit),
      ) ||
      userAssignedUnits.find(
        (u) =>
          String(u.id) === String(selectedUnit) ||
          String(u.uuid) === String(selectedUnit),
      ) ||
      selectedUnitObj;

    let prodis = unitOptions.filter(
      (u) => (u.type || "").toLowerCase() === "prodi",
    );

    if (curUnit) {
      // Filter prodi berdasarkan kode_fakultas dari fakultas yang dipilih
      prodis = prodis.filter((p) => {
        if (curUnit.kode_fakultas && p.kode_fakultas) {
          return (
            String(p.kode_fakultas).trim() ===
            String(curUnit.kode_fakultas).trim()
          );
        }
        // Fallback ke pencocokan nama fakultas
        const fName = (
          curUnit.raw_nama ||
          curUnit.nama ||
          curUnit.fakultas ||
          ""
        )
          .toLowerCase()
          .trim();
        const pFak = (p.fakultas || "").toLowerCase().trim();
        return (
          pFak === fName || (p.nama && p.nama.toLowerCase().includes(fName))
        );
      });
    }

    // Urutkan prodi secara alfabetis
    prodis.sort((a, b) =>
      (a.raw_nama || a.nama || "").localeCompare(b.raw_nama || b.nama || ""),
    );

    const mapped = prodis.map((p) => {
      const rawName = cleanDuplicateJenjang(p.raw_nama || p.nama);
      const labelWithJenjang = formatProdiWithJenjang(rawName, p.jenjang);
      const jenjangUpper = (p.jenjang || "").toUpperCase();
      return {
        ...p,
        badge: jenjangUpper || null,
        badgeClass: "bg-purple-50 text-purple-700 border border-purple-200",
        display_name: rawName,
        label: labelWithJenjang,
        nama: labelWithJenjang,
      };
    });

    return [
      {
        id: "all",
        uuid: "all",
        label: "Semua Program Studi",
        nama: "Semua Program Studi",
        display_name: "Semua Program Studi",
      },
      ...mapped,
    ];
  }, [
    unitOptions,
    selectedUnit,
    isFakultasSelected,
    userAssignedUnits,
    selectedUnitObj,
  ]);

  // Auto-select / jaga lingkup unit untuk fakultas, upml, upmf, dan upms
  useEffect(() => {
    if (curRole === "fakultas") {
      if (fakultasOwnScope.all.length > 0 && selectedUnit && selectedUnit !== "all") {
        const inScope = fakultasOwnScope.all.some(
          (u) =>
            String(u.id) === String(selectedUnit) ||
            String(u.uuid) === String(selectedUnit),
        );
        if (!inScope) {
          setSelectedUnit("all");
          setSelectedUnitObj(null);
        }
      }
      return;
    }

    if (curRole === "upms") {
      if (!hasActiveRoleAssignment) {
        if (selectedUnit !== "none") {
          setSelectedUnit("none");
          setSelectedUnitObj(null);
        }
        return;
      }

      if (userAssignedUnits.length > 0) {
        const exists = userAssignedUnits.some(
          (u) =>
            String(u.id) === String(selectedUnit) ||
            String(u.uuid) === String(selectedUnit),
        );
        if (!exists || selectedUnit === "none") {
          const first = userAssignedUnits[0];
          setSelectedUnit(String(first.id || first.uuid));
          setSelectedUnitObj(first);
        }
      } else {
        // Universal UPMS: default ke "all" (Semua Unit / Fakultas)
        if (selectedUnit === "none" || !selectedUnit) {
          setSelectedUnit("all");
          setSelectedUnitObj(null);
        }
      }
      return;
    }

    const isScoped = ["upml", "upmf"].includes(curRole);
    if (!isScoped) return;

    let available = userAssignedUnits;
    if (curRole === "upmf") {
      available = userAssignedUnits.filter((u) => {
        const t = (u.type || "").toLowerCase();
        return t === "fakultas" || t === "sekolah";
      });
    }

    if (available.length > 0) {
      const exists = available.some(
        (u) =>
          String(u.id) === String(selectedUnit) ||
          String(u.uuid) === String(selectedUnit),
      );
      if (!exists || selectedUnit === "all" || selectedUnit === "none") {
        const first = available[0];
        setSelectedUnit(String(first.id || first.uuid));
        setSelectedUnitObj(first);
      }
    } else {
      if (selectedUnit !== "none") {
        setSelectedUnit("none");
        setSelectedUnitObj(null);
      }
    }
  }, [curRole, fakultasOwnScope, userAssignedUnits, hasActiveRoleAssignment, selectedUnit]);

  // Handlers select filter
  const handleSelectUnit = (val) => {
    setSelectedUnitObj(val);
    setSelectedUnit(val ? String(val.id || val.uuid) : "all");
    setSelectedProdi("all");
    setSelectedProdiObj(null);
  };

  const handleSelectProdi = (val) => {
    setSelectedProdiObj(val);
    setSelectedProdi(val ? String(val.id || val.uuid) : "all");
  };

  // Fetch Master Options
  const fetchOptions = async () => {
    setLoadingOptions(true);
    try {
      const res = await apiClient.get("/proker_v3_options");
      const data = res.data;
      const units = (data.units || []).map((u) => {
        const type = (u.type || "").toLowerCase().trim();
        const jenjang = (u.jenjang || "").trim();
        const cleanName = cleanDuplicateJenjang(u.nama || "");
        const displayName = formatProdiWithJenjang(cleanName, jenjang, type);
        const isFakultas = type === "fakultas" || type === "sekolah";
        const isProdi = type === "prodi";
        const typeLabel = isFakultas ? "FAKULTAS" : isProdi ? "PRODI" : "UNIT";
        const badgeClass = isFakultas
          ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
          : isProdi
          ? "bg-purple-50 text-purple-700 border border-purple-200"
          : "bg-emerald-50 text-emerald-700 border border-emerald-200";

        return {
          ...u,
          raw_nama: cleanName,
          nama: displayName,
          label: displayName,
          name: displayName,
          display_name: displayName,
          type: type,
          fakultas: u.fakultas || "",
          jenjang: jenjang,
          kode_fakultas: u.kode_fakultas || "",
          badge: typeLabel,
          badgeClass: badgeClass,
        };
      });
      setUnitOptions(units);

      const rawTahuns = data.tahuns || [];
      const tahuns = [
        { id: "all", tahun: "all", label: "Semua Tahun", name: "Semua Tahun" },
        ...rawTahuns.map((t) => ({
          ...t,
          label: String(t.tahun),
          name: String(t.tahun),
        })),
      ];

      // Sertakan positionYear jika belum ada di list
      if (
        positionYear &&
        !tahuns.some((t) => String(t.tahun) === String(positionYear))
      ) {
        tahuns.push({
          id: String(positionYear),
          tahun: String(positionYear),
          label: String(positionYear),
          name: String(positionYear),
        });
      }

      setTahunOptions(tahuns);
      setStandarOptions(data.standars || []);
      setIndikatorOptions(data.indikators || []);
    } catch (e) {
      console.error("Failed to load options", e);
    } finally {
      setLoadingOptions(false);
    }
  };

  useEffect(() => {
    fetchOptions();
  }, []);

  const fuVal = String(
    user?.fakultas_unit || user?.id_fakultas_unit || user?.FakultasUnit || "",
  ).trim();
  const hasTarget = Boolean(
    userUnitData?.id ||
    userUnitData?.uuid ||
    (fuVal !== "" &&
      fuVal !== "0" &&
      fuVal !== "null" &&
      fuVal !== "undefined") ||
    (userAssignedUnits && userAssignedUnits.length > 0),
  );

  const excludedAddRoles = [
    "anggaran",
    "keuangan",
    "evaluator",
    "admin",
    "auditee",
    "auditor1",
    "auditor2",
    "upml",
    "upmf",
    "upms",
  ];

  // Cek apakah akun ini adalah akun UPM (upml, upmf, upms)
  const isUpmUser = useMemo(() => {
    if (isLevelUser) return false;
    return isUpm;
  }, [isLevelUser, isUpm]);

  // Tombol tambah program kerja ditiadakan; unit user mengambil top-down dari mata program
  const canAddProker = false;

  const isUnitUser = isLevelUser && !isUpmUser && hasTarget;
  const isVerifikatorUser = isVerifier || isUpm;
  const isAnggaranUser = isAnggaran;
  const isScheduleLocked =
    !isAdmin && Boolean(jadwalStatus?.has_schedule && !jadwalStatus?.is_open);

  // Khusus level user yang memiliki fakultas_unit (bukan admin, anggaran, evaluator, atau upm)
  const isUnitLevelUser = useMemo(() => {
    if (isAdmin || isAnggaran || isEvaluator || isUpmUser) return false;
    return Boolean(
      userUnitData?.id ||
        userUnitData?.uuid ||
        (fuVal !== "" &&
          fuVal !== "0" &&
          fuVal !== "null" &&
          fuVal !== "undefined"),
    );
  }, [isAdmin, isAnggaran, isEvaluator, isUpmUser, userUnitData, fuVal]);

  const isUserWithFakultasUnit = Boolean(isUnitUser || isUnitLevelUser);

  const defaultTabForRole =
    !isAdmin && (isVerifier || isAnggaran || isUpm || isUpmUser)
      ? "menunggu"
      : "semua";

  useEffect(() => {
    setActiveTab(defaultTabForRole);
  }, [level, defaultTabForRole]);

  const [unitPaguSummary, setUnitPaguSummary] = useState(null);
  const [loadingUnitPaguSummary, setLoadingUnitPaguSummary] = useState(false);

  const fetchUnitPaguSummary = useCallback(async () => {
    if (!isUnitLevelUser) {
      setUnitPaguSummary(null);
      return;
    }
    const unitId =
      userUnitData?.id || userUnitData?.uuid || user?.fakultas_unit;
    if (!unitId) return;

    const targetYear =
      selectedTahun && selectedTahun !== "all"
        ? selectedTahun
        : positionYear || "2027";

    setLoadingUnitPaguSummary(true);
    try {
      const res = await apiClient.get(
        `/proker_v3/unit_pagu_summary?id_fakultas_unit=${unitId}&tahun=${targetYear}`,
      );
      if (res?.data) {
        setUnitPaguSummary(res.data);
      }
    } catch (err) {
      console.error("Gagal mengambil summary pagu unit:", err);
    } finally {
      setLoadingUnitPaguSummary(false);
    }
  }, [
    isUnitLevelUser,
    userUnitData?.id,
    userUnitData?.uuid,
    user?.fakultas_unit,
    selectedTahun,
    positionYear,
  ]);

  useEffect(() => {
    fetchUnitPaguSummary();
  }, [fetchUnitPaguSummary]);

  // Cek apakah user berhak mengelola (edit/hapus) proker tertentu:
  // HANYA muncul di level user yang memiliki target fakultas_unit (bukan akun UPM dan tahun aktif harus cocok)
  const canManageProker = (r) => {
    if (isAdmin) return true;
    if (!isLevelUser || isUpmUser || !hasTarget) return false;
    if (!r) return false;

    // Pastikan tahun proker sesuai dengan positionYear yang sedang aktif di navbar
    if (positionYear && r.Tahun && String(positionYear) !== String(r.Tahun)) {
      return false;
    }

    const prokerFuId = String(r.IdFakultasUnit || r.id_fakultas_unit || "");
    const prokerFuUuid = String(
      r.UuidFakultasUnit || r.FakultasUnit || r.uuid_fakultas_unit || "",
    ).toLowerCase();
    const prokerFuName = String(
      r.NamaFakultasUnit || r.nama_fakultas_unit || "",
    )
      .trim()
      .toLowerCase();
    const effYear = String(r.Tahun || positionYear || "").trim();

    // 1. Cek dari penugasan ABAC (user.extra_role)
    if (Array.isArray(user?.extra_role) && user.extra_role.length > 0) {
      const match = user.extra_role.some((roleItem) => {
        const rYear = String(roleItem.tahun ?? roleItem.Tahun ?? "").trim();
        if (rYear && effYear && rYear !== effYear) return false;

        const rRole = String(roleItem.role ?? roleItem.Role ?? "")
          .toLowerCase()
          .trim();
        if (curRole !== "user" && rRole && rRole !== curRole) return false;

        const uId = roleItem.id_fakultas_unit ?? roleItem.IdFakultasUnit;
        if (uId && prokerFuId && String(uId) === prokerFuId) return true;

        const uUuid = String(
          roleItem.uuid_fakultas_unit ?? roleItem.UuidFakultasUnit ?? "",
        ).toLowerCase();
        if (uUuid && prokerFuUuid && uUuid === prokerFuUuid) return true;

        const uName = String(
          roleItem.nama_fakultas_unit ?? roleItem.NamaFakultasUnit ?? "",
        )
          .trim()
          .toLowerCase();
        if (
          uName &&
          prokerFuName &&
          (uName === prokerFuName ||
            prokerFuName.includes(uName) ||
            uName.includes(prokerFuName))
        )
          return true;

        return false;
      });
      if (match) return true;
    }

    // 2. Cek dari userAssignedUnits
    if (Array.isArray(userAssignedUnits) && userAssignedUnits.length > 0) {
      const match = userAssignedUnits.some((u) => {
        const uId = String(u.id || u.rawId || "");
        const uUuid = String(u.uuid || u.UUID || "").toLowerCase();
        const uName = String(u.raw_nama || u.nama || "")
          .trim()
          .toLowerCase();
        if (uId && prokerFuId && uId === prokerFuId) return true;
        if (uUuid && prokerFuUuid && uUuid === prokerFuUuid) return true;
        if (
          uName &&
          prokerFuName &&
          (uName === prokerFuName ||
            prokerFuName.includes(uName) ||
            uName.includes(prokerFuName))
        )
          return true;
        return false;
      });
      if (match) return true;
    }

    // 3. Cek dari field user langsung / userUnitData (hanya jika bukan akun UPM)
    if (!isUpmUser) {
      const directFu = String(
        user?.fakultas_unit ||
          user?.id_fakultas_unit ||
          user?.FakultasUnit ||
          userUnitData?.id ||
          userUnitData?.uuid ||
          "",
      ).trim();
      if (
        directFu &&
        directFu !== "0" &&
        directFu !== "null" &&
        directFu !== "undefined"
      ) {
        if (prokerFuId && directFu === prokerFuId) return true;
        if (prokerFuUuid && directFu.toLowerCase() === prokerFuUuid)
          return true;
        if (prokerFuName && directFu.toLowerCase() === prokerFuName)
          return true;
      }

      const directFuUuid = String(
        user?.uuid_fakultas_unit ||
          user?.UuidFakultasUnit ||
          userUnitData?.uuid ||
          "",
      ).toLowerCase();
      if (directFuUuid && prokerFuUuid && directFuUuid === prokerFuUuid)
        return true;

      const directFuName = String(
        user?.nama_fakultas_unit ||
          user?.NamaFakultasUnit ||
          userUnitData?.raw_nama ||
          userUnitData?.nama ||
          "",
      )
        .trim()
        .toLowerCase();
      if (
        directFuName &&
        prokerFuName &&
        (directFuName === prokerFuName ||
          prokerFuName.includes(directFuName) ||
          directFuName.includes(prokerFuName))
      )
        return true;
    }

    // Jika proker tidak memiliki ID/UUID unit, fallback cek apakah user memang memiliki target
    if (!prokerFuId && !prokerFuUuid && hasTarget) {
      return true;
    }

    return false;
  };

  // Table Endpoint query
  const tableEndpoint = useMemo(() => {
    const params = new URLSearchParams();

    const effTahun =
      selectedTahun && selectedTahun !== "all"
        ? selectedTahun
        : positionYear && positionYear !== "all"
          ? positionYear
          : null;
    if (effTahun) {
      params.append("filter_tahun", effTahun);
    }

    const isUnrestricted = isAnggaran || curRole === "evaluator" || isAdmin;
    const isScopedVerifier = ["upml", "upmf"].includes(curRole);

    if (curRole === "fakultas") {
      const selectedOwnFak =
        selectedUnit && selectedUnit !== "all" && selectedUnit !== "none"
          ? fakultasOwnScope.fakultas.find(
              (u) =>
                String(u.id) === String(selectedUnit) ||
                String(u.uuid) === String(selectedUnit),
            )
          : null;
      const selectedOwnProdi =
        selectedUnit && selectedUnit !== "all" && selectedUnit !== "none"
          ? fakultasOwnScope.prodis.find(
              (u) =>
                String(u.id) === String(selectedUnit) ||
                String(u.uuid) === String(selectedUnit),
            )
          : null;

      if (selectedOwnFak) {
        const fakId = String(selectedOwnFak.id || selectedOwnFak.uuid);
        params.append("filter_fakultas_unit", fakId);
        // Batasi hanya ke baris fakultas dirinya sendiri saat user eksplisit memilih item fakultas
        params.append("filter_prodi", fakId);
      } else if (selectedOwnProdi) {
        params.append(
          "filter_fakultas_unit",
          String(selectedOwnProdi.id || selectedOwnProdi.uuid),
        );
      } else {
        const allOwnFakIds = fakultasOwnScope.fakultas
          .map((u) => u.id || u.uuid)
          .filter(Boolean)
          .join(",");
        const fallbackFakId =
          allOwnFakIds ||
          userUnitData?.id ||
          userUnitData?.uuid ||
          user?.fakultas_unit ||
          user?.id_fakultas_unit ||
          user?.FakultasUnit ||
          "-1";
        params.append("filter_fakultas_unit", String(fallbackFakId));
      }

      if (activeTab && activeTab !== "semua" && activeTab !== "all") {
        params.append("filter_tab", activeTab);
      }
    } else if (isUnrestricted) {
      if (selectedUnit && selectedUnit !== "all" && selectedUnit !== "none") {
        params.append("filter_fakultas_unit", selectedUnit);
      }
      if (isFakultasSelected && selectedProdi && selectedProdi !== "all") {
        params.append("filter_prodi", selectedProdi);
      }
      if (
        (isVerifier || isAnggaran || isAdmin) &&
        activeTab &&
        activeTab !== "semua" &&
        activeTab !== "all"
      ) {
        params.append(
          "filter_tab",
          isAnggaran ? `anggaran:${activeTab}` : activeTab,
        );
      }
    } else if (curRole === "upms") {
      if (!hasActiveRoleAssignment) {
        params.append("filter_fakultas_unit", "-1");
      } else if (userAssignedUnits.length > 0) {
        if (selectedUnit === "none") {
          params.append("filter_fakultas_unit", "-1");
        } else if (selectedUnit && selectedUnit !== "all") {
          params.append("filter_fakultas_unit", selectedUnit);
        } else {
          const allIds = userAssignedUnits
            .map((u) => u.id)
            .filter(Boolean)
            .join(",");
          params.append("filter_fakultas_unit", allIds || "-1");
        }
      } else {
        // Universal UPMS (Tingkat Universitas / Sekolah):
        // Jika filter memilih unit/fakultas tertentu, kirimkan filter tersebut; jika "all", tampilkan semua tanpa dibatasi
        if (selectedUnit && selectedUnit !== "all" && selectedUnit !== "none") {
          params.append("filter_fakultas_unit", selectedUnit);
        }
      }

      if (isFakultasSelected && selectedProdi && selectedProdi !== "all") {
        params.append("filter_prodi", selectedProdi);
      }
      if (activeTab) {
        params.append("filter_tab", activeTab);
      }
    } else if (isScopedVerifier) {
      // UPML, UPMF: hanya tampilkan jika ada target penugasan di tahun ini
      let validAssigned = userAssignedUnits;
      if (curRole === "upmf") {
        validAssigned = userAssignedUnits.filter((u) => {
          const t = (u.type || "").toLowerCase();
          return t === "fakultas" || t === "sekolah";
        });
      }

      if (validAssigned.length === 0 || selectedUnit === "none") {
        params.append("filter_fakultas_unit", "-1");
      } else if (selectedUnit && selectedUnit !== "all") {
        params.append("filter_fakultas_unit", selectedUnit);
      } else {
        const allIds = validAssigned
          .map((u) => u.id)
          .filter(Boolean)
          .join(",");
        params.append("filter_fakultas_unit", allIds || "-1");
      }

      if (isFakultasSelected && selectedProdi && selectedProdi !== "all") {
        params.append("filter_prodi", selectedProdi);
      }
      if (activeTab) {
        params.append("filter_tab", activeTab);
      }
    } else {
      const targetUnitId =
        (selectedUnit && selectedUnit !== "all" && selectedUnit !== "none"
          ? selectedUnit
          : null) ||
        userUnitData?.id ||
        userUnitData?.uuid ||
        user?.fakultas_unit ||
        user?.id_fakultas_unit ||
        user?.FakultasUnit ||
        (Array.isArray(user?.extra_role) &&
          user.extra_role.find((r) => r.id_fakultas_unit || r.IdFakultasUnit)
            ?.id_fakultas_unit);
      if (targetUnitId) {
        params.append("filter_fakultas_unit", String(targetUnitId));
      }
      if (isFakultasSelected && selectedProdi && selectedProdi !== "all") {
        params.append("filter_prodi", selectedProdi);
      }
      if (activeTab && activeTab !== "semua" && activeTab !== "all") {
        params.append("filter_tab", activeTab);
      }
    }

    const qs = params.toString();
    return `/proker_v3s${qs ? `?${qs}` : ""}`;
  }, [
    selectedTahun,
    selectedUnit,
    selectedProdi,
    isFakultasSelected,
    isAdmin,
    isVerifier,
    isAnggaran,
    curRole,
    fakultasOwnScope,
    user,
    userUnitData,
    userAssignedUnits,
    hasActiveRoleAssignment,
    positionYear,
    activeTab,
  ]);

  const openCreate = () => {
    if (!canAddProker) {
      addToast(
        "warning",
        "Anda tidak memiliki hak akses untuk menambah program kerja",
      );
      return;
    }
    if (isScheduleLocked) {
      addToast(
        "error",
        jadwalStatus?.message ||
          "Penambahan program kerja saat ini ditutup sesuai jadwal.",
      );
      return;
    }
    setFormModalMode("create");
    setSelectedRow(null);
    setFormModalOpen(true);
  };

  const openEdit = (row) => {
    if (!canManageProker(row)) {
      addToast(
        "warning",
        "Akses ditolak: Edit program kerja hanya untuk level user pada unit yang ditugaskan",
      );
      return;
    }
    setFormModalMode("edit");
    setSelectedRow(row);
    setFormModalOpen(true);
  };

  const navigate = useNavigate();

  const openAktivitas = (row) => {
    if (row?.UUID) {
      const fuUuid =
        row?.UuidFakultasUnit ||
        row?.uuid_fakultas_unit ||
        row?.FakultasUnit;
      const fuQuery = fuUuid
        ? `?fakultas_unit=${fuUuid}`
        : row?.IdFakultasUnit
          ? `?id_fakultas_unit=${row.IdFakultasUnit}`
          : "";
      navigate(`/proker_v3/${row.UUID}/aktivitas${fuQuery}`);
    }
  };

  const openDokumen = (row) => {
    if (row?.UUID) {
      navigate(`/proker_v3/${row.UUID}/dokumen`);
    }
  };

  // Update Status Proker Handler (Button / Action in table)
  const handleUpdateStatus = async (row, nextStatus) => {
    if (nextStatus === "diajukan" && isScheduleLocked) {
      addToast(
        "error",
        formatTanggalBulanTahun(jadwalStatus?.message) ||
          `Pengajuan program kerja tahun ${row?.Tahun || selectedTahun} saat ini belum dibuka atau telah ditutup.`,
      );
      return;
    }
    try {
      const fd = new FormData();
      fd.append("status", nextStatus);
      if (row?.IdFakultasUnit) {
        fd.append("id_fakultas_unit", String(row.IdFakultasUnit));
      }
      await apiClient.put(`/proker_v3/${row.UUID}/status`, fd);
      addToast(
        "success",
        `Status program kerja berhasil diubah menjadi: ${nextStatus.toUpperCase()}`,
      );
      tableRef.current?.reload?.({ resetPage: false });
    } catch (err) {
      addToast(
        "error",
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          "Gagal memperbarui status",
      );
    }
  };

  // Verifikator (UPM / Evaluator) Verification Handler
  const handleVerifyVerifikator = async (row) => {
    try {
      const fd = new FormData();
      fd.append("status", "terima_verifikator");
      await apiClient.put(`/proker_v3/${row.UUID}/status`, fd);
      addToast(
        "success",
        `Program kerja "${row.NamaProgram}" berhasil disetujui (Terima Verifikator)`,
      );
      tableRef.current?.reload?.({ resetPage: false });
    } catch (err) {
      addToast(
        "error",
        err?.response?.data?.error ||
          err?.message ||
          "Gagal memverifikasi program kerja",
      );
    }
  };

  // Anggaran Verification Handlers
  const handleVerifyAnggaran = async (row) => {
    try {
      const fd = new FormData();
      fd.append("status", "terima_anggaran");
      await apiClient.put(`/proker_v3/${row.UUID}/status`, fd);
      addToast(
        "success",
        `Program kerja "${row.NamaProgram}" berhasil disetujui (Terima Anggaran)`,
      );
      tableRef.current?.reload?.({ resetPage: false });
    } catch (err) {
      addToast(
        "error",
        err?.response?.data?.error ||
          err?.message ||
          "Gagal memverifikasi anggaran",
      );
    }
  };

  // Toggle Beban Yayasan
  const handleToggleBebanYayasan = async (row) => {
    const uuid = row?.UUID;
    if (!uuid) return;
    const nextVal = !Boolean(row.BebanYayasan);
    setUpdatingBebanUuids((prev) => ({ ...prev, [uuid]: true }));
    try {
      const fd = new FormData();
      fd.append("beban_yayasan", nextVal ? "1" : "0");
      await apiClient.put(`/proker_v3/${uuid}/beban_yayasan`, fd);
      row.BebanYayasan = nextVal;
      addToast(
        "success",
        `Beban Yayasan ${nextVal ? "diaktifkan" : "dinonaktifkan"} untuk ${row.NamaProgram || "program kerja"}`,
      );
      tableRef.current?.reload?.({ resetPage: false });
      fetchUnitPaguSummary();
    } catch (err) {
      addToast(
        "error",
        err?.response?.data?.error ||
          err?.message ||
          "Gagal memperbarui status beban yayasan",
      );
    } finally {
      setUpdatingBebanUuids((prev) => {
        const copy = { ...prev };
        delete copy[uuid];
        return copy;
      });
    }
  };

  const handleToggleBatalProker = (row) => {
    if (Boolean(row.IsBatal)) {
      setBatalTargetProker(row);
      setConfirmUnbatalOpen(true);
    } else {
      setBatalTargetProker(row);
      setCatatanBatalInput("");
      setBatalModalOpen(true);
    }
  };

  const handleSubmitBatalProker = async () => {
    if (!batalTargetProker?.UUID) return;
    if (!catatanBatalInput.trim()) {
      addToast("warning", "Catatan alasan pembatalan program kerja wajib diisi");
      return;
    }
    setIsSubmittingBatal(true);
    try {
      const fd = new FormData();
      fd.append("is_batal", "1");
      fd.append("catatan_batal", catatanBatalInput.trim());
      await apiClient.put(`/proker_v3/${batalTargetProker.UUID}/batal`, fd);
      addToast(
        "success",
        `Program kerja "${batalTargetProker.NamaProgram}" berhasil dibatalkan`
      );
      setBatalModalOpen(false);
      setBatalTargetProker(null);
      setCatatanBatalInput("");
      tableRef.current?.reload?.({ resetPage: false });
      fetchUnitPaguSummary();
    } catch (err) {
      addToast(
        "error",
        err?.response?.data?.error ||
          err?.message ||
          "Gagal membatalkan program kerja"
      );
    } finally {
      setIsSubmittingBatal(false);
    }
  };

  const handleConfirmUnbatalProker = async () => {
    if (!batalTargetProker?.UUID) return;
    setIsSubmittingBatal(true);
    try {
      const fd = new FormData();
      fd.append("is_batal", "0");
      fd.append("catatan_batal", "");
      await apiClient.put(`/proker_v3/${batalTargetProker.UUID}/batal`, fd);
      addToast(
        "success",
        `Program kerja "${batalTargetProker.NamaProgram}" berhasil diaktifkan kembali`
      );
      setConfirmUnbatalOpen(false);
      setBatalTargetProker(null);
      tableRef.current?.reload?.({ resetPage: false });
      fetchUnitPaguSummary();
    } catch (err) {
      addToast(
        "error",
        err?.response?.data?.error ||
          err?.message ||
          "Gagal mengaktifkan kembali program kerja"
      );
    } finally {
      setIsSubmittingBatal(false);
    }
  };

  const handleOpenRejectModal = (row) => {
    setRejectingRow(row);
    setAlasanPenolakan("");
    setRejectModalOpen(true);
  };

  const handleSubmitRejectProker = async () => {
    if (!alasanPenolakan.trim()) {
      addToast("error", "Alasan penolakan wajib diisi");
      return;
    }
    try {
      setIsSubmittingReject(true);
      const fd = new FormData();
      fd.append("status", "ditolak");
      fd.append("catatan_penolakan", alasanPenolakan.trim());
      await apiClient.put(`/proker_v3/${rejectingRow.UUID}/status`, fd);
      addToast(
        "success",
        `Program kerja "${rejectingRow.NamaProgram}" berhasil ditolak`,
      );
      setRejectModalOpen(false);
      setRejectingRow(null);
      tableRef.current?.reload?.({ resetPage: false });
    } catch (err) {
      addToast(
        "error",
        err?.response?.data?.error ||
          err?.message ||
          "Gagal menolak program kerja",
      );
    } finally {
      setIsSubmittingReject(false);
    }
  };

  const handleOpenRevisiModal = (row) => {
    setRevisiRow(row);
    setCatatanRevisi("");
    setRevisiModalOpen(true);
  };

  const handleSubmitRevisi = async () => {
    if (!catatanRevisi.trim()) {
      addToast("error", "Catatan revisi wajib diisi");
      return;
    }
    if (!revisiRow?.UUID) return;
    try {
      setIsSubmittingRevisi(true);
      const fd = new FormData();
      fd.append("status", "revisi");
      fd.append("catatan_penolakan", catatanRevisi.trim());
      await apiClient.put(`/proker_v3/${revisiRow.UUID}/status`, fd);
      addToast(
        "success",
        `Program kerja "${revisiRow.NamaProgram}" berhasil diminta revisi`,
      );
      setRevisiModalOpen(false);
      setRevisiRow(null);
      setCatatanRevisi("");
      tableRef.current?.reload?.({ resetPage: false });
    } catch (err) {
      addToast(
        "error",
        err?.response?.data?.error ||
          err?.message ||
          "Gagal memproses revisi program kerja",
      );
    } finally {
      setIsSubmittingRevisi(false);
    }
  };

  const handleOpenRevisiDraft = (row) => {
    setRowToRevisiDraft(row);
    setAlasanRevisiDraft("");
    setRevisiDraftModalOpen(true);
  };

  const handleSubmitRevisiDraft = async () => {
    if (!rowToRevisiDraft?.UUID) return;
    try {
      setIsSubmittingRevisiDraft(true);
      const fd = new FormData();
      fd.append("status", "draft");
      if (alasanRevisiDraft.trim()) {
        fd.append("catatan_penolakan", alasanRevisiDraft.trim());
      }
      await apiClient.put(`/proker_v3/${rowToRevisiDraft.UUID}/status`, fd);
      addToast(
        "success",
        `Program kerja "${rowToRevisiDraft.NamaProgram}" berhasil dikembalikan ke status Draft`,
      );
      setRevisiDraftModalOpen(false);
      setRowToRevisiDraft(null);
      setAlasanRevisiDraft("");
      tableRef.current?.reload?.({ resetPage: false });
    } catch (err) {
      addToast(
        "error",
        err?.response?.data?.error ||
          err?.message ||
          "Gagal mengembalikan status ke Draft",
      );
    } finally {
      setIsSubmittingRevisiDraft(false);
    }
  };

  const openSoftDeleteModal = (row) => {
    setSoftDeleteRow(row);
    setAlasanHapus("");
    setSoftDeleteError("");
    setSoftDeleteModalOpen(true);
  };

  const closeSoftDeleteModal = () => {
    if (isSubmittingSoftDelete) return;
    setSoftDeleteModalOpen(false);
    setSoftDeleteRow(null);
    setAlasanHapus("");
    setSoftDeleteError("");
  };

  const handleSubmitSoftDelete = async (e) => {
    if (e) e.preventDefault();
    if (!softDeleteRow?.UUID) return;
    const trimmed = alasanHapus.trim();
    if (!trimmed) {
      setSoftDeleteError("Alasan penghapusan program kerja wajib diisi.");
      alasanHapusRef.current?.focus();
      return;
    }
    try {
      setIsSubmittingSoftDelete(true);
      setSoftDeleteError("");
      const fd = new FormData();
      fd.append("catatan", trimmed);
      await apiClient.delete(`/proker_v3/${softDeleteRow.UUID}`, {
        data: fd,
      });
      addToast(
        "success",
        `Program kerja "${softDeleteRow.NamaProgram}" dipindahkan ke tab Buang`,
      );
      setSoftDeleteModalOpen(false);
      setSoftDeleteRow(null);
      setAlasanHapus("");
      tableRef.current?.reload?.({ resetPage: true });
      fetchUnitPaguSummary();
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        "Gagal menghapus program kerja";
      setSoftDeleteError(msg);
      addToast("error", msg);
    } finally {
      setIsSubmittingSoftDelete(false);
    }
  };

  const deleteData = async () => {
    if (!selectedRow?.UUID) return;
    if (!canManageProker(selectedRow)) {
      addToast(
        "warning",
        "Akses ditolak: Hapus program kerja hanya untuk level user pada unit yang ditugaskan",
      );
      setConfirmDelete(false);
      return;
    }
    try {
      await apiClient.delete(`/proker_v3/${selectedRow.UUID}`);
      addToast("success", "Program kerja berhasil dihapus");
    } catch (err) {
      addToast("error", err?.message || "Layanan tidak dapat dihubungi");
    } finally {
      setConfirmDelete(false);
      tableRef.current?.reload?.({ resetPage: true });
      fetchUnitPaguSummary();
    }
  };

  const canUseBatch =
    isUnitUser ||
    (isVerifikatorUser && curRole !== "fakultas") ||
    isAnggaranUser ||
    isAdmin;

  // Clear selected prokers when filter or tab changes
  useEffect(() => {
    setSelectedUuids([]);
  }, [tableEndpoint, activeTab]);

  const isRowSelectable = (row) => {
    if (!row?.UUID) return false;
    if (activeTab === "buang" || Boolean(row.DeletedAt)) return false;
    const sMain = (row.Status || "").toLowerCase().trim();
    const sVerif = (row.StatusVerifikator || "").toLowerCase().trim();
    const sAngg = (row.StatusAnggaran || "").toLowerCase().trim();

    const isVerifierApproved =
      !sVerif.includes("parsial") &&
      sVerif !== "revisi" &&
      sMain !== "revisi" &&
      sVerif !== "ditolak" &&
      !sVerif.includes("ditolak") &&
      !sMain.includes("ditolak") &&
      (sVerif === "diterima evaluator" ||
        sVerif === "terima_verifikator" ||
        sVerif === "disetujui" ||
        sVerif.includes("diverifikasi") ||
        sMain === "disetujui" ||
        sMain === "terima_anggaran" ||
        sMain === "terima anggaran" ||
        sMain.includes("diverifikasi"));

    const isAnggaranApproved =
      !sAngg.includes("parsial") &&
      (sAngg === "terima_anggaran" ||
        sAngg === "terima anggaran" ||
        sAngg === "diterima" ||
        sAngg === "disetujui" ||
        sMain === "terima_anggaran" ||
        sMain === "terima anggaran");

    // 1. User yang memiliki fakultas_unit (Operator / Pengusul)
    if (isUnitUser) {
      if (!canManageProker(row)) return false;
      const totalAct = Number(row.TotalAktivitas || 0);
      const terimaAct = Number(row.TotalAktivitasTerimaVerifikator || 0);
      const diajukanAct = Number(row.TotalAktivitasDiajukanVerifikator || 0);
      const isParsial =
        sMain === "diterima_parsial" || sVerif.includes("parsial");
      const hasPartialPendingSubmit =
        isParsial && totalAct > terimaAct + diajukanAct;
      return (
        sMain === "draft" ||
        sMain === "ditolak" ||
        sMain.includes("ditolak") ||
        sMain === "revisi" ||
        hasPartialPendingSubmit ||
        sVerif === "revisi" ||
        sVerif.includes("ditolak")
      );
    }

    // 2. User level verifikator (UPM / Evaluator; fakultas tidak memiliki aksi verifikasi proker)
    if (isVerifikatorUser && curRole !== "fakultas") {
      if (activeTab === "menunggu") {
        return (
          !isVerifierApproved &&
          sMain !== "draft" &&
          sMain !== "revisi" &&
          sVerif !== "revisi"
        );
      }
      if (activeTab === "revisi") {
        return sVerif === "revisi" || sMain === "revisi";
      }
      if (activeTab === "terima") {
        return isVerifierApproved;
      }
      if (activeTab === "terima_parsial") {
        return sVerif === "diterima_parsial" || sMain === "diterima_parsial";
      }
      if (activeTab === "tolak") {
        return sVerif === "ditolak" || sMain.includes("ditolak");
      }
      return (
        sMain === "diajukan" || sVerif === "diajukan" || !isVerifierApproved
      );
    }

    // 3. User level anggaran
    if (isAnggaranUser) {
      if (!isVerifierApproved || sMain === "draft") return false;
      if (activeTab === "menunggu") {
        return (
          !isAnggaranApproved &&
          sAngg !== "ditolak" &&
          sAngg !== "revisi" &&
          sVerif !== "revisi" &&
          sMain !== "revisi"
        );
      }
      if (activeTab === "revisi") {
        return (
          sAngg === "revisi" || sVerif === "revisi" || sMain === "revisi"
        );
      }
      if (activeTab === "terima") {
        return isAnggaranApproved;
      }
      if (activeTab === "terima_parsial") {
        return sAngg === "diterima_parsial";
      }
      if (activeTab === "tolak") {
        return sAngg === "ditolak";
      }
      return true;
    }

    // 4. Admin
    if (isAdmin) {
      if (activeTab === "menunggu") {
        return (
          !isVerifierApproved &&
          sMain !== "draft" &&
          sMain !== "revisi" &&
          sVerif !== "revisi"
        );
      }
      if (activeTab === "revisi") {
        return (
          sVerif === "revisi" || sAngg === "revisi" || sMain === "revisi"
        );
      }
      if (activeTab === "terima") {
        return isVerifierApproved;
      }
      if (activeTab === "terima_parsial") {
        return sVerif === "diterima_parsial" || sMain === "diterima_parsial";
      }
      if (activeTab === "tolak") {
        return sVerif === "ditolak" || sMain.includes("ditolak");
      }
      return true;
    }

    return false;
  };

  const selectableRowsOnPage = useMemo(() => {
    return (currentPageRows || []).filter(isRowSelectable);
  }, [
    currentPageRows,
    isUnitUser,
    isVerifikatorUser,
    isAnggaranUser,
    isAdmin,
    activeTab,
  ]);

  const selectableUuidsOnPage = useMemo(() => {
    return selectableRowsOnPage.map((r) => r.UUID);
  }, [selectableRowsOnPage]);

  const selectedRows = useMemo(() => {
    return (currentPageRows || []).filter((r) => selectedUuids.includes(r.UUID));
  }, [currentPageRows, selectedUuids]);

  const canBatchTerimaAnggaran = useMemo(() => {
    if (!isAnggaranUser) return false;
    if (activeTab === "terima" || activeTab === "tolak") return false;
    if (selectedRows.length > 0) {
      return selectedRows.some((r) => {
        const sAngg = String(
          r?.StatusAnggaran || r?.status_anggaran || "",
        )
          .trim()
          .toLowerCase();
        const sMain = String(r?.Status || r?.status || "").trim().toLowerCase();
        const isAnggaranApproved =
          sAngg === "terima_anggaran" ||
          sAngg === "disetujui" ||
          sMain === "terima_anggaran" ||
          sMain === "terima anggaran";
        return !isAnggaranApproved;
      });
    }
    return activeTab !== "terima" && activeTab !== "tolak";
  }, [isAnggaranUser, activeTab, selectedRows]);

  const isAllSelected =
    selectableUuidsOnPage.length > 0 &&
    selectableUuidsOnPage.every((id) => selectedUuids.includes(id));

  const isIndeterminate =
    !isAllSelected &&
    selectableUuidsOnPage.some((id) => selectedUuids.includes(id));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedUuids((prev) =>
        prev.filter((id) => !selectableUuidsOnPage.includes(id)),
      );
    } else {
      setSelectedUuids((prev) =>
        Array.from(new Set([...prev, ...selectableUuidsOnPage])),
      );
    }
  };

  const handleToggleSelectRow = (uuid) => {
    setSelectedUuids((prev) =>
      prev.includes(uuid) ? prev.filter((id) => id !== uuid) : [...prev, uuid],
    );
  };

  // Handler: Batch Ajukan Program Kerja (Khusus user yang memiliki fakultas_unit)
  const handleBatchAjukan = async () => {
    if (selectedUuids.length === 0) return;
    if (isScheduleLocked) {
      addToast(
        "error",
        formatTanggalBulanTahun(jadwalStatus?.message) ||
          `Pengajuan program kerja tahun ${selectedTahun} saat ini belum dibuka atau telah ditutup.`,
      );
      return;
    }
    setIsBatchProcessing(true);
    let successCount = 0;
    let failCount = 0;

    await Promise.allSettled(
      selectedUuids.map(async (uuid) => {
        try {
          const fd = new FormData();
          fd.append("status", "diajukan");
          await apiClient.put(`/proker_v3/${uuid}/status`, fd);
          successCount++;
        } catch (err) {
          failCount++;
        }
      }),
    );

    if (successCount > 0) {
      addToast(
        "success",
        `Berhasil mengajukan ${successCount} program kerja${failCount > 0 ? ` (${failCount} gagal)` : ""}.`,
      );
    } else {
      addToast("error", "Gagal mengajukan program kerja yang dipilih.");
    }

    setSelectedUuids([]);
    setIsBatchProcessing(false);
    tableRef.current?.reload?.({ resetPage: false });
  };

  // Handler: Batch Terima Verifikator
  const handleBatchTerimaVerifikator = async () => {
    if (selectedUuids.length === 0) return;
    setIsBatchProcessing(true);
    let successCount = 0;
    let failCount = 0;

    await Promise.allSettled(
      selectedUuids.map(async (uuid) => {
        try {
          const fd = new FormData();
          fd.append("status", "terima_verifikator");
          await apiClient.put(`/proker_v3/${uuid}/status`, fd);
          successCount++;
        } catch (err) {
          failCount++;
        }
      }),
    );

    if (successCount > 0) {
      addToast(
        "success",
        `Berhasil menyetujui (Terima Verifikator) ${successCount} program kerja${failCount > 0 ? ` (${failCount} gagal)` : ""}.`,
      );
    } else {
      addToast("error", "Gagal memverifikasi program kerja yang dipilih.");
    }

    setSelectedUuids([]);
    setIsBatchProcessing(false);
    tableRef.current?.reload?.({ resetPage: false });
  };

  // Handler: Batch Terima Anggaran
  const handleBatchTerimaAnggaran = async () => {
    if (selectedUuids.length === 0) return;
    setIsBatchProcessing(true);
    let successCount = 0;
    let failCount = 0;

    const targetUuids =
      selectedRows.length > 0
        ? selectedRows
            .filter((r) => {
              const sAngg = String(
                r?.StatusAnggaran || r?.status_anggaran || "",
              )
                .trim()
                .toLowerCase();
              const sMain = String(r?.Status || r?.status || "").trim().toLowerCase();
              const isAnggaranApproved =
                sAngg === "terima_anggaran" ||
                sAngg === "disetujui" ||
                sMain === "terima_anggaran" ||
                sMain === "terima anggaran";
              return !isAnggaranApproved;
            })
            .map((r) => r.UUID)
        : selectedUuids;

    if (targetUuids.length === 0) {
      setIsBatchProcessing(false);
      return;
    }

    await Promise.allSettled(
      targetUuids.map(async (uuid) => {
        try {
          const fd = new FormData();
          fd.append("status", "terima_anggaran");
          await apiClient.put(`/proker_v3/${uuid}/status`, fd);
          successCount++;
        } catch (err) {
          failCount++;
        }
      }),
    );

    if (successCount > 0) {
      addToast(
        "success",
        `Berhasil menyetujui (Terima Anggaran) ${successCount} program kerja${failCount > 0 ? ` (${failCount} gagal)` : ""}.`,
      );
    } else {
      addToast(
        "error",
        "Gagal memverifikasi anggaran program kerja yang dipilih.",
      );
    }

    setSelectedUuids([]);
    setIsBatchProcessing(false);
    tableRef.current?.reload?.({ resetPage: false });
  };

  // Handler: Batch Submit Tolak (Verifikator & Anggaran)
  const handleBatchSubmitReject = async () => {
    if (!batchRejectReason.trim()) {
      addToast("error", "Alasan penolakan wajib diisi");
      return;
    }
    if (selectedUuids.length === 0) return;

    setIsSubmittingBatchReject(true);
    let successCount = 0;
    let failCount = 0;

    await Promise.allSettled(
      selectedUuids.map(async (uuid) => {
        try {
          const fd = new FormData();
          fd.append("status", "ditolak");
          fd.append("catatan_penolakan", batchRejectReason.trim());
          await apiClient.put(`/proker_v3/${uuid}/status`, fd);
          successCount++;
        } catch (err) {
          failCount++;
        }
      }),
    );

    if (successCount > 0) {
      addToast(
        "success",
        `Berhasil menolak ${successCount} program kerja${failCount > 0 ? ` (${failCount} gagal)` : ""}.`,
      );
    } else {
      addToast("error", "Gagal menolak program kerja yang dipilih.");
    }

    setBatchRejectModalOpen(false);
    setBatchRejectReason("");
    setSelectedUuids([]);
    setIsSubmittingBatchReject(false);
    tableRef.current?.reload?.({ resetPage: false });
  };

  // Handler: Batch Submit Revisi ke Draft (Verifikator & Anggaran)
  const handleBatchSubmitRevisiDraft = async () => {
    if (selectedUuids.length === 0) return;
    setIsSubmittingBatchRevisi(true);
    let successCount = 0;
    let failCount = 0;

    await Promise.allSettled(
      selectedUuids.map(async (uuid) => {
        try {
          const fd = new FormData();
          fd.append("status", "draft");
          if (batchRevisiReason.trim()) {
            fd.append("catatan_penolakan", batchRevisiReason.trim());
          }
          await apiClient.put(`/proker_v3/${uuid}/status`, fd);
          successCount++;
        } catch (err) {
          failCount++;
        }
      }),
    );

    if (successCount > 0) {
      addToast(
        "success",
        `Berhasil mengembalikan ${successCount} program kerja ke status Draft${failCount > 0 ? ` (${failCount} gagal)` : ""}.`,
      );
    } else {
      addToast("error", "Gagal mengembalikan program kerja ke status Draft.");
    }

    setBatchRevisiModalOpen(false);
    setBatchRevisiReason("");
    setSelectedUuids([]);
    setIsSubmittingBatchRevisi(false);
    tableRef.current?.reload?.({ resetPage: false });
  };

  const handleSwotButtonClick = (groupKey, row, unitName) => {
    const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
    if (isMobile) {
      setMobileSwotModal({
        isOpen: true,
        groupKey,
        row,
        unitName,
      });
    } else {
      setExpandedSwotGroup((prev) => (prev === groupKey ? null : groupKey));
    }
  };

  const renderGroupHeader = (groupKey, firstRow, items, colSpan) => {
    const type = (firstRow.TypeFakultasUnit || "").toLowerCase();
    const isFak = type === "fakultas" || type === "sekolah";
    const isProdi = type === "prodi";
    const rawUnitName =
      firstRow.nama_fakultas_unit_prodi ||
      firstRow.NamaFakultasUnit ||
      firstRow.nama_fakultas_unit ||
      "";
    const cleanName = cleanDuplicateJenjang(rawUnitName);
    const displayUnit =
      (isProdi
        ? formatProdiWithJenjang(cleanName, firstRow.JenjangFakultasUnit)
        : cleanName) || "Target Tidak Diketahui";
    const badgeType = isFak ? "Fakultas" : isProdi ? "Prodi" : "Unit / Lembaga";
    const isExpanded = expandedSwotGroup === groupKey;

    // Perhitungan akumulasi anggaran per grup (unit/prodi)
    const totalAnggaranGroup = (items || []).reduce(
      (sum, r) => sum + (Number(r.TotalAnggaran) || Number(r.Anggaran) || 0),
      0
    );
    const totalRealisasiGroup = (items || []).reduce(
      (sum, r) =>
        sum +
        (r.HasRealisasi && r.TotalRealisasi !== undefined && r.TotalRealisasi !== null
          ? Number(r.TotalRealisasi)
          : Number(r.TotalRealisasi || r.TotalAnggaran || r.Anggaran || 0)),
      0
    );

    return (
      <React.Fragment key={`group-header-${groupKey}`}>
        <tr className="bg-slate-100/90 border-t-2 border-b border-slate-300">
          <td colSpan={colSpan} className="px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              {/* Info Nama Unit / Fakultas / Prodi & Badge Type */}
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-purple-700 shrink-0" />
                <span className="font-bold text-gray-900 text-sm">
                  {displayUnit}
                </span>
                {firstRow.ParentFakultas && isProdi && (
                  <span className="text-xs text-gray-500 font-medium">
                    ({firstRow.ParentFakultas})
                  </span>
                )}
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                    isFak
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                      : isProdi
                        ? "bg-purple-50 text-purple-700 border-purple-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                  }`}
                >
                  {badgeType}
                </span>

                {isEvaluator && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSwotButtonClick(groupKey, firstRow, displayUnit)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white text-purple-700 border border-purple-200 hover:bg-purple-50 active:bg-purple-100 shadow-2xs transition cursor-pointer"
                    title="Klik untuk membuka Analisis SWOT target ini"
                  >
                    <Activity className="w-3.5 h-3.5 text-purple-600" />
                    <span>Analisis SWOT</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 hidden md:inline transition-transform duration-200 ${
                        isExpanded ? "rotate-180 text-purple-700" : "text-gray-400"
                      }`}
                    />
                  </button>
                )}
              </div>

              {/* Khusus Level Anggaran & Admin: Total Anggaran Keseluruhan & Total Realisasi */}
              {(isAnggaran || isAdmin) && (
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-purple-50/90 border border-purple-200 text-xs shadow-2xs font-mono"
                    title={`Total usulan anggaran keseluruhan untuk ${displayUnit}`}
                  >
                    <Coins className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span className="text-gray-600 font-sans text-[11px] font-medium">
                      Total Anggaran Keseluruhan:
                    </span>
                    <span className="font-extrabold text-purple-900">
                      {formatRupiah(totalAnggaranGroup)}
                    </span>
                  </div>

                  <div
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50/90 border border-emerald-200 text-xs shadow-2xs font-mono"
                    title={`Total anggaran yang direalisasikan untuk ${displayUnit}`}
                  >
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="text-gray-600 font-sans text-[11px] font-medium">
                      Total yg Direalisasikan:
                    </span>
                    <span className="font-extrabold text-emerald-800">
                      {formatRupiah(totalRealisasiGroup)}
                    </span>
                  </div>

                  {firstRow.HasPagu && firstRow.PaguUnit > 0 && (
                    <div
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs shadow-2xs font-mono border ${
                        firstRow.IsMelebihiPagu || (totalRealisasiGroup > Number(firstRow.PaguUnit))
                          ? "bg-rose-50 border-rose-200 text-rose-800"
                          : "bg-blue-50 border-blue-200 text-blue-800"
                      }`}
                      title={`Pagu Anggaran Unit (${firstRow.Tahun || ""}): ${formatRupiah(firstRow.PaguUnit)}`}
                    >
                      <span className="text-gray-600 font-sans text-[11px] font-medium">
                        Pagu:
                      </span>
                      <span className="font-bold">
                        {formatRupiah(firstRow.PaguUnit)}
                      </span>
                      {(firstRow.IsMelebihiPagu || (totalRealisasiGroup > Number(firstRow.PaguUnit))) && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">
                          Diluar Budget
                        </span>
                      )}
                    </div>
                  )}

                  <span className="text-[11px] font-medium text-gray-500 font-mono bg-white px-2 py-0.5 rounded-lg border border-gray-200 shadow-2xs">
                    {items.length} Proker
                  </span>
                </div>
              )}
            </div>
          </td>
        </tr>
        {isEvaluator && isExpanded && (
          <tr className="bg-slate-50 border-b-2 border-purple-200 hidden md:table-row">
            <td colSpan={colSpan} className="p-4">
              <ProkerV3SwotView
                fakultasUnitId={
                  firstRow.UuidFakultasUnit || firstRow.IdFakultasUnit
                }
                targetName={displayUnit}
                tahun={
                  selectedTahun && selectedTahun !== "all"
                    ? selectedTahun
                    : positionYear || firstRow.Tahun || "2026"
                }
              />
            </td>
          </tr>
        )}
      </React.Fragment>
    );
  };

  const listColumns = [
    ...(canUseBatch
      ? [
          {
            key: "checkbox_select",
            label: (
              <div className="flex items-center justify-center">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = isIndeterminate;
                  }}
                  onChange={handleToggleSelectAll}
                  disabled={selectableUuidsOnPage.length === 0}
                  className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500 border-gray-300 cursor-pointer disabled:opacity-40"
                  title="Pilih Semua Program Kerja di Halaman Ini"
                />
              </div>
            ),
            width: "44px",
            minWidth: "44px",
            className: "text-center !px-2",
            renderKey: (r) => {
              const selectable = isRowSelectable(r);
              if (!selectable) {
                return (
                  <div className="flex items-center justify-center">
                    <span className="text-gray-300 font-mono text-xs">-</span>
                  </div>
                );
              }
              const checked = selectedUuids.includes(r.UUID);
              return (
                <div
                  className="flex items-center justify-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleSelectRow(r.UUID)}
                    className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500 border-gray-300 cursor-pointer"
                  />
                </div>
              );
            },
          },
        ]
      : []),
    {
      key: "no_proker",
      label: "No.",
      width: "50px",
      minWidth: "50px",
      renderKey: (r) => (
        <span className="font-mono font-bold text-xs text-gray-700 bg-gray-100 px-2 py-0.5 rounded">
          {r.NoProker || 1}
        </span>
      ),
    },
    ...(!isUpm
      ? [
          {
            key: "aksi",
            label: "Aksi",
            width: "170px",
            minWidth: "170px",
            renderKey: (r) => {
              if (isUpm) return null;
              const sVerif = (r.StatusVerifikator || "").toLowerCase().trim();
              const sMain = (r.Status || "").toLowerCase().trim();
              const sAngg = (r.StatusAnggaran || "").toLowerCase().trim();

              const isVerifierApproved =
                !sVerif.includes("parsial") &&
                sVerif !== "revisi" &&
                sMain !== "revisi" &&
                sVerif !== "ditolak" &&
                !sVerif.includes("ditolak") &&
                !sMain.includes("ditolak") &&
                (sVerif === "diterima evaluator" ||
                  sVerif === "terima_verifikator" ||
                  sVerif === "disetujui" ||
                  sVerif.includes("diverifikasi") ||
                  sMain === "disetujui" ||
                  sMain === "terima_anggaran" ||
                  sMain === "terima anggaran" ||
                  sMain.includes("diverifikasi"));

              const isAnggaranApproved =
                !sAngg.includes("parsial") &&
                (sAngg === "terima_anggaran" ||
                  sAngg === "terima anggaran" ||
                  sAngg === "diterima" ||
                  sAngg === "disetujui" ||
                  sMain === "terima_anggaran" ||
                  sMain === "terima anggaran");

              // Button State History (Always present)
              const historyBtn = (
                <Tooltip title="Riwayat State & Validasi">
                  <button
                    type="button"
                    onClick={() => {
                      setHistoryItem({ uuid: r.UUID, title: r.NamaProgram });
                      setHistoryDrawerOpen(true);
                    }}
                    className="p-1.5 rounded-lg text-purple-600 bg-white hover:bg-purple-50 border border-purple-200 hover:border-purple-300 transition cursor-pointer shadow-2xs shrink-0 inline-flex items-center justify-center"
                    title="Riwayat State & Validasi"
                  >
                    <Clock className="w-3.5 h-3.5" />
                  </button>
                </Tooltip>
              );

              if (activeTab === "buang" || Boolean(r.DeletedAt)) {
                return (
                  <div className="flex items-center gap-1.5 flex-nowrap">
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200 whitespace-nowrap">
                      <Trash2 className="w-3 h-3 text-rose-700 shrink-0" />
                      <span>Dihapus</span>
                    </span>
                    {historyBtn}
                  </div>
                );
              }

              // Khusus level Admin: hanya menampilkan riwayat (history) saja
              if (isAdmin) {
                return (
                  <div className="flex items-center gap-1.5 flex-nowrap">
                    {historyBtn}
                  </div>
                );
              }

              // 1. Role Anggaran / Keuangan:
              // TOMBOL "TERIMA ANGGARAN" DAN "TOLAK ANGGARAN" HANYA MUNCUL DI LEVEL ANGGARAN
              if (isAnggaran) {
                if (!isVerifierApproved || sMain === "draft") {
                  return (
                    <div className="flex items-center gap-1.5 flex-nowrap">
                      <span className="text-[11px] text-gray-400 italic font-medium whitespace-nowrap">
                        {sMain === "draft"
                          ? "Draf (Belum diajukan)"
                          : "Menunggu Verifikator Anggaran"}
                      </span>
                      {historyBtn}
                    </div>
                  );
                }

                if (isAnggaranApproved) {
                  return (
                    <div className="flex items-center gap-1.5 flex-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Diterima Anggaran</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenRevisiDraft(r)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-2xs transition cursor-pointer shrink-0 whitespace-nowrap"
                        title="Kembalikan Status Program Kerja ke Draft untuk Direvisi Pengaju"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Revisi ke Draft</span>
                      </button>
                      {historyBtn}
                    </div>
                  );
                }

                if (sAngg === "ditolak") {
                  return (
                    <div className="flex items-center gap-1.5 flex-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200 whitespace-nowrap">
                        <X className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <span>Ditolak Anggaran</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenRevisiDraft(r)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-2xs transition cursor-pointer shrink-0 whitespace-nowrap"
                        title="Kembalikan Status Program Kerja ke Draft untuk Direvisi Pengaju"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Revisi ke Draft</span>
                      </button>
                      {historyBtn}
                    </div>
                  );
                }

                // Verifier sudah approve, anggaran belum verifikasi:
                return (
                  <div className="flex items-center gap-1.5 flex-nowrap">
                    <button
                      type="button"
                      onClick={() => handleVerifyAnggaran(r)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition cursor-pointer shrink-0 whitespace-nowrap"
                      title="Verifikasi & Terima Anggaran Program Kerja"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Terima Anggaran</span>
                    </button>
                    {/* Tombol Tolak Anggaran di-hide sesuai request (kode di-komentar & tidak dieksekusi)
                    <button
                      type="button"
                      onClick={() => handleOpenRejectModal(r)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-2xs transition cursor-pointer shrink-0 whitespace-nowrap"
                      title="Tolak Program Kerja ini"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Tolak Anggaran</span>
                    </button>
                    */}
                    {historyBtn}
                  </div>
                );
              }

              // Evaluator dan role Fakultas tidak memiliki aksi Terima/Tolak/Revisi di level program kerja
              if (isEvaluator || curRole === "fakultas") {
                return (
                  <div className="flex items-center gap-1.5 flex-nowrap">
                    {historyBtn}
                  </div>
                );
              }

              // 2. Role Verifier (upml, upmf, upms, fakultas) & Admin:
              // TOMBOL "TERIMA VERIFIKATOR" DAN "TOLAK VERIFIKATOR" HANYA MUNCUL DI LEVEL VERIFIKATOR / ADMIN
              if (isVerifier || isAdmin) {
                if (isVerifierApproved) {
                  return (
                    <div className="flex items-center gap-1.5 flex-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Diterima Verifikator</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenRevisiDraft(r)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-2xs transition cursor-pointer shrink-0 whitespace-nowrap"
                        title="Kembalikan Status Program Kerja ke Draft untuk Direvisi Pengaju"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Revisi ke Draft</span>
                      </button>
                      {historyBtn}
                    </div>
                  );
                }

                if (sVerif === "ditolak") {
                  return (
                    <div className="flex items-center gap-1.5 flex-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200 whitespace-nowrap">
                        <X className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <span>Ditolak Verifikator</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenRevisiDraft(r)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-2xs transition cursor-pointer shrink-0 whitespace-nowrap"
                        title="Kembalikan Status Program Kerja ke Draft untuk Direvisi Pengaju"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Revisi ke Draft</span>
                      </button>
                      {historyBtn}
                    </div>
                  );
                }

                if (sVerif === "revisi" || sMain === "revisi") {
                  return (
                    <div className="flex items-center gap-1.5 flex-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
                        <RotateCcw className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>Menunggu Revisi Pengusul</span>
                      </span>
                      {historyBtn}
                    </div>
                  );
                }

                // HANYA MUNCUL JIKA STATUS DIAJUKAN (bukan draft!)
                if (
                  (sMain === "diajukan" || sVerif === "diajukan") &&
                  sMain !== "draft"
                ) {
                  return (
                    <div className="flex items-center gap-1.5 flex-nowrap">
                      <button
                        type="button"
                        onClick={() => handleVerifyVerifikator(r)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition cursor-pointer shrink-0 whitespace-nowrap"
                        title="Terima Verifikator Program Kerja"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Terima Verifikator</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenRevisiModal(r)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-2xs transition cursor-pointer shrink-0 whitespace-nowrap"
                        title="Minta Revisi Program Kerja"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Revisi</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenRejectModal(r)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-2xs transition cursor-pointer shrink-0 whitespace-nowrap"
                        title="Tolak Verifikator Program Kerja"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Tolak Verifikator</span>
                      </button>
                      {historyBtn}
                    </div>
                  );
                }

                // Jika masih draft / belum diajukan: jika bukan admin, tampilkan label Draf.
                // Jika admin, izinkan lanjut ke bawah (userCanManage) agar tombol Ajukan muncul.
                if (!isAdmin) {
                  return (
                    <div className="flex items-center gap-1.5 flex-nowrap">
                      <span className="text-[11px] text-gray-400 italic font-medium whitespace-nowrap">
                        Draf (Belum diajukan)
                      </span>
                      {historyBtn}
                    </div>
                  );
                }
              }

              // 3. Level Pengelola Target Unit (User)
              const userCanManage = canManageProker(r);
              const totalAct = Number(r.TotalAktivitas || 0);
              const terimaAct = Number(r.TotalAktivitasTerimaVerifikator || 0);
              const diajukanAct = Number(
                r.TotalAktivitasDiajukanVerifikator || 0,
              );
              const isParsial =
                sMain === "diterima_parsial" || sVerif.includes("parsial");
              const hasPartialPendingSubmit =
                isParsial && totalAct > terimaAct + diajukanAct;
              const isPartialAllSubmitted =
                isParsial &&
                diajukanAct > 0 &&
                totalAct <= terimaAct + diajukanAct;

              return (
                <div className="flex items-center gap-1.5 flex-nowrap">
                  {/* Tombol Ajukan / Ajukan Kembali HANYA muncul di level user yg memiliki target fakultas_unit */}
                  {userCanManage &&
                    (sMain === "draft" ||
                      sMain === "ditolak" ||
                      sMain === "revisi" ||
                      hasPartialPendingSubmit ||
                      sVerif === "revisi" ||
                      sVerif.includes("ditolak")) && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(r, "diajukan")}
                        disabled={isScheduleLocked}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold shadow-2xs transition shrink-0 whitespace-nowrap ${
                          isScheduleLocked
                            ? "bg-gray-200 text-gray-400 border border-gray-300 cursor-not-allowed shadow-none"
                            : isParsial || sVerif === "revisi" || sMain === "revisi" || sVerif.includes("ditolak")
                            ? "bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
                            : "bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                        }`}
                        title={
                          isScheduleLocked
                            ? jadwalStatus?.message ||
                              "Pengajuan ditutup sesuai jadwal"
                            : isParsial || sVerif === "revisi" || sMain === "revisi" || sVerif.includes("ditolak")
                            ? "Ajukan kembali perbaikan aktivitas ke evaluator"
                            : "Ajukan program kerja ke pimpinan/verifikator"
                        }
                      >
                        <Send className="w-3 h-3" />
                        <span>
                          {isParsial || sVerif === "revisi" || sMain === "revisi" || sVerif.includes("ditolak")
                            ? "Ajukan Kembali"
                            : "Ajukan"}
                        </span>
                      </button>
                    )}

                  {/* Level User: Batal Pengajuan (kembalikan ke Draft) */}
                  {userCanManage &&
                    ((sMain === "diajukan" || sVerif === "diajukan") &&
                      !isVerifierApproved &&
                      !isParsial ||
                      isPartialAllSubmitted) && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(r, "draft")}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300 transition cursor-pointer shrink-0 whitespace-nowrap"
                        title="Batalkan pengajuan dan kembalikan ke Draf"
                      >
                        <RotateCcw className="w-3 h-3 text-gray-500" />
                        <span>Batal</span>
                      </button>
                    )}

                  {historyBtn}
                </div>
              );
            },
          },
        ]
      : []),
    {
      key: "Tahun",
      label: "Tahun",
      width: "65px",
      minWidth: "65px",
      renderKey: (r) => (
        <span className="font-semibold text-xs text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded font-mono">
          {r.Tahun || "2026"}
        </span>
      ),
    },
    {
      key: "aktivitas_dokumen",
      label: "Aktivitas & Dokumen",
      minWidth: "155px",
      renderKey: (r) => {
        if (activeTab === "buang" || Boolean(r.DeletedAt)) {
          return (
            <div className="flex flex-col gap-1.5 w-full text-xs text-gray-600">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-gray-100 border border-gray-200 font-medium whitespace-nowrap">
                <Layers className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                <span>
                  <b className="font-bold text-gray-800">{r.TotalAktivitas || 0}</b> Aktivitas
                </span>
              </span>
              {(r.TotalDokumen || 0) > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-gray-100 border border-gray-200 font-medium whitespace-nowrap">
                  <FileText className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                  <span>
                    <b className="font-bold text-gray-800">{r.TotalDokumen || 0}</b> Dokumen
                  </span>
                </span>
              )}
            </div>
          );
        }

        const sAngg = (r.StatusAnggaran || "").toLowerCase().trim();
        const sMain = (r.Status || "").toLowerCase().trim();
        const isDiterimaAnggaran =
          sAngg === "terima_anggaran" ||
          sAngg === "terima anggaran" ||
          sAngg === "diterima" ||
          sAngg === "disetujui" ||
          sMain === "terima_anggaran" ||
          sMain === "terima anggaran";

        return (
          <div className="flex flex-col gap-1.5 w-full">
            <button
              type="button"
              onClick={() => openAktivitas(r)}
              className="inline-flex items-center justify-between gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200/90 hover:bg-purple-600 hover:text-white hover:border-purple-600 transition cursor-pointer group shadow-2xs whitespace-nowrap w-full"
              title="Klik untuk membuka kelola aktivitas program kerja"
            >
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                <Layers className="w-3.5 h-3.5 text-purple-600 group-hover:text-white shrink-0" />
                <span>
                  <b className="font-bold">{r.TotalAktivitas || 0}</b> Aktivitas
                </span>
              </span>
              <span className="text-[10px] bg-purple-200/90 text-purple-900 group-hover:bg-white group-hover:text-purple-700 px-1.5 py-0.5 rounded-md font-bold whitespace-nowrap shrink-0 transition-colors">
                Kelola →
              </span>
            </button>
            {isDiterimaAnggaran && (
              <button
                type="button"
                onClick={() => openDokumen(r)}
                className="inline-flex items-center justify-between gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/90 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition cursor-pointer group shadow-2xs whitespace-nowrap w-full"
                title="Klik untuk membuka kelola dokumen program kerja"
              >
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <FileText className="w-3.5 h-3.5 text-indigo-600 group-hover:text-white shrink-0" />
                  <span>
                    <b className="font-bold">{r.TotalDokumen || 0}</b> Dokumen
                  </span>
                </span>
                <span className="text-[10px] bg-indigo-200/90 text-indigo-900 group-hover:bg-white group-hover:text-indigo-700 px-1.5 py-0.5 rounded-md font-bold whitespace-nowrap shrink-0 transition-colors">
                  Unggah →
                </span>
              </button>
            )}
          </div>
        );
      },
    },
    {
      key: "status_verifikasi",
      label: "Status Verifikasi",
      width: "220px",
      minWidth: "200px",
      renderKey: (r) => {
        const sVerif = (r.StatusVerifikator || "").toLowerCase().trim();
        const sMain = (r.Status || "").toLowerCase().trim();
        const sAngg = (r.StatusAnggaran || "").toLowerCase().trim();
        const isProdi =
          (r.TypeFakultasUnit || "").toLowerCase() === "prodi" ||
          (r.NamaFakultasUnit || "").toLowerCase().includes("prodi");

        // Catatan penolakan verifikator (UPM)
        let catatanVerif = (
          r.CatatanVerifikator ||
          r.catatan_verifikator ||
          ""
        ).trim();
        if (
          !catatanVerif &&
          (sVerif === "ditolak" ||
            sVerif === "revisi" ||
            sMain === "revisi" ||
            (sMain.includes("ditolak") && !sAngg.includes("ditolak")))
        ) {
          catatanVerif = (
            r.CatatanVerifikator ||
            r.catatan_verifikator ||
            r.CatatanPenolakan ||
            r.catatan_penolakan ||
            ""
          ).trim();
        }

        // Catatan penolakan tim anggaran
        let catatanAngg = (
          r.CatatanAnggaran ||
          r.catatan_anggaran ||
          ""
        ).trim();
        if (!catatanAngg && sAngg === "ditolak") {
          catatanAngg = (
            r.CatatanPenolakan ||
            r.catatan_penolakan ||
            ""
          ).trim();
        }

        const historyBtnInline = (
          <Tooltip title="Riwayat State & Validasi">
            <button
              type="button"
              onClick={() => {
                setHistoryItem({ uuid: r.UUID, title: r.NamaProgram });
                setHistoryDrawerOpen(true);
              }}
              className="p-1 rounded-md text-purple-600 bg-white hover:bg-purple-50 border border-purple-200 hover:border-purple-300 transition cursor-pointer shadow-2xs shrink-0 inline-flex items-center justify-center"
              title="Riwayat State & Validasi"
            >
              <Clock className="w-3 h-3" />
            </button>
          </Tooltip>
        );

        let badgeUpm = null;
        if (sVerif.includes("parsial") || sMain.includes("parsial")) {
          badgeUpm = (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border border-amber-300 bg-amber-50 text-amber-800 uppercase tracking-wider">
              <AlertCircle className="w-3 h-3 text-amber-600" />
              <span>
                {sMain.includes("parsial")
                  ? "DITERIMA PARSIAL"
                  : (r.StatusVerifikator || "PARSIAL").toUpperCase()}
              </span>
            </span>
          );
        } else if (
          sVerif === "diterima evaluator" ||
          sVerif === "terima_verifikator" ||
          sVerif === "disetujui" ||
          sVerif === "diterima" ||
          sMain === "disetujui" ||
          sMain === "diterima" ||
          sMain === "terima_anggaran" ||
          sMain === "terima anggaran"
        ) {
          badgeUpm = (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border border-emerald-300 bg-emerald-50 text-emerald-800 uppercase tracking-wider">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span>DITERIMA EVALUATOR</span>
            </span>
          );
        } else if (
          sVerif === "ditolak evaluator" ||
          sVerif === "ditolak" ||
          (sMain.includes("ditolak") &&
            (catatanVerif || !sAngg.includes("ditolak")))
        ) {
          badgeUpm = (
            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border border-rose-300 bg-rose-50 text-rose-800 uppercase tracking-wider">
              DITOLAK EVALUATOR
            </span>
          );
        } else if (
          sVerif === "revisi evaluator" ||
          sVerif === "revisi" ||
          sMain === "revisi"
        ) {
          badgeUpm = (
            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border border-amber-300 bg-amber-50 text-amber-800 uppercase tracking-wider">
              REVISI EVALUATOR
            </span>
          );
        } else if (
          sVerif === "diverifikasi_upmf" ||
          sMain === "diverifikasi_upmf"
        ) {
          badgeUpm = (
            <div className="flex flex-col gap-0.5 items-start">
              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border border-indigo-300 bg-indigo-50 text-indigo-800 uppercase tracking-wider">
                VERIFIKASI UPMF
              </span>
              <span className="text-[9px] text-gray-500 font-medium">
                Menunggu UPMS
              </span>
            </div>
          );
        } else if (
          sVerif === "diverifikasi_upml" ||
          sMain === "diverifikasi_upml"
        ) {
          badgeUpm = (
            <div className="flex flex-col gap-0.5 items-start">
              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border border-cyan-300 bg-cyan-50 text-cyan-800 uppercase tracking-wider">
                VERIFIKASI UPML
              </span>
              <span className="text-[9px] text-gray-500 font-medium">
                {isProdi ? "Menunggu UPMF" : "Menunggu UPMS"}
              </span>
            </div>
          );
        } else if (
          sVerif === "diajukan evaluator" ||
          sVerif === "diajukan" ||
          sMain === "diajukan"
        ) {
          badgeUpm = (
            <div className="flex flex-col gap-0.5 items-start">
              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border border-blue-300 bg-blue-50 text-blue-800 uppercase tracking-wider">
                DIAJUKAN EVALUATOR
              </span>
            </div>
          );
        } else {
          badgeUpm = (
            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border border-gray-200 bg-gray-100 text-gray-600 uppercase tracking-wider">
              DRAF EVALUATOR
            </span>
          );
        }

        const isVerifierApproved =
          !sVerif.includes("parsial") &&
          sVerif !== "revisi" &&
          sMain !== "revisi" &&
          sVerif !== "ditolak" &&
          !sVerif.includes("ditolak") &&
          !sMain.includes("ditolak") &&
          (sVerif === "diterima evaluator" ||
            sVerif === "terima_verifikator" ||
            sVerif === "disetujui" ||
            sVerif.includes("diverifikasi") ||
            sMain === "disetujui" ||
            sMain === "terima_anggaran" ||
            sMain === "terima anggaran" ||
            sMain.includes("diverifikasi"));

        let badgeAnggaran = null;
        if (sAngg.includes("parsial")) {
          badgeAnggaran = (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border border-amber-300 bg-amber-50 text-amber-800 uppercase tracking-wider">
              <DollarSign className="w-3 h-3 text-amber-600" />
              <span>
                {sAngg === "diterima_parsial" || sAngg === "diterima parsial"
                  ? "DITERIMA PARSIAL"
                  : r.StatusAnggaran.toUpperCase()}
              </span>
            </span>
          );
        } else if (
          sAngg === "terima_anggaran" ||
          sAngg === "terima anggaran" ||
          sAngg === "disetujui" ||
          sAngg === "diterima" ||
          sMain === "terima_anggaran" ||
          sMain === "terima anggaran"
        ) {
          badgeAnggaran = (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border border-emerald-300 bg-emerald-50 text-emerald-800 uppercase tracking-wider">
              <DollarSign className="w-3 h-3 text-emerald-600" />
              <span>TERIMA ANGGARAN</span>
            </span>
          );
        } else if (
          sAngg === "ditolak" ||
          sAngg === "ditolak anggaran" ||
          (sMain.includes("ditolak") && catatanAngg)
        ) {
          badgeAnggaran = (
            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border border-rose-300 bg-rose-50 text-rose-800 uppercase tracking-wider">
              DITOLAK ANGGARAN
            </span>
          );
        } else if (
          sAngg === "menunggu_anggaran" ||
          sAngg === "menunggu anggaran" ||
          isVerifierApproved
        ) {
          badgeAnggaran = (
            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border border-amber-300 bg-amber-50 text-amber-800 uppercase tracking-wider">
              MENUNGGU ANGGARAN
            </span>
          );
        } 

        const isUpmRejected =
          sVerif === "ditolak" ||
          (sMain.includes("ditolak") &&
            (catatanVerif || !sAngg.includes("ditolak")));
        const isAnggaranRejected =
          sAngg === "ditolak" ||
          (sMain.includes("ditolak") && Boolean(catatanAngg));

        if (activeTab === "buang" || Boolean(r.DeletedAt)) {
          return (
            <div className="flex flex-col gap-2 items-start w-full">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border border-rose-300 bg-rose-100 text-rose-800 uppercase tracking-wider">
                  <Trash2 className="w-3 h-3 text-rose-700" />
                  <span>DIHAPUS (BUANG)</span>
                </span>
                {historyBtnInline}
              </div>
              <div className="flex items-start gap-1.5 p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-[10px] leading-tight w-full max-w-[240px] shadow-2xs">
                <Trash2 className="w-3.5 h-3.5 text-rose-700 shrink-0 mt-0.5" />
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-bold text-rose-800 text-[9px] uppercase tracking-wider">
                    Alasan Penghapusan:
                  </span>
                  <span className="italic break-words whitespace-pre-wrap">
                    "{r.CatatanHapus || "Tanpa catatan"}"
                  </span>
                  <span className="text-[9px] text-rose-800 font-medium pt-0.5">
                    Oleh: {r.DeletedByName || "-"}
                  </span>
                  {r.DeletedAt && (
                    <span className="text-[9px] text-rose-700">
                      {formatDateTimeId(r.DeletedAt)}
                    </span>
                  )}
                </div>
              </div>
              {badgeUpm}
            </div>
          );
        }

        const parseActivityNotes = (rawText) => {
          const text = String(rawText || "").trim();
          if (!text) return [];
          const splitEntry = (chunk) => {
            const trimmed = chunk.trim();
            const colonIdx = trimmed.indexOf(": ");
            if (colonIdx > 0) {
              return {
                title: trimmed.slice(0, colonIdx).trim(),
                note: trimmed.slice(colonIdx + 2).trim(),
              };
            }
            return { title: "", note: trimmed };
          };

          if (text.includes("<<<AKT>>>")) {
            return text
              .split(/\r?\n?<<<AKT>>>\r?\n?/)
              .map((chunk) => chunk.trim())
              .filter(Boolean)
              .map(splitEntry);
          }

          // Fallback untuk payload lama berpemisah '\n': gabungkan baris lanjutan ke aktivitas yang sama
          const lines = text
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);
          const entries = [];
          const listPrefixRe = /^(?:\d+[.)]|[a-zA-Z][.)]|[-*•])\s+/;
          const noteLabelRe =
            /(?:^|\s)(?:revisi|catatan|contoh(?:\s+rumusan)?|note|nb|keterangan|alasan|saran)$/i;

          for (const line of lines) {
            const colonIdx = line.indexOf(": ");
            const prefix = colonIdx > 0 ? line.slice(0, colonIdx).trim() : "";
            const isNewEntry =
              entries.length === 0 ||
              (colonIdx > 0 &&
                !listPrefixRe.test(line) &&
                !noteLabelRe.test(prefix));

            if (isNewEntry) {
              entries.push(splitEntry(line));
            } else {
              const last = entries[entries.length - 1];
              last.note = last.note ? `${last.note}\n${line}` : line;
            }
          }
          return entries;
        };

        const formatNotesTooltip = (rawText) =>
          String(rawText || "").replace(/\r?\n?<<<AKT>>>\r?\n?/g, "\n");

        const renderNumberedNotes = (rawText, titleClass) => {
          const items = parseActivityNotes(rawText);
          if (items.length === 0) return null;
          return (
            <ol className="list-decimal list-outside pl-3.5 space-y-1.5 leading-snug">
              {items.map((item, idx) => (
                <li key={idx} className="break-words">
                  {item.title && (
                    <span className={`font-semibold not-italic ${titleClass}`}>
                      {item.title}:{" "}
                    </span>
                  )}
                  <span className="italic whitespace-pre-line">
                    {item.note}
                  </span>
                </li>
              ))}
            </ol>
          );
        };

        return (
          <div className="flex flex-col gap-2 items-start w-full">
            <div className="flex flex-col gap-1 items-start w-full">
              <div className="flex items-center gap-1.5 flex-nowrap">
                {badgeUpm}
                {isUpm && historyBtnInline}
              </div>
              {isUpmRejected && catatanVerif && (
                <div
                  className="flex items-start gap-1.5 p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-[10px] leading-tight w-full max-w-[260px] shadow-2xs"
                  title={`Catatan Penolakan UPM: ${formatNotesTooltip(catatanVerif)}`}
                >
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <span className="font-bold text-rose-700 text-[9px] uppercase tracking-wider">
                      Catatan UPM:
                    </span>
                    {renderNumberedNotes(catatanVerif, "text-rose-950")}
                  </div>
                </div>
              )}
              {(sVerif.includes("parsial") ||
                sVerif.includes("revisi") ||
                sVerif === "revisi" ||
                sMain === "revisi") &&
                catatanVerif && (
                <div
                  className="flex items-start gap-1.5 p-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[10px] leading-tight w-full max-w-[260px] shadow-2xs"
                  title={`Catatan Evaluator: ${formatNotesTooltip(catatanVerif)}`}
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <span className="font-bold text-amber-700 text-[9px] uppercase tracking-wider">
                      Catatan Evaluator:
                    </span>
                    {renderNumberedNotes(catatanVerif, "text-amber-950")}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1 items-start w-full">
              {badgeAnggaran}
              {isAnggaranRejected && catatanAngg && (
                <div
                  className="flex items-start gap-1.5 p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-[10px] leading-tight w-full max-w-[260px] shadow-2xs"
                  title={`Catatan Penolakan Anggaran: ${formatNotesTooltip(catatanAngg)}`}
                >
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <span className="font-bold text-rose-700 text-[9px] uppercase tracking-wider">
                      Catatan Anggaran:
                    </span>
                    {renderNumberedNotes(catatanAngg, "text-rose-950")}
                  </div>
                </div>
              )}
            </div>

            {Boolean(r.IsBatal) && (
              <div className="flex flex-col gap-1 items-start w-full pt-1.5 border-t border-rose-200">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border border-rose-300 bg-rose-100 text-rose-800 uppercase tracking-wider">
                  <XCircle className="w-3 h-3 text-rose-600" />
                  <span>PROKER DIBATALKAN</span>
                </span>
                {r.CatatanBatal && (
                  <div
                    className="flex items-start gap-1.5 p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-[10px] leading-tight w-full max-w-[220px] shadow-2xs"
                    title={`Catatan Pembatalan: ${r.CatatanBatal}`}
                  >
                    <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-bold text-rose-700 text-[9px] uppercase tracking-wider">
                        Alasan Pembatalan:
                      </span>
                      <span className="italic line-clamp-3 break-words">
                        "{r.CatatanBatal}"
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      },
    },
    ...(isAnggaran || isEvaluator || isAdmin
      ? [
          {
            key: "analisis_risiko",
            label: "Analisis Risiko",
            minWidth: "145px",
            renderKey: (r) => {
              const total = Number(r.TotalRisiko || 0);
              const tingkat = (r.TingkatRisiko || "").toUpperCase().trim();

              const getLevelBadge = (level) => {
                switch (level) {
                  case "T":
                    return {
                      label: "T - Tinggi",
                      cls: "bg-rose-50 text-rose-700 border-rose-200",
                      dot: "bg-rose-500",
                    };
                  case "M":
                    return {
                      label: "M - Menengah",
                      cls: "bg-amber-50 text-amber-700 border-amber-200",
                      dot: "bg-amber-500",
                    };
                  case "R":
                    return {
                      label: "R - Rendah",
                      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
                      dot: "bg-emerald-500",
                    };
                  default:
                    return {
                      label: "Belum dinilai",
                      cls: "bg-gray-50 text-gray-600 border-gray-200",
                      dot: "bg-gray-400",
                    };
                }
              };

              const badgeInfo = getLevelBadge(tingkat);

              return (
                <div className="flex flex-col gap-1.5 w-full">
                  <button
                    type="button"
                    onClick={() => setRiskModalState({ open: true, proker: r })}
                    className="inline-flex items-center justify-between gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200/90 hover:bg-rose-600 hover:text-white hover:border-rose-600 transition cursor-pointer group shadow-2xs whitespace-nowrap w-full"
                    title="Klik untuk melihat detail analisis risiko program kerja"
                  >
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-600 group-hover:text-white shrink-0" />
                      <span>
                        <b className="font-bold">{total}</b> Risiko
                      </span>
                    </span>
                    <span className="text-[10px] bg-rose-200/90 text-rose-900 group-hover:bg-white group-hover:text-rose-700 px-1.5 py-0.5 rounded-md font-bold whitespace-nowrap shrink-0 transition-colors">
                      Lihat →
                    </span>
                  </button>
                  {total > 0 && tingkat ? (
                    <div className="flex items-center gap-1">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${badgeInfo.cls}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${badgeInfo.dot}`}
                        />
                        {badgeInfo.label}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[10px] text-gray-400 italic px-1">
                      Belum diisi
                    </span>
                  )}
                </div>
              );
            },
          },
        ]
      : []),
    {
      key: "anggaran",
      label: "Anggaran Program",
      minWidth: "135px",
      renderKey: (r) => {
        if (isVerifikatorRoleOrLevel) {
          return (
            <div className="text-xs font-mono bg-gray-50 px-2 py-1.5 rounded-lg border border-gray-200 text-center">
              <span className="font-bold text-gray-400 tracking-widest">
                ***
              </span>
            </div>
          );
        }
        const totalAng = Number(r.TotalAnggaran || r.Anggaran || 0);
        const totalReal = Number(r.TotalRealisasi);
        const hasRealDiff = Boolean(
          r.HasRealisasi &&
          r.TotalRealisasi !== undefined &&
          r.TotalRealisasi !== null &&
          totalAng !== totalReal,
        );
        const hasPagu = Boolean(r.HasPagu && r.PaguUnit > 0);
        const isMelebihi = Boolean(
          r.IsMelebihiPagu ||
          (hasPagu && Number(r.TotalAnggaranUnit) > Number(r.PaguUnit))
        );
        const isBatal = Boolean(r.IsBatal);

        if (isBatal) {
          return (
            <div className="flex flex-col items-end gap-1 whitespace-nowrap">
              <div className="text-xs font-mono bg-rose-50/50 px-2 py-1.5 rounded-lg border border-rose-100 text-right w-full">
                {totalAng > 0 && (
                  <span
                    className="line-through text-gray-400 text-[11px] block font-normal decoration-rose-500 decoration-1"
                    title="Nominal sebelum dibatalkan"
                  >
                    {formatRupiah(totalAng)}
                  </span>
                )}
                <span
                  className="font-bold text-rose-600 text-xs block"
                  title="Anggaran dibatalkan (Rp 0)"
                >
                  Rp 0
                </span>
              </div>
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200"
                title="Program kerja dibatalkan (tidak memotong pagu anggaran unit)"
              >
                <XCircle className="w-3 h-3 text-rose-600 shrink-0" />
                <span>Dibatalkan</span>
              </span>
            </div>
          );
        }

        return (
          <div className="flex flex-col items-end gap-1 whitespace-nowrap">
            <div className="text-xs font-mono bg-emerald-50/60 px-2 py-1.5 rounded-lg border border-emerald-100 text-right w-full">
              {hasRealDiff ? (
                <div>
                  <span
                    className="line-through text-gray-400 text-[11px] block font-normal decoration-rose-500 decoration-1"
                    title="Total Anggaran Awal"
                  >
                    {formatRupiah(totalAng)}
                  </span>
                  <span
                    className="font-bold text-emerald-700 text-xs block"
                    title="Total Realisasi Anggaran Baru"
                  >
                    {formatRupiah(totalReal)}
                  </span>
                </div>
              ) : (
                <span className="font-bold text-emerald-700">
                  {formatRupiah(
                    r.HasRealisasi &&
                      r.TotalRealisasi !== undefined &&
                      r.TotalRealisasi !== null
                      ? totalReal
                      : totalAng,
                  )}
                </span>
              )}
            </div>

            {/* Indikator Status Pagu Anggaran Unit */}
            {!hasPagu ? (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200"
                title={`Pagu anggaran unit tahun ${r.Tahun || ""} belum ditentukan (tidak sesuai pagu)`}
              >
                <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                <span>Tidak Sesuai Pagu</span>
              </span>
            ) : isMelebihi ? (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200"
                title={`Total realisasi anggaran unit (${formatRupiah(r.TotalAnggaranUnit)}) melebihi batas pagu (${formatRupiah(r.PaguUnit)})`}
              >
                <AlertCircle className="w-3 h-3 text-rose-600 shrink-0" />
                <span>Diluar Budget</span>
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
                title={`Sesuai pagu unit: ${formatRupiah(r.PaguUnit)} (Terpakai: ${formatRupiah(r.TotalAnggaranUnit)})`}
              >
                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                <span>Sesuai Pagu</span>
              </span>
            )}
          </div>
        );
      },
    },
    ...(!isUserWithFakultasUnit || curRole === "fakultas"
      ? [
          {
            key: "fakultas_unit",
            label: "Target",
            minWidth: "140px",
            searchable: true,
            renderKey: (r) => {
              const type = (r.TypeFakultasUnit || "").toLowerCase();
              const isFak = type === "fakultas" || type === "sekolah";
              const isProdi = type === "prodi";
              const cleanName = cleanDuplicateJenjang(r.NamaFakultasUnit || "");
              const formatted = isProdi
                ? formatProdiWithJenjang(cleanName, r.JenjangFakultasUnit)
                : cleanName;
              const displayUnit = formatted || "-";
              return (
                <div className="space-y-1">
                  <div
                    className="font-semibold text-xs text-gray-800 line-clamp-2 leading-tight"
                    title={displayUnit}
                  >
                    {displayUnit}
                  </div>
                  {displayUnit !== "-" && (
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                        isFak
                          ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                          : isProdi
                            ? "bg-purple-50 text-purple-700 border-purple-200"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}
                    >
                      {isFak ? "Fakultas" : isProdi ? "Prodi" : "Unit / Lembaga"}
                    </span>
                  )}
                </div>
              );
            },
          },
        ]
      : []),
    {
      key: "nama_program",
      label: "Program Kerja",
      minWidth: "180px",
      searchable: true,
      renderKey: (r) => {
        const isTrashed = activeTab === "buang" || Boolean(r.DeletedAt);
        const dupCount = Number(r.DuplicateDeletedCount) || 0;
        const dupList = Array.isArray(r.DuplicateDeletedTitles)
          ? r.DuplicateDeletedTitles
          : [];

        return (
          <div className="space-y-1">
            {isTrashed ? (
              <div className="text-xs font-bold text-gray-900 text-left line-clamp-2">
                {r.NamaProgram}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAktivitas(r)}
                className="text-xs font-bold text-gray-900 hover:text-purple-600 text-left line-clamp-2 transition cursor-pointer"
              >
                {r.NamaProgram}
              </button>
            )}
            <div className="text-[11px] text-gray-500 line-clamp-1">
              PIC:{" "}
              <span className="font-medium text-gray-700">{r.PIC || "-"}</span>
            </div>
            {!isTrashed && dupCount > 0 && (
              <Tooltip
                content={
                  <div className="whitespace-normal max-w-[280px] space-y-1.5 py-0.5 text-left">
                    <div className="font-bold text-amber-300 text-[11px]">
                      Terdeteksi {dupCount}x judul mirip di tab Buang ({r.Tahun || "2026"}):
                    </div>
                    {dupList.slice(0, 5).map((d, idx) => (
                      <div
                        key={d.UUID || idx}
                        className="text-[10px] leading-snug border-t border-white/15 pt-1"
                      >
                        <div className="font-semibold text-white">
                          {idx + 1}. {d.NamaProgram} ({d.Similarity || 100}% mirip)
                        </div>
                        {d.CatatanHapus && (
                          <div className="text-gray-200">
                            Alasan hapus: "{d.CatatanHapus}"
                          </div>
                        )}
                        {d.DeletedByName && (
                          <div className="text-gray-300">
                            Oleh: {d.DeletedByName}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                }
              >
                <span
                  tabIndex={0}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 cursor-help focus:outline-2 focus:outline-amber-600 focus:outline-offset-1"
                >
                  <Copy className="w-3 h-3 text-amber-800 shrink-0" />
                  <span>{dupCount}x Duplikat Dihapus</span>
                </span>
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      key: "standar_indikator_iku",
      label: "Standar, Indikator & IKU",
      minWidth: "240px",
      renderKey: (r) => {
        const parseIkuString = (rawIku) => {
          if (!rawIku || !String(rawIku).trim()) return [];
          const itemsMap = new Map();
          String(rawIku)
            .split("||")
            .forEach((str) => {
              const parts = str.split("::");
              const iku = (parts[1] || "").trim();
              if (iku && !itemsMap.has(iku)) {
                itemsMap.set(iku, {
                  id: parts[0] || "",
                  iku: iku,
                  jenis: (parts[2] || "").trim(),
                });
              }
            });
          return Array.from(itemsMap.values());
        };

        const scopes = r.Scopes || [];
        const scopesList =
          scopes.length > 0
            ? scopes.map((s) => ({
                standar: s.StandarSubStandar || s.standar_sub_standar || "-",
                indikator: s.IndikatorKinerja || s.indikator_kinerja || "",
                ikus: parseIkuString(s.IkuList || s.iku_list),
              }))
            : [
                {
                  standar: r.StandarSubStandar || "-",
                  indikator: r.IndikatorKinerja || "",
                  ikus: parseIkuString(r.IkuList || r.iku_list),
                },
              ];

        const renderIkuBadges = (ikus, extraClass = "") => {
          if (!ikus || ikus.length === 0) return null;
          return (
            <div className={`flex flex-wrap items-center gap-1 ${extraClass}`}>
              {ikus.map((it, iIdx) => (
                <span
                  key={iIdx}
                  className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-800 text-[11px] font-semibold font-mono border border-purple-200 whitespace-nowrap"
                  title={it.iku + (it.jenis ? ` (${it.jenis})` : "")}
                >
                  {it.iku}
                </span>
              ))}
            </div>
          );
        };

        if (scopesList.length === 1) {
          const item = scopesList[0];
          return (
            <div className="text-xs space-y-1 py-0.5">
              <div
                className="font-medium text-gray-900 line-clamp-1"
                title={item.standar}
              >
                {item.standar}
              </div>
              {item.indikator && (
                <div
                  className="text-[11px] text-gray-600 line-clamp-2"
                  title={item.indikator}
                >
                  {item.indikator}
                </div>
              )}
              {renderIkuBadges(item.ikus, "pt-0.5")}
            </div>
          );
        }

        const primaryScope = scopesList[0];
        const remainingScopes = scopesList.slice(1);
        const extraIkuNames = new Set();
        remainingScopes.forEach((sc) => {
          sc.ikus.forEach((it) => {
            if (it.iku) extraIkuNames.add(it.iku);
          });
        });

        return (
          <div className="text-xs py-0.5 space-y-1">
            <div className="flex items-start gap-1.5">
              <span className="shrink-0 text-[10px] font-semibold font-mono px-1.5 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200 mt-0.5">
                #1
              </span>
              <div className="min-w-0 flex-1">
                <div
                  className="font-medium text-gray-900 line-clamp-1"
                  title={primaryScope.standar}
                >
                  {primaryScope.standar}
                </div>
                {primaryScope.indikator && (
                  <div
                    className="text-[11px] text-gray-600 line-clamp-2 mt-0.5"
                    title={primaryScope.indikator}
                  >
                    {primaryScope.indikator}
                  </div>
                )}
              </div>
            </div>
            {renderIkuBadges(primaryScope.ikus, "pl-6 pt-0.5")}

            <details className="mt-1">
              <summary className="w-fit py-1 text-[11px] font-semibold text-purple-700 hover:text-purple-900 cursor-pointer select-none rounded focus-visible:outline-2 focus-visible:outline-purple-700 focus-visible:outline-offset-2 marker:text-purple-700">
                +{remainingScopes.length} standar & indikator lainnya
                {extraIkuNames.size > 0 ? ` (${extraIkuNames.size} IKU)` : ""}
              </summary>
              <ol
                start={2}
                className="mt-1.5 pt-1.5 border-t border-gray-200 space-y-2 max-h-60 overflow-y-auto pr-1 list-none"
              >
                {remainingScopes.map((sc, idx) => (
                  <li
                    key={idx + 2}
                    className={
                      idx > 0
                        ? "pt-2 border-t border-gray-100 space-y-1"
                        : "space-y-1"
                    }
                  >
                    <div className="flex items-start gap-1.5">
                      <span className="shrink-0 text-[10px] font-semibold font-mono px-1.5 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200 mt-0.5">
                        #{idx + 2}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-gray-900">
                          {sc.standar}
                        </div>
                        {sc.indikator && (
                          <div className="text-[11px] text-gray-600 mt-0.5">
                            {sc.indikator}
                          </div>
                        )}
                      </div>
                    </div>
                    {renderIkuBadges(sc.ikus, "pl-6")}
                  </li>
                ))}
              </ol>
            </details>
          </div>
        );
      },
    },
    {
      key: "target_capaian",
      label: "Target",
      minWidth: "150px",
      searchable: true,
      renderKey: (r) => {
        const scopes = r.Scopes || [];
        const primary = scopes[0] || {};
        const targetUnpak = primary.TargetUnpak || r.TargetUnpak || "-";
        const targetUnit = primary.TargetUnit || r.TargetUnit || "-";
        const capaianUnitLalu = primary.CapaianUnitLalu || r.CapaianUnitLalu || "-";
        const hasMultiple = scopes.length > 1;
        return (
          <div className="text-xs space-y-1">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] text-gray-500 whitespace-nowrap">
                Unpak:
              </span>
              <span className="font-bold text-gray-900 text-right leading-tight">
                {targetUnpak}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] text-purple-700 font-medium whitespace-nowrap">
                Unit:
              </span>
              <span className="font-semibold text-purple-900 text-right leading-tight">
                {targetUnit}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2 pt-1 border-t border-gray-100">
              <span className="text-[10px] text-gray-400 italic whitespace-nowrap">
                Lalu:
              </span>
              <span className="text-[11px] text-gray-600 text-right leading-tight">
                {capaianUnitLalu}
              </span>
            </div>
            {hasMultiple && (
              <div className="pt-0.5">
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-700 text-[10px] font-bold border border-purple-200"
                  title={scopes
                    .map(
                      (s, idx) =>
                        `#${idx + 1} Target Unpak: ${s.TargetUnpak || "-"} | Target Unit: ${s.TargetUnit || "-"} | Lalu: ${s.CapaianUnitLalu || "-"}`
                    )
                    .join("\n")}
                >
                  +{scopes.length - 1} target lainnya
                </span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: "output",
      label: "Output",
      minWidth: "130px",
      searchable: true,
      renderKey: (r) => {
        const scopes = r.Scopes || [];
        const primary = scopes[0] || {};
        const outputVal = primary.Output || r.Output || "-";
        const allOutputs =
          scopes.length > 0
            ? scopes.map((s, idx) => `#${idx + 1}: ${s.Output || "-"}`).join("\n")
            : outputVal;
        return (
          <div
            className="text-xs text-gray-800 line-clamp-2 leading-relaxed"
            title={allOutputs}
          >
            {outputVal}
            {scopes.length > 1 && (
              <span className="block text-[10px] text-purple-600 font-medium">
                +{scopes.length - 1} luaran lainnya
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "outcome",
      label: "Outcome",
      minWidth: "130px",
      searchable: true,
      renderKey: (r) => {
        const scopes = r.Scopes || [];
        const primary = scopes[0] || {};
        const outcomeVal = primary.Outcome || r.Outcome || "-";
        const allOutcomes =
          scopes.length > 0
            ? scopes.map((s, idx) => `#${idx + 1}: ${s.Outcome || "-"}`).join("\n")
            : outcomeVal;
        return (
          <div
            className="text-xs text-gray-800 line-clamp-2 leading-relaxed"
            title={allOutcomes}
          >
            {outcomeVal}
            {scopes.length > 1 && (
              <span className="block text-[10px] text-purple-600 font-medium">
                +{scopes.length - 1} dampak lainnya
              </span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <>
      <Navbar
        renderChangeLevelModal={() => (
          <ChangeLevelModal
            open={openChangeLevel}
            onClose={() => setOpenChangeLevel(false)}
            levels={listLevel}
            currentLevel={level}
            onSubmit={(val) => {
              if (typeof changeLevel === "function") {
                changeLevel(val);
              } else {
                setLevel(val);
                localStorage.setItem("activeLevel", val);
                setOpenChangeLevel(false);
              }
            }}
          />
        )}
      />

      <div className="p-4 sm:p-6 bg-gray-50 min-h-screen space-y-4">
        {/* Page Header */}
        <PageHeader
          icon={FileSpreadsheet}
          title="Program Kerja"
          subtitle="Manajemen Matriks Program Kerja, Jadwal Rencana Kerja & Realisasi, Anggaran Program & Dokumen Proker"
          actions={
            canAddProker ? (
              <button
                type="button"
                onClick={openCreate}
                disabled={isScheduleLocked}
                className={`px-4 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 transition ${
                  isScheduleLocked
                    ? "bg-gray-200 text-gray-400 border border-gray-300 cursor-not-allowed shadow-none"
                    : "bg-purple-600 hover:bg-purple-700 text-white shadow-xs cursor-pointer"
                }`}
                title={
                  isScheduleLocked
                    ? jadwalStatus?.message ||
                      "Penambahan program kerja ditutup sesuai jadwal"
                    : "Tambah Program Kerja"
                }
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Program Kerja</span>
              </button>
            ) : null
          }
        />

        {/* Status Role & Scoping Notification Banner */}
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              {curRole === "upms" ? (
                <School className="w-5 h-5 text-amber-600" />
              ) : curRole === "upmf" ? (
                <GraduationCap className="w-5 h-5 text-indigo-600" />
              ) : curRole === "upml" ? (
                <Building className="w-5 h-5 text-emerald-600" />
              ) : (
                <Building2 className="w-5 h-5 text-purple-600" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase font-bold tracking-wider text-gray-500">
                  Lingkup Akses:
                </span>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                    curRole === "upms"
                      ? "bg-amber-100 text-amber-900 border border-amber-200"
                      : curRole === "upmf"
                        ? "bg-indigo-100 text-indigo-900 border border-indigo-200"
                        : curRole === "upml"
                          ? "bg-emerald-100 text-emerald-900 border border-emerald-200"
                          : curRole === "evaluator"
                            ? "bg-purple-100 text-purple-900 border border-purple-200"
                            : isAnggaran
                              ? "bg-emerald-100 text-emerald-900 border border-emerald-200"
                              : isAdmin
                                ? "bg-purple-100 text-purple-900 border border-purple-200"
                                : curRole === "user"
                                  ? "bg-purple-100 text-purple-900 border border-purple-200"
                                  : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {curRole === "upms"
                    ? `UPMS (${selectedUnitObj?.nama || "Program Studi"})`
                    : curRole === "upmf"
                      ? `UPMF (${selectedUnitObj?.nama || "Fakultas"})`
                      : curRole === "upml"
                        ? `UPML (${selectedUnitObj?.nama || "Unit Penugasan"})`
                        : curRole === "evaluator"
                          ? "Evaluator / Verifikator"
                          : isAnggaran
                            ? "Tim Anggaran & Keuangan"
                            : isAdmin
                              ? "Admin (Semua Unit)"
                              : curRole === "user"
                                ? userTargetName
                                  ? `User (${userTargetName})`
                                  : "User"
                                : "Auditee Unit Terbatas"}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-700 font-medium mt-0.5">
                {isUpm
                  ? curRole === "upms"
                    ? `Menampilkan data program kerja program studi penugasan (${selectedUnitObj?.nama || "Program Studi Terpilih"}).`
                    : curRole === "upmf"
                      ? `Menampilkan data program kerja ${selectedUnitObj?.nama || "Fakultas"} dan seluruh program studi di bawahnya.`
                      : `Menampilkan data program kerja unit penugasan (${selectedUnitObj?.nama || "Unit Terpilih"}).`
                  : curRole === "evaluator"
                    ? "Lingkup verifikasi aktivitas kegiatan program kerja. Klik 'Kelola' pada kolom Aktivitas & Dokumen untuk memverifikasi aktivitas unit."
                    : curRole === "fakultas"
                    ? "Menampilkan data program kerja fakultas dan seluruh program studi di bawah naungannya."
                    : isAnggaran
                      ? "Verifikasi dan persetujuan alokasi anggaran program kerja seluruh unit/fakultas setelah diverifikasi oleh verifikator UPM."
                      : isAdmin
                        ? "Menampilkan seluruh data matriks proker universitas. Anda dapat memfilter unit dan mengubah status menjadi Disetujui/Selesai."
                        : curRole === "user"
                          ? userTargetName
                            ? `Tabel secara otomatis menampilkan data khusus unit Anda (${userTargetName}). Status proker dapat diajukan (Draf / Diajukan) melalui tombol di tabel.`
                            : "Menampilkan data program kerja untuk pengguna. Status proker dapat diajukan (Draf / Diajukan) melalui tombol di tabel."
                          : userTargetName
                            ? `Tabel secara otomatis menampilkan data khusus unit Anda (${userTargetName}). Status proker dapat diajukan (Draf / Diajukan) melalui tombol di tabel.`
                            : "Menampilkan data program kerja untuk unit kerja Anda. Status proker dapat diajukan (Draf / Diajukan) melalui tombol di tabel."}
              </p>
            </div>
          </div>

          {/* Filter Controls Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Filter Tahun */}
            <div className="w-36 min-w-[120px]">
              <SearchSelect
                loading={loadingOptions}
                options={tahunOptions}
                value={selectedTahunObj}
                onChange={(val) => {
                  setSelectedTahunObj(val);
                  setSelectedTahun(val ? String(val.tahun || val.name) : "all");
                }}
                placeholder="Semua Tahun"
                icon={Calendar}
              />
            </div>

            {/* Filter Unit / Fakultas (Only for verifier, admin, anggaran, & upm) */}
            {(isVerifier || isAdmin || isAnggaran || isUpm) &&
              (loadingOptions || unitFilterOptions.length > 0) && (
                <div className="w-56 min-w-[170px]">
                  <SearchSelect
                    loading={loadingOptions}
                    options={unitFilterOptions}
                    value={selectedUnitObj}
                    onChange={handleSelectUnit}
                    placeholder={
                      curRole === "upml"
                        ? "Pilih Unit Penugasan"
                        : curRole === "upmf"
                          ? "Pilih Fakultas"
                          : curRole === "fakultas"
                            ? "Semua Fakultas & Prodi"
                            : isEvaluatorOrAnggaran || isAdmin || curRole === "admin"
                              ? "Semua Unit / Fakultas / Prodi"
                              : "Semua Unit / Fakultas"
                    }
                    icon={Building2}
                  />
                </div>
              )}

            {/* Filter Prodi (Hanya ditampilkan jika dropdown unit/fakultas memilih item bertipe fakultas) */}
            {(isVerifier || isAdmin || isAnggaran || isUpm) &&
              curRole !== "upml" &&
              curRole !== "fakultas" &&
              isFakultasSelected && (
                <div className="w-56 min-w-[170px]">
                  <SearchSelect
                    loading={loadingOptions}
                    options={prodiOptionsForFilter}
                    value={selectedProdiObj}
                    onChange={handleSelectProdi}
                    placeholder="Semua Program Studi"
                    icon={GraduationCap}
                  />
                </div>
              )}
          </div>
        </div>

        {/* Tab Verifikasi, Persetujuan & Buang */}
        {(isVerifier ||
          isAnggaran ||
          isUpm ||
          isAdmin ||
          isUpmUser ||
          isUserWithFakultasUnit) && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-3 sm:px-5 sm:py-3.5 rounded-2xl border border-gray-200 shadow-xs">
            {/* Segmented Tab Controls */}
            <div className="inline-flex flex-wrap p-1 bg-gray-100/90 rounded-xl border border-gray-200/80 gap-1 shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => handleTabChange("semua")}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "semua"
                    ? "bg-purple-600 text-white shadow-xs"
                    : "text-gray-600 hover:text-purple-700 hover:bg-purple-50"
                }`}
              >
                <Layers
                  className={`w-3.5 h-3.5 ${activeTab === "semua" ? "text-white" : "text-purple-600"}`}
                />
                <span>Semua Data</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("menunggu")}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "menunggu"
                    ? "bg-amber-500 text-white shadow-xs"
                    : "text-gray-600 hover:text-amber-700 hover:bg-amber-50"
                }`}
              >
                <Clock
                  className={`w-3.5 h-3.5 ${
                    activeTab === "menunggu" ? "text-white" : "text-amber-500"
                  }`}
                />
                <span>Menunggu</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("terima")}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "terima"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-gray-600 hover:text-emerald-700 hover:bg-emerald-50"
                }`}
              >
                <CheckCircle2
                  className={`w-3.5 h-3.5 ${activeTab === "terima" ? "text-white" : "text-emerald-600"}`}
                />
                <span>Terima</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("terima_parsial")}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "terima_parsial"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-gray-600 hover:text-indigo-700 hover:bg-indigo-50"
                }`}
              >
                <CheckCheck
                  className={`w-3.5 h-3.5 ${activeTab === "terima_parsial" ? "text-white" : "text-indigo-600"}`}
                />
                <span>Terima Parsial</span>
              </button>
            </div>

            {/* Context Badge Description */}
            <div className="text-xs text-gray-500 font-medium flex items-center gap-1.5 flex-wrap">
              <span>Menampilkan:</span>
              <span
                className={`px-2.5 py-1 rounded-lg font-bold text-xs ${
                  activeTab === "semua"
                    ? "bg-purple-50 text-purple-700 border border-purple-200"
                    : activeTab === "menunggu"
                      ? "bg-amber-50 text-amber-800 border border-amber-200"
                      : activeTab === "terima"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : activeTab === "terima_parsial"
                          ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                          : "bg-gray-50 text-gray-700 border border-gray-200"
                }`}
              >
                {activeTab === "semua"
                  ? "Semua Program Kerja Aktif"
                  : activeTab === "menunggu"
                    ? isAnggaran
                      ? "Menunggu Persetujuan Anggaran"
                      : isAdmin || isUserWithFakultasUnit || isLevelUser
                        ? "Menunggu Verifikasi"
                        : "Menunggu Verifikasi UPM"
                    : activeTab === "terima"
                      ? isAnggaran
                        ? "Diterima Anggaran"
                        : isAdmin || isUserWithFakultasUnit || isLevelUser
                          ? "Diterima / Disetujui"
                          : "Diterima Verifikator"
                      : activeTab === "terima_parsial"
                        ? isAnggaran
                          ? "Diterima Anggaran (Parsial)"
                          : isAdmin || isUserWithFakultasUnit || isLevelUser
                            ? "Diterima Evaluator (Parsial)"
                            : "Diterima Verifikator (Parsial)"
                        : "Semua Program Kerja Aktif"}
              </span>
            </div>
          </div>
        )}

        {/* Jadwal Pengajuan Program Kerja Status Alert */}
        {jadwalStatus?.has_schedule && (
          <div
            className={`p-3.5 sm:px-4 sm:py-3 rounded-2xl border flex items-center justify-between gap-3 text-xs sm:text-sm font-medium ${
              jadwalStatus.is_open
                ? "bg-emerald-50/80 border-emerald-200 text-emerald-900"
                : "bg-rose-50/80 border-rose-200 text-rose-900"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {jadwalStatus.is_open ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>
                <strong>Jadwal Pengajuan Proker {jadwalStatus.tahun}:</strong>{" "}
                {formatTanggalBulanTahun(jadwalStatus.message)}
              </span>
            </div>
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 border ${
                jadwalStatus.is_open
                  ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                  : "bg-rose-100 text-rose-800 border-rose-300"
              }`}
            >
              {jadwalStatus.status_label ||
                (jadwalStatus.is_open ? "Sedang Dibuka" : "Ditutup")}
            </span>
          </div>
        )}

        {/* =======================================================
            SECTION INFORMASI PAGU & TOTAL ANGGARAN & REALISASI
            Hanya muncul di level user yang memiliki fakultas_unit
           ======================================================= */}
        {isUnitLevelUser && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            {/* Section 1: Informasi Pagu Anggaran Unit */}
            <div className="bg-white rounded-2xl border border-gray-200/90 shadow-xs p-4 sm:p-5 flex flex-col justify-between hover:border-indigo-200 transition">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 shrink-0">
                      <Coins className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-gray-900 leading-tight">
                        Pagu Anggaran Unit
                      </h3>
                      <p className="text-xs text-gray-500">
                        {unitPaguSummary?.nama_fakultas_unit ||
                          userUnitData?.nama ||
                          "Unit Anda"}{" "}
                        (Tahun{" "}
                        {unitPaguSummary?.tahun ||
                          selectedTahun ||
                          positionYear ||
                          "2027"}
                        )
                      </p>
                    </div>
                  </div>
                  {unitPaguSummary?.has_pagu && (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                        unitPaguSummary.is_melebihi_pagu
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}
                    >
                      {unitPaguSummary.is_melebihi_pagu ? (
                        <>
                          <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          <span>Diluar Budget</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span>Sesuai Pagu</span>
                        </>
                      )}
                    </span>
                  )}
                </div>

                <div className="mt-3">
                  {loadingUnitPaguSummary ? (
                    <div className="h-8 w-44 bg-gray-200 animate-pulse rounded-lg" />
                  ) : unitPaguSummary?.has_pagu ? (
                    <div>
                      <div className="text-2xl sm:text-3xl font-extrabold text-gray-900 font-mono tracking-tight">
                        {formatRupiah(unitPaguSummary.pagu)}
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {unitPaguSummary.is_melebihi_pagu ? (
                          <span className="text-rose-600 font-medium">
                            Melebihi pagu sebesar{" "}
                            {formatRupiah(Math.abs(unitPaguSummary.sisa_pagu))}
                          </span>
                        ) : (
                          <span className="text-emerald-600 font-medium">
                            Sisa kuota pagu:{" "}
                            {formatRupiah(unitPaguSummary.sisa_pagu)}
                          </span>
                        )}
                      </p>
                    </div>
                  ) : (
                    <div>
                      <div className="text-xl sm:text-2xl font-bold text-gray-400 italic">
                        Tidak Dibatasi Pagu
                      </div>
                      <p className="text-xs text-gray-400 mt-1">
                        Belum ada batasan nominal pagu anggaran yang ditetapkan
                        untuk unit ini.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Section 2: Total Sum Anggaran & Realisasi Unit (Sesuai Gambar 2) */}
            <div className="bg-white rounded-2xl border border-gray-200/90 shadow-xs p-4 sm:p-5 flex flex-col justify-between hover:border-emerald-200 transition">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 shrink-0">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-gray-900 leading-tight">
                        Total Anggaran & Realisasi Unit
                      </h3>
                      <p className="text-xs text-gray-500">
                        Akumulasi usulan awal & realisasi unit tahun{" "}
                        {unitPaguSummary?.tahun ||
                          selectedTahun ||
                          positionYear ||
                          "2027"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Penyajian Data Persis Gambar 2 */}
                <div className="mt-3">
                  {loadingUnitPaguSummary ? (
                    <div className="h-16 w-full bg-gray-100 animate-pulse rounded-xl" />
                  ) : (
                    <div className="bg-emerald-50/60 border border-emerald-100 rounded-xl p-3 flex flex-col justify-center">
                      {unitPaguSummary?.has_real_diff ? (
                        <div>
                          <span
                            className="line-through text-gray-400 text-xs sm:text-sm block font-normal decoration-rose-500 decoration-1"
                            title="Total Anggaran Awal Unit"
                          >
                            {formatRupiah(unitPaguSummary.total_anggaran || 0)}
                          </span>
                          <span
                            className="font-bold text-emerald-700 text-xl sm:text-2xl block font-mono tracking-tight"
                            title="Total Realisasi Anggaran Baru Unit"
                          >
                            {formatRupiah(unitPaguSummary.total_realisasi || 0)}
                          </span>
                        </div>
                      ) : (
                        <span
                          className="font-bold text-emerald-700 text-xl sm:text-2xl block font-mono tracking-tight"
                          title="Total Anggaran Unit"
                        >
                          {formatRupiah(
                            (unitPaguSummary?.total_realisasi || 0) > 0
                              ? unitPaguSummary.total_realisasi
                              : unitPaguSummary?.total_anggaran || 0,
                          )}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Remote Table Program Kerja */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          {/* BATCH ACTION BANNER */}
          {selectedUuids.length > 0 && (
            <div className="bg-linear-to-r from-purple-50 via-indigo-50 to-blue-50 border-b border-purple-200 px-5 py-3 flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-200">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-600 animate-pulse" />
                <span className="text-xs font-bold text-gray-800">
                  <span className="text-purple-700 font-extrabold">
                    {selectedUuids.length}
                  </span>{" "}
                  program kerja dipilih
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedUuids([])}
                  className="text-[11px] text-gray-500 hover:text-gray-800 underline ml-2 cursor-pointer"
                >
                  Batalkan pilihan
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* 1. Khusus user yang memiliki fakultas_unit: Tombol Ajukan */}
                {isUnitUser && (
                  <button
                    type="button"
                    onClick={handleBatchAjukan}
                    disabled={isBatchProcessing || isScheduleLocked}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition shadow-xs ${
                      isScheduleLocked
                        ? "bg-gray-200 text-gray-400 border border-gray-300 cursor-not-allowed shadow-none"
                        : "bg-blue-600 hover:bg-blue-700 text-white hover:shadow cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    }`}
                    title={
                      isScheduleLocked
                        ? jadwalStatus?.message ||
                          "Pengajuan ditutup sesuai jadwal"
                        : "Ajukan semua program kerja terpilih ke verifikator"
                    }
                  >
                    {isBatchProcessing ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Ajukan Terpilih ({selectedUuids.length})</span>
                  </button>
                )}

                {/* 2. User level verifikator (UPM) & Admin: Tombol Terima & Tolak Verifikator (Evaluator & Fakultas tidak verifikasi di level proker) */}
                {((isVerifikatorUser && !isEvaluator && curRole !== "fakultas") || isAdmin) &&
                  activeTab !== "terima" &&
                  activeTab !== "tolak" && (
                    <>
                      <button
                        type="button"
                        onClick={handleBatchTerimaVerifikator}
                        disabled={isBatchProcessing}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs hover:shadow transition cursor-pointer disabled:opacity-50"
                        title="Verifikasi dan terima seluruh program kerja terpilih"
                      >
                        {isBatchProcessing ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>Terima Verifikator ({selectedUuids.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBatchRejectReason("");
                          setBatchRejectModalOpen(true);
                        }}
                        disabled={isBatchProcessing}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs hover:shadow transition cursor-pointer disabled:opacity-50"
                        title="Tolak seluruh program kerja terpilih dengan catatan"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Tolak Verifikator ({selectedUuids.length})</span>
                      </button>
                    </>
                  )}

                {/* 3. User level anggaran: Tombol Terima & Tolak Anggaran */}
                {canBatchTerimaAnggaran && (
                  <>
                    <button
                      type="button"
                      onClick={handleBatchTerimaAnggaran}
                      disabled={isBatchProcessing}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs hover:shadow transition cursor-pointer disabled:opacity-50"
                      title="Verifikasi dan terima anggaran seluruh program kerja terpilih"
                    >
                      {isBatchProcessing ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>Terima Anggaran ({selectedUuids.length})</span>
                    </button>
                    {/* Tombol Tolak Anggaran (Batch) di-hide sesuai request (kode di-komentar & tidak dieksekusi)
                    <button
                      type="button"
                      onClick={() => {
                        setBatchRejectReason("");
                        setBatchRejectModalOpen(true);
                      }}
                      disabled={isBatchProcessing}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs hover:shadow transition cursor-pointer disabled:opacity-50"
                      title="Tolak anggaran seluruh program kerja terpilih dengan catatan"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Tolak Anggaran ({selectedUuids.length})</span>
                    </button>
                    */}
                  </>
                )}

                {/* Revisi ke Draft jika verifikator (non-fakultas) / anggaran / admin di tab terima atau tolak */}
                {((isVerifikatorUser && curRole !== "fakultas") ||
                  isAnggaranUser ||
                  isAdmin) &&
                  (activeTab === "terima" || activeTab === "tolak") && (
                    <button
                      type="button"
                      onClick={() => {
                        setBatchRevisiReason("");
                        setBatchRevisiModalOpen(true);
                      }}
                      disabled={isBatchProcessing}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-xs hover:shadow transition cursor-pointer disabled:opacity-50"
                      title="Kembalikan semua program kerja terpilih ke status Draft"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Revisi ke Draft ({selectedUuids.length})</span>
                    </button>
                  )}
              </div>
            </div>
          )}

          <RemoteTable
            ref={tableRef}
            endpoint={tableEndpoint}
            mode={isEvaluator || isAnggaran || isAdmin || curRole === "admin" ? "all" : "paging"}
            token={getValidToken()}
            listcolumns={listColumns}
            groupBy={
              isEvaluator || isAnggaran || isAdmin
                ? (r) =>
                    r.UuidFakultasUnit ||
                    r.IdFakultasUnit ||
                    r.NamaFakultasUnit ||
                    "unknown"
                : null
            }
            renderGroupHeader={
              isEvaluator || isAnggaran || isAdmin ? renderGroupHeader : null
            }
            onDataLoaded={(rows) => setCurrentPageRows(rows || [])}
            disableGlobalSearch={false}
            searchable={true}
            searchPlaceholder="Cari nama program kerja, PIC..."
            emptyMessage={
              activeTab === "menunggu"
                ? "Tidak ada program kerja yang sedang menunggu verifikasi."
                : activeTab === "terima"
                  ? "Belum ada program kerja yang berstatus diterima."
                  : activeTab === "terima_parsial"
                    ? "Belum ada program kerja yang berstatus diterima parsial."
                    : activeTab === "buang"
                      ? "Belum ada program kerja yang dihapus pada tab Buang."
                      : "Belum ada program kerja yang tercatat untuk filter ini."
            }
          />
        </div>
      </div>

      {/* Modal Form Matriks Proker */}
      <ProkerV3FormModal
        open={formModalOpen}
        mode={formModalMode}
        initialData={selectedRow}
        unitOptions={unitOptions}
        tahunOptions={tahunOptions}
        standarOptions={standarOptions}
        indikatorOptions={indikatorOptions}
        loadingOptions={loadingOptions}
        defaultYear={positionYear}
        defaultUnit={userUnitData || user?.fakultas_unit || user?.FakultasUnit}
        onClose={() => setFormModalOpen(false)}
        onSuccess={() => tableRef.current?.reload?.({ resetPage: false })}
      />

      {/* Modal Aktivitas, Anggaran & Upload Dokumen Referensi */}
      <ProkerV3AktivitasModal
        open={aktivitasModalOpen}
        prokerUuid={selectedProkerUuid}
        onClose={() => setAktivitasModalOpen(false)}
        onRefreshParent={() => tableRef.current?.reload?.({ resetPage: false })}
      />

      {/* Confirm Delete Dialog (Khusus Admin) */}
      <ConfirmDeleteDialog
        open={confirmDelete}
        title="Hapus Program Kerja"
        message={`Apakah Anda yakin ingin menghapus program kerja "${selectedRow?.NamaProgram}" beserta seluruh aktivitas dan dokumen terkait?`}
        onClose={() => setConfirmDelete(false)}
        onConfirm={deleteData}
      />

      {/* Soft Delete Modal Input Alasan (User Fakultas / Unit) */}
      <Transition appear show={softDeleteModalOpen} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-50"
          initialFocus={alasanHapusRef}
          onClose={closeSoftDeleteModal}
        >
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" />
          <div className="fixed inset-0 flex items-center justify-center p-4">
            <Dialog.Panel className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-rose-700 font-bold text-base">
                  <Trash2 className="w-5 h-5 shrink-0" />
                  <Dialog.Title as="h2">Hapus Program Kerja</Dialog.Title>
                </div>
                <button
                  type="button"
                  onClick={closeSoftDeleteModal}
                  disabled={isSubmittingSoftDelete}
                  aria-label="Tutup modal"
                  className="p-1 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer disabled:opacity-50"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitSoftDelete} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <p className="text-xs text-gray-700">
                    Program kerja yang dihapus akan dipindahkan ke tab{" "}
                    <span className="font-semibold text-gray-900">Buang</span> dan
                    alasan penghapusannya dicatat di{" "}
                    <span className="font-semibold text-gray-900">History</span>:
                  </p>
                  <div className="text-xs font-bold text-gray-900 bg-rose-50 border border-rose-200 p-2.5 rounded-lg line-clamp-2">
                    {softDeleteRow?.NamaProgram}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="alasan-hapus-proker"
                    className="block text-xs font-semibold text-gray-800"
                  >
                    Alasan Menghapus Program Kerja{" "}
                    <span className="text-rose-700" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <textarea
                    id="alasan-hapus-proker"
                    ref={alasanHapusRef}
                    name="alasan_hapus"
                    rows={4}
                    required
                    aria-required="true"
                    aria-invalid={Boolean(softDeleteError)}
                    aria-describedby="alasan-hapus-help alasan-hapus-error"
                    value={alasanHapus}
                    onChange={(e) => {
                      setAlasanHapus(e.target.value);
                      if (softDeleteError) setSoftDeleteError("");
                    }}
                    placeholder="Tuliskan alasan mengapa program kerja ini dihapus..."
                    className={`w-full p-3 text-xs text-gray-900 border rounded-xl focus:outline-none focus:ring-2 transition ${
                      softDeleteError
                        ? "border-rose-500 focus:ring-rose-500 focus:border-rose-600"
                        : "border-gray-300 focus:ring-rose-500 focus:border-rose-600"
                    }`}
                  />
                  <p id="alasan-hapus-help" className="text-[11px] text-gray-600">
                    Alasan wajib diisi sebelum memindahkan program kerja ke tab Buang.
                  </p>
                  {softDeleteError && (
                    <div
                      id="alasan-hapus-error"
                      role="alert"
                      className="flex items-center gap-1.5 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-lg"
                    >
                      <AlertCircle className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                      <span>{softDeleteError}</span>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={closeSoftDeleteModal}
                    disabled={isSubmittingSoftDelete}
                    className="px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100 rounded-xl transition cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingSoftDelete}
                    className="px-4 py-2 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition shadow-sm cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {isSubmittingSoftDelete ? "Menghapus..." : "Hapus ke Tab Buang"}
                    </span>
                  </button>
                </div>
              </form>
            </Dialog.Panel>
          </div>
        </Dialog>
      </Transition>

      {/* State History Right Drawer */}
      <StateHistoryDrawer
        isOpen={historyDrawerOpen}
        onClose={() => {
          setHistoryDrawerOpen(false);
          setHistoryItem(null);
        }}
        entityUuid={historyItem?.uuid}
        title={historyItem?.title}
        subtitle="Riwayat Transisi Status & Verifikasi"
      />

      {/* Rejection Note Modal */}
      <Transition appear show={rejectModalOpen} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-50"
          onClose={() => setRejectModalOpen(false)}
        >
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" />
          <div className="fixed inset-0 flex items-center justify-center p-4">
            <Dialog.Panel className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2 text-rose-600 font-bold text-base">
                  <AlertCircle className="w-5 h-5" />
                  <span>Alasan Penolakan Program Kerja</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRejectModalOpen(false)}
                  className="text-gray-400 hover:text-gray-600 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-gray-600">
                  Silakan berikan catatan atau alasan penolakan untuk program
                  kerja:
                </p>
                <div className="text-xs font-bold text-gray-900 bg-gray-50 border border-gray-200 p-2.5 rounded-lg line-clamp-2">
                  {rejectingRow?.NamaProgram}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700">
                  Catatan / Alasan Penolakan{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  value={alasanPenolakan}
                  onChange={(e) => setAlasanPenolakan(e.target.value)}
                  placeholder="Tuliskan catatan perbaikan atau alasan mengapa program kerja ini ditolak..."
                  className="w-full p-3 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setRejectModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100 rounded-xl transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isSubmittingReject || !alasanPenolakan.trim()}
                  onClick={handleSubmitRejectProker}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition shadow-sm cursor-pointer"
                >
                  {isSubmittingReject ? "Menyimpan..." : "Tolak Program Kerja"}
                </button>
              </div>
            </Dialog.Panel>
          </div>
        </Dialog>
      </Transition>

      {/* Revisi Note Modal (Evaluator / Verifikator) */}
      <Transition appear show={revisiModalOpen} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-50"
          onClose={() => setRevisiModalOpen(false)}
        >
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" />
          <div className="fixed inset-0 flex items-center justify-center p-4">
            <Dialog.Panel className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2 text-amber-600 font-bold text-base">
                  <RotateCcw className="w-5 h-5" />
                  <span>Catatan Revisi Program Kerja</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRevisiModalOpen(false)}
                  className="text-gray-400 hover:text-gray-600 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-gray-600">
                  Silakan berikan catatan revisi atau instruksi perbaikan untuk pengusul:
                </p>
                <div className="text-xs font-bold text-gray-900 bg-amber-50 border border-amber-200 p-2.5 rounded-lg line-clamp-2">
                  {revisiRow?.NamaProgram}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700">
                  Catatan Revisi <span className="text-amber-500">*</span>
                </label>
                <textarea
                  rows={4}
                  value={catatanRevisi}
                  onChange={(e) => setCatatanRevisi(e.target.value)}
                  placeholder="Tuliskan catatan detail revisi yang perlu diperbaiki oleh pengusul..."
                  className="w-full p-3 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setRevisiModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100 rounded-xl transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isSubmittingRevisi || !catatanRevisi.trim()}
                  onClick={handleSubmitRevisi}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition shadow-sm cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isSubmittingRevisi ? "Menyimpan..." : "Simpan & Minta Revisi"}</span>
                </button>
              </div>
            </Dialog.Panel>
          </div>
        </Dialog>
      </Transition>

      {/* Revisi Status ke Draft Modal */}
      <Transition appear show={revisiDraftModalOpen} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-50"
          onClose={() => setRevisiDraftModalOpen(false)}
        >
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" />
          <div className="fixed inset-0 flex items-center justify-center p-4">
            <Dialog.Panel className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2 text-amber-600 font-bold text-base">
                  <RotateCcw className="w-5 h-5" />
                  <span>Revisi Status ke Draft</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRevisiDraftModalOpen(false)}
                  className="text-gray-400 hover:text-gray-600 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-gray-600">
                  Program kerja dan seluruh aktivitas di dalamnya akan
                  dikembalikan ke status <b>Draft</b> agar dapat
                  diedit/disesuaikan kembali oleh pengaju:
                </p>
                <div className="text-xs font-bold text-gray-900 bg-amber-50 border border-amber-200 p-2.5 rounded-lg line-clamp-2">
                  {rowToRevisiDraft?.NamaProgram}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700">
                  Catatan / Alasan Revisi{" "}
                  <span className="text-gray-400 font-normal">(opsional)</span>
                </label>
                <textarea
                  rows={4}
                  value={alasanRevisiDraft}
                  onChange={(e) => setAlasanRevisiDraft(e.target.value)}
                  placeholder="Tuliskan catatan perbaikan atau alasan pengembalian ke status Draft..."
                  className="w-full p-3 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setRevisiDraftModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100 rounded-xl transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isSubmittingRevisiDraft}
                  onClick={handleSubmitRevisiDraft}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition shadow-sm cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {isSubmittingRevisiDraft
                      ? "Memproses..."
                      : "Kembalikan ke Draft"}
                  </span>
                </button>
              </div>
            </Dialog.Panel>
          </div>
        </Dialog>
      </Transition>

      {/* Modal Batal Program Kerja */}
      <Transition appear show={batalModalOpen} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-50"
          onClose={() => setBatalModalOpen(false)}
        >
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" />
          <div className="fixed inset-0 flex items-center justify-center p-4">
            <Dialog.Panel className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2 text-rose-600 font-bold text-base">
                  <XCircle className="w-5 h-5" />
                  <span>Batalkan Program Kerja</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBatalModalOpen(false)}
                  className="text-gray-400 hover:text-gray-600 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-gray-600">
                  Silakan berikan alasan mengapa program kerja ini dibatalkan:
                </p>
                <div className="text-xs font-bold text-gray-900 bg-rose-50 border border-rose-200 p-2.5 rounded-lg line-clamp-2">
                  {batalTargetProker?.NamaProgram}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700">
                  Catatan Alasan Pembatalan <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  value={catatanBatalInput}
                  onChange={(e) => setCatatanBatalInput(e.target.value)}
                  placeholder="Tuliskan catatan detail alasan mengapa program kerja ini dibatalkan..."
                  className="w-full p-3 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setBatalModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100 rounded-xl transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isSubmittingBatal || !catatanBatalInput.trim()}
                  onClick={handleSubmitBatalProker}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition shadow-sm cursor-pointer inline-flex items-center gap-1.5"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>{isSubmittingBatal ? "Menyimpan..." : "Simpan Pembatalan"}</span>
                </button>
              </div>
            </Dialog.Panel>
          </div>
        </Dialog>
      </Transition>

      {/* Confirmation Dialog Unbatal Program Kerja */}
      <Transition appear show={confirmUnbatalOpen} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-50"
          onClose={() => setConfirmUnbatalOpen(false)}
        >
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" />
          <div className="fixed inset-0 flex items-center justify-center p-4">
            <Dialog.Panel className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2 text-emerald-600 font-bold text-base">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Aktifkan Kembali Program Kerja</span>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmUnbatalOpen(false)}
                  className="text-gray-400 hover:text-gray-600 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-gray-600">
                Apakah Anda yakin ingin membatalkan status Batal dan mengaktifkan kembali program kerja ini?
              </p>
              <div className="text-xs font-bold text-gray-900 bg-emerald-50 border border-emerald-200 p-2.5 rounded-lg line-clamp-2">
                {batalTargetProker?.NamaProgram}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setConfirmUnbatalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100 rounded-xl transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isSubmittingBatal}
                  onClick={handleConfirmUnbatalProker}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition shadow-sm cursor-pointer inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isSubmittingBatal ? "Menyimpan..." : "Ya, Aktifkan Kembali"}</span>
                </button>
              </div>
            </Dialog.Panel>
          </div>
        </Dialog>
      </Transition>

      {/* Batch Rejection Modal (Verifikator & Anggaran) */}
      <Transition appear show={batchRejectModalOpen} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-50"
          onClose={() => setBatchRejectModalOpen(false)}
        >
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" />
          <div className="fixed inset-0 flex items-center justify-center p-4">
            <Dialog.Panel className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2 text-rose-600 font-bold text-base">
                  <AlertCircle className="w-5 h-5" />
                  <span>
                    {isAnggaranUser
                      ? "Tolak Anggaran Program Kerja Terpilih"
                      : "Tolak Verifikator Program Kerja Terpilih"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setBatchRejectModalOpen(false)}
                  className="text-gray-400 hover:text-gray-600 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-gray-600">
                  Anda akan menolak secara serentak{" "}
                  <b className="text-rose-600">{selectedUuids.length}</b>{" "}
                  program kerja yang dipilih. Silakan berikan catatan atau
                  alasan penolakan:
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700">
                  Catatan / Alasan Penolakan{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  value={batchRejectReason}
                  onChange={(e) => setBatchRejectReason(e.target.value)}
                  placeholder="Tuliskan catatan perbaikan atau alasan mengapa program-program kerja ini ditolak..."
                  className="w-full p-3 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setBatchRejectModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100 rounded-xl transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={
                    isSubmittingBatchReject || !batchRejectReason.trim()
                  }
                  onClick={handleBatchSubmitReject}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition shadow-sm cursor-pointer"
                >
                  {isSubmittingBatchReject
                    ? "Menyimpan..."
                    : `Tolak ${selectedUuids.length} Proker`}
                </button>
              </div>
            </Dialog.Panel>
          </div>
        </Dialog>
      </Transition>

      {/* Batch Revisi ke Draft Modal (Verifikator & Anggaran) */}
      <Transition appear show={batchRevisiModalOpen} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-50"
          onClose={() => setBatchRevisiModalOpen(false)}
        >
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" />
          <div className="fixed inset-0 flex items-center justify-center p-4">
            <Dialog.Panel className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2 text-amber-600 font-bold text-base">
                  <RotateCcw className="w-5 h-5" />
                  <span>Revisi Status ke Draft Serentak</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBatchRevisiModalOpen(false)}
                  className="text-gray-400 hover:text-gray-600 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-gray-600">
                  <b className="text-amber-600">{selectedUuids.length}</b>{" "}
                  program kerja yang dipilih akan dikembalikan ke status{" "}
                  <b>Draft</b> agar dapat diperbaiki kembali oleh pengaju.
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700">
                  Catatan / Alasan Revisi{" "}
                  <span className="text-gray-400 font-normal">(opsional)</span>
                </label>
                <textarea
                  rows={3}
                  value={batchRevisiReason}
                  onChange={(e) => setBatchRevisiReason(e.target.value)}
                  placeholder="Tuliskan catatan perbaikan atau alasan pengembalian ke status Draft..."
                  className="w-full p-3 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setBatchRevisiModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100 rounded-xl transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isSubmittingBatchRevisi}
                  onClick={handleBatchSubmitRevisiDraft}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition shadow-sm cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {isSubmittingBatchRevisi
                      ? "Menyimpan..."
                      : `Kembalikan ${selectedUuids.length} Proker ke Draft`}
                  </span>
                </button>
              </div>
            </Dialog.Panel>
          </div>
        </Dialog>
      </Transition>

      {/* Analisis Risiko Detail Modal */}
      <ProkerV3RiskModal
        open={riskModalState.open}
        proker={riskModalState.proker}
        onClose={() => setRiskModalState({ open: false, proker: null })}
      />

      {/* Modal Analisis SWOT untuk Mobile */}
      <Transition appear show={mobileSwotModal.isOpen} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-50 md:hidden"
          onClose={() =>
            setMobileSwotModal({
              isOpen: false,
              groupKey: null,
              row: null,
              unitName: "",
            })
          }
        >
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-200"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-150"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs" />
          </Transition.Child>

          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-3">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-200"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="ease-in duration-150"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <Dialog.Panel className="w-full max-w-lg transform overflow-hidden rounded-2xl bg-white shadow-2xl transition-all border border-gray-200 flex flex-col max-h-[85vh]">
                  <div className="px-4 py-3 bg-gradient-to-r from-purple-50 to-indigo-50 border-b border-gray-200 flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 text-purple-600 shrink-0" />
                      <Dialog.Title className="text-sm font-bold text-gray-900 line-clamp-1">
                        Analisis SWOT: {mobileSwotModal.unitName}
                      </Dialog.Title>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setMobileSwotModal({
                          isOpen: false,
                          groupKey: null,
                          row: null,
                          unitName: "",
                        })
                      }
                      className="p-1 rounded-lg text-gray-400 hover:text-gray-700 transition cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="p-3 overflow-y-auto">
                    {mobileSwotModal.row && (
                      <ProkerV3SwotView
                        fakultasUnitId={
                          mobileSwotModal.row.UuidFakultasUnit ||
                          mobileSwotModal.row.IdFakultasUnit
                        }
                        targetName={mobileSwotModal.unitName}
                        tahun={
                          selectedTahun && selectedTahun !== "all"
                            ? selectedTahun
                            : positionYear ||
                              mobileSwotModal.row.Tahun ||
                              "2026"
                        }
                      />
                    )}
                  </div>
                  <div className="p-3 bg-gray-50 border-t border-gray-200 flex justify-end shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setMobileSwotModal({
                          isOpen: false,
                          groupKey: null,
                          row: null,
                          unitName: "",
                        })
                      }
                      className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-gray-200 hover:bg-gray-300 text-gray-700 transition cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </>
  );
}
