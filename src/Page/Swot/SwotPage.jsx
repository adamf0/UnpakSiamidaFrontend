import React, { useRef, useState, useEffect, useMemo } from "react";
import RemoteTable from "@/Components/RemoteTable";
import SwotFormModal from "./SwotFormModal";
import ConfirmDeleteDialog from "@/Components/ConfirmDeleteDialog";
import SearchSelect from "@/Components/SearchSelect";
import { useToast } from "@/Providers/ToastProvider";
import { useContent } from "@/Providers/ContentProvider";
import { useAuth } from "@/Providers/AuthProvider";
import Navbar from "@/Components/Navbar";
import ChangeLevelModal from "@/Components/ChangeLevelModal";
import PageHeader from "@/Components/PageHeader";
import AdminOnlyBlockCard from "@/Components/AdminOnlyBlockCard";
import Tooltip from "@/Components/Tooltip";
import { isEmpty, throwIfResponseNotOk, renderLabelFakultasUnit } from "@/Common/Utils";
import { apiClient } from "@/Common/api";
import {
  Plus,
  Pencil,
  Trash2,
  PieChart,
  ShieldCheck,
  AlertTriangle,
  TrendingUp,
  AlertCircle,
  Building2,
  Calendar,
  Filter,
  CheckCircle2,
  Layers,
  RotateCcw,
} from "lucide-react";

const KATEGORI_CONFIG = {
  Kekuatan: {
    label: "Kekuatan (Strengths)",
    short: "S",
    bgBadge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    cardBg: "bg-emerald-50/70 border-emerald-300 text-emerald-950",
    iconColor: "text-emerald-700",
    icon: ShieldCheck,
  },
  Kelemahan: {
    label: "Kelemahan (Weaknesses)",
    short: "W",
    bgBadge: "bg-rose-50 text-rose-800 border-rose-200",
    cardBg: "bg-rose-50/70 border-rose-300 text-rose-950",
    iconColor: "text-rose-700",
    icon: AlertCircle,
  },
  Peluang: {
    label: "Peluang (Opportunities)",
    short: "O",
    bgBadge: "bg-sky-50 text-sky-800 border-sky-200",
    cardBg: "bg-sky-50/70 border-sky-300 text-sky-950",
    iconColor: "text-sky-700",
    icon: TrendingUp,
  },
  Ancaman: {
    label: "Ancaman (Threats)",
    short: "T",
    bgBadge: "bg-amber-50 text-amber-800 border-amber-200",
    cardBg: "bg-amber-50/70 border-amber-300 text-amber-950",
    iconColor: "text-amber-700",
    icon: AlertTriangle,
  },
};

const SwotPage = () => {
  const tableRef = useRef(null);
  const { addToast } = useToast();
  const { getValidToken, user } = useAuth();
  const {
    level,
    listLevel,
    setLevel,
    openChangeLevel,
    setOpenChangeLevel,
    positionYear,
  } = useContent();

  const curRole = String(
    level || localStorage.getItem("activeLevel") || user?.level || ""
  ).toLowerCase().trim();
  const isLevelUser = curRole === "user";
  const isAdmin =
    curRole === "admin" ||
    String(user?.level || "").toLowerCase().trim() === "admin";
  const isRoleBlocked = Boolean(curRole) && !isAdmin && !isLevelUser;
  const isEvaluator = curRole === "evaluator" || curRole.includes("evaluator") || curRole === "anggaran" || curRole === "keuangan";
  const canFilterUnit = isAdmin || isEvaluator;

  // Filter States
  const [selectedTahun, setSelectedTahun] = useState("");
  const [selectedTahunObj, setSelectedTahunObj] = useState(null);
  const [selectedFakultas, setSelectedFakultas] = useState("");
  const [selectedFakultasObj, setSelectedFakultasObj] = useState(null);
  const [selectedKategori, setSelectedKategori] = useState("");

  // Options Lists
  const [tahunList, setTahunList] = useState([]);
  const [fakultasList, setFakultasList] = useState([]);
  const [userUnitData, setUserUnitData] = useState(null);
  const [loadingTahun, setLoadingTahun] = useState(true);
  const [loadingFakultas, setLoadingFakultas] = useState(true);

  // Loading & Counts for SWOT Cards
  const [loadingCards, setLoadingCards] = useState(true);
  const [swotCounts, setSwotCounts] = useState({
    Kekuatan: null,
    Kelemahan: null,
    Peluang: null,
    Ancaman: null,
  });

  // Cek apakah user memiliki fakultas_unit yang ditugaskan dengan role user
  const hasFakultasUnit = useMemo(() => {
    if (userUnitData?.id || userUnitData?.UUID) return true;
    if (
      user?.fakultas_unit ||
      user?.id_fakultas_unit ||
      user?.FakultasUnit ||
      user?.uuid_fakultas_unit
    ) {
      return true;
    }
    if (Array.isArray(user?.extra_role) && user.extra_role.length > 0) {
      const posYear = localStorage.getItem("positionYear") || positionYear;
      return user.extra_role.some((r) => {
        const rRole = String(r.role ?? r.Role ?? "").toLowerCase().trim();
        if (rRole && rRole !== "user") return false;
        if (posYear && r.tahun && String(r.tahun) !== String(posYear)) return false;
        const uId = r.id_fakultas_unit ?? r.IdFakultasUnit ?? r.uuid_fakultas_unit;
        return Boolean(uId && String(uId) !== "0");
      });
    }
    return false;
  }, [user, userUnitData, positionYear]);

  // Tombol tambah, edit, hapus hanya muncul untuk Admin atau level user dengan role user fakultas/unit
  const isUnitManager = isLevelUser && hasFakultasUnit;
  const canManage = isAdmin || isUnitManager;

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("new");
  const [selectedRow, setSelectedRow] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const activeRoleUnit = useMemo(() => {
    if (Array.isArray(user?.extra_role)) {
      const posYear = String(localStorage.getItem("positionYear") || positionYear || "").trim();
      const match =
        user.extra_role.find((r) => {
          const rRole = String(r.role ?? r.Role ?? "").toLowerCase().trim();
          const rYear = String(r.tahun ?? r.Tahun ?? "").trim();
          return rRole === curRole && (!posYear || !rYear || rYear === posYear);
        }) ||
        user.extra_role.find((r) => String(r.role ?? r.Role ?? "").toLowerCase().trim() === curRole);
      if (match) {
        return { name: match.nama_fakultas_unit || match.NamaFakultasUnit || "" };
      }
    }
    return { name: userUnitData?.nama || user?.nama_fakultas_unit || "" };
  }, [user, curRole, positionYear, userUnitData]);

  useEffect(() => {
    if (isRoleBlocked) {
      setModalOpen(false);
      setConfirmDelete(false);
    }
  }, [isRoleBlocked]);

  // Fetch Options
  useEffect(() => {
    if (isRoleBlocked) {
      setLoadingTahun(false);
      setLoadingFakultas(false);
      return;
    }
    const fetchMetadata = async () => {
      const token = getValidToken();
      if (isEmpty(token)) {
        setLoadingTahun(false);
        setLoadingFakultas(false);
        return;
      }

      setLoadingTahun(true);
      setLoadingFakultas(true);
      try {
        const [resTahun, resFu] = await Promise.allSettled([
          apiClient.get("/tahunprokers?mode=all"),
          apiClient.get("/fakultasunits?mode=all"),
        ]);

        if (resTahun.status === "fulfilled") {
          const jsonTahun = resTahun.value?.data;
          setTahunList(Array.isArray(jsonTahun) ? jsonTahun : []);
        }
        setLoadingTahun(false);

        const jsonFu = resFu.status === "fulfilled" ? resFu.value?.data : [];
        const list = Array.isArray(jsonFu) ? jsonFu : (jsonFu?.data || []);
        setFakultasList(list);

        // Cari unit milik user
        let myFuId =
          user?.fakultas_unit ||
          user?.id_fakultas_unit ||
          user?.FakultasUnit ||
          user?.uuid_fakultas_unit;

        if (!myFuId && Array.isArray(user?.extra_role) && user.extra_role.length > 0) {
          const posYear = localStorage.getItem("positionYear") || positionYear;
          const matchYearRole = user.extra_role.find((r) => {
            const rRole = String(r.role ?? r.Role ?? "").toLowerCase().trim();
            const rYear = String(r.tahun ?? r.Tahun ?? "").trim();
            const uId = r.id_fakultas_unit ?? r.IdFakultasUnit ?? r.uuid_fakultas_unit;
            return (!rRole || rRole === "user") && (!posYear || rYear === String(posYear)) && Boolean(uId && String(uId) !== "0");
          });
          if (matchYearRole) {
            myFuId = matchYearRole.id_fakultas_unit ?? matchYearRole.IdFakultasUnit ?? matchYearRole.uuid_fakultas_unit;
          } else {
            const matchYear = user.extra_role.find((r) => {
              const rYear = String(r.tahun ?? r.Tahun ?? "").trim();
              const uId = r.id_fakultas_unit ?? r.IdFakultasUnit ?? r.uuid_fakultas_unit;
              return (!posYear || rYear === String(posYear)) && Boolean(uId && String(uId) !== "0");
            });
            if (matchYear) {
              myFuId = matchYear.id_fakultas_unit ?? matchYear.IdFakultasUnit ?? matchYear.uuid_fakultas_unit;
            } else {
              const anyMatch = user.extra_role.find((r) => {
                const uId = r.id_fakultas_unit ?? r.IdFakultasUnit ?? r.uuid_fakultas_unit;
                return Boolean(uId && String(uId) !== "0");
              });
              if (anyMatch) {
                myFuId = anyMatch.id_fakultas_unit ?? anyMatch.IdFakultasUnit ?? anyMatch.uuid_fakultas_unit;
              }
            }
          }
        }

        if (myFuId) {
          const myUnit = list.find(
            (u) =>
              (u.UUID || u.uuid) === myFuId ||
              String(u.ID ?? u.id) === String(myFuId)
          );
          if (myUnit) {
            setUserUnitData({
              id: myUnit.UUID || myUnit.uuid,
              UUID: myUnit.UUID || myUnit.uuid,
              rawId: myUnit.ID ?? myUnit.id,
              nama: `${myUnit.Nama || myUnit.nama || ""}${
                myUnit.Jenjang || myUnit.jenjang ? ` (${myUnit.Jenjang || myUnit.jenjang})` : ""
              }`.trim(),
            });
          } else {
            setUserUnitData({
              id: myFuId,
              UUID: myFuId,
              nama: user?.nama_fakultas_unit || user?.NamaFakultasUnit || `Unit #${myFuId}`,
            });
          }
        }
      } catch (err) {
        console.error("Gagal mengambil master data filter:", err);
      } finally {
        setLoadingTahun(false);
        setLoadingFakultas(false);
      }
    };

    fetchMetadata();
  }, [getValidToken, user?.fakultas_unit, user?.extra_role, positionYear, isRoleBlocked]);

  // Fetch SWOT Counts for Filter Cards
  const fetchSwotCounts = async () => {
    if (isRoleBlocked) {
      setLoadingCards(false);
      return;
    }
    const token = getValidToken();
    if (isEmpty(token)) return;

    setLoadingCards(true);
    try {
      const params = new URLSearchParams({ mode: "all" });
      if (selectedTahun && selectedTahun !== "all") {
        params.append("filter_tahun", selectedTahun);
      }
      if (canFilterUnit) {
        if (selectedFakultas && selectedFakultas !== "all") {
          params.append("filter_fakultas_unit", selectedFakultas);
        }
      } else {
        const fu = userUnitData?.UUID || userUnitData?.id || user?.fakultas_unit;
        if (fu) {
          params.append("filter_fakultas_unit", String(fu));
        }
      }
      const res = await apiClient.get(`/swots?${params.toString()}`);
      const raw = res?.data;
      const list = Array.isArray(raw) ? raw : raw?.data || [];
      const counts = { Kekuatan: 0, Kelemahan: 0, Peluang: 0, Ancaman: 0 };
      if (Array.isArray(list)) {
        list.forEach((item) => {
          const kat = item.Kategori || item.kategori;
          if (counts[kat] !== undefined) {
            counts[kat] += 1;
          }
        });
      }
      setSwotCounts(counts);
    } catch (err) {
      console.error("Gagal mengambil ringkasan SWOT:", err);
    } finally {
      setLoadingCards(false);
    }
  };

  useEffect(() => {
    fetchSwotCounts();
  }, [getValidToken, selectedTahun, selectedFakultas, canFilterUnit, user?.fakultas_unit, userUnitData, isRoleBlocked]);

  // Mapped Options for SearchSelect Filters
  const tahunOptions = useMemo(() => {
    return (tahunList || []).map((t) => ({
      id: String(t.Tahun || t.UUID || t.id),
      UUID: t.UUID,
      nama: String(t.Tahun),
      ...t,
    }));
  }, [tahunList]);

  const fakultasOptions = useMemo(() => {
    return (fakultasList || []).map((fu) => ({
      id: fu.UUID,
      UUID: fu.UUID,
      rawId: fu.ID,
      nama: `${fu.Nama || ""}${fu.Jenjang ? ` (${fu.Jenjang})` : ""}`.trim(),
      ...fu,
    }));
  }, [fakultasList]);

  // Construct Dynamic RemoteTable Endpoint
  const tableEndpoint = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedTahun && selectedTahun !== "all") {
      params.append("filter_tahun", selectedTahun);
    }
    if (selectedKategori && selectedKategori !== "all") {
      params.append("filter_kategori", selectedKategori);
    }

    if (canFilterUnit) {
      if (selectedFakultas && selectedFakultas !== "all") {
        params.append("filter_fakultas_unit", selectedFakultas);
      }
    } else {
      // Non-admin / non-evaluator: kunci ke unit kerja sendiri
      const fu = userUnitData?.UUID || userUnitData?.id || user?.fakultas_unit;
      if (fu) {
        params.append("filter_fakultas_unit", String(fu));
      }
    }

    const qs = params.toString();
    return `/swots${qs ? `?${qs}` : ""}`;
  }, [selectedTahun, selectedKategori, selectedFakultas, canFilterUnit, user?.fakultas_unit, userUnitData]);

  const openNew = () => {
    if (!canManage) {
      addToast(
        "warning",
        "Akses ditolak: Hanya level admin dan level user yang memiliki fakultas/unit yang dapat menambah data"
      );
      return;
    }
    setModalMode("new");
    setSelectedRow(null);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    if (!canManage) {
      addToast(
        "warning",
        "Akses ditolak: Hanya level admin dan level user yang memiliki fakultas/unit yang dapat mengedit data"
      );
      return;
    }
    setModalMode("edit");
    setSelectedRow(row);
    setModalOpen(true);
  };

  const handleDelete = async () => {
    if (!canManage) {
      addToast(
        "warning",
        "Akses ditolak: Hanya level admin dan level user yang memiliki fakultas/unit yang dapat menghapus data"
      );
      return;
    }
    if (!selectedRow?.UUID) return;

    try {
      await apiClient.delete(`/swot/${selectedRow.UUID}`);
      addToast("success", "Berhasil menghapus analisis SWOT");
      fetchSwotCounts();
    } catch (err) {
      addToast(
        "error",
        err?.message || "Gagal menghapus data"
      );
    } finally {
      setConfirmDelete(false);
      tableRef.current?.reload?.({ resetPage: true });
    }
  };

  // Columns definition for RemoteTable
  const listColumns = [
    {
      key: "Tahun",
      label: "Tahun",
      width: "90px",
      renderKey: (r) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-gray-100 text-gray-800 border border-gray-200">
          {r.Tahun || "-"}
        </span>
      ),
    },
    {
      key: "fakultas_unit",
      label: "Fakultas / Unit",
      width: "180px",
      renderKey: (r) => (
        <div className="flex items-center gap-1.5 text-xs font-medium text-gray-900">
          <Building2 className="w-3.5 h-3.5 text-purple-600 shrink-0" />
          <span className="line-clamp-2">
            {renderLabelFakultasUnit(r) || r.NamaFakultasUnit || "Unit Terdaftar"}
          </span>
        </div>
      ),
    },
    {
      key: "kategori",
      label: "Kategori",
      width: "180px",
      minWidth: "180px",
      searchable: true,
      renderKey: (r) => {
        const config = KATEGORI_CONFIG[r.Kategori] || {
          label: r.Kategori,
          short: "?",
          bgBadge: "bg-gray-100 text-gray-700 border-gray-200",
        };
        const Icon = config.icon || PieChart;
        return (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${config.bgBadge}`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{config.label}</span>
          </span>
        );
      },
    },
    {
      key: "faktor",
      label: "Faktor",
      minWidth: "260px",
      searchable: true,
      renderKey: (r) => (
        <span className="text-sm font-semibold text-gray-900">
          {r.Faktor || "-"}
        </span>
      ),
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
              setLevel(val);
              localStorage.setItem("activeLevel", val);
              if (positionYear) {
                localStorage.setItem("activeLevelYear", String(positionYear));
              }
              setOpenChangeLevel(false);
            }}
          />
        )}
      />

      <div className="p-4 sm:p-6 bg-gray-50 min-h-screen space-y-4">
        {/* Page Header */}
        <PageHeader
          icon={PieChart}
          title="Analisis SWOT"
          subtitle="Manajemen analisis Strengths, Weaknesses, Opportunities, dan Threats untuk perencanaan strategis mutu unit"
        />

        {isRoleBlocked ? (
          <AdminOnlyBlockCard
            pageTitle="Analisis SWOT"
            curRole={curRole}
            activeRoleUnit={activeRoleUnit}
            onChangeLevel={() => setOpenChangeLevel(true)}
            badgeText="Akses Terbatas: Khusus Peran User"
            requiredRoleText="Pengelola Unit (User) atau Administrator"
            requiredRoleLabel="Pengelola Unit (User)"
            requiredRoleBadge="Wajib User"
          />
        ) : (
          <>
        {/* Status Role & Scoping Notification Banner */}
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase font-bold tracking-wider text-gray-500">
                  Lingkup Akses:
                </span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                    isAdmin
                      ? "bg-indigo-100 text-indigo-800"
                      : isEvaluator
                      ? "bg-purple-100 text-purple-800"
                      : canManage
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {isAdmin
                    ? "Admin (Semua Unit)"
                    : isEvaluator
                    ? "Evaluator (Semua Unit)"
                    : canManage
                    ? "Pengelola Unit"
                    : "Pratinjau (Lihat Saja)"}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-700 font-medium mt-0.5">
                {isAdmin
                  ? "Menampilkan seluruh data analisis SWOT universitas. Sebagai admin, Anda dapat menambah, mengubah, dan memfilter per fakultas/unit."
                  : isEvaluator
                  ? "Menampilkan seluruh data analisis SWOT universitas dalam mode evaluator (lihat saja). Anda dapat memfilter per fakultas/unit."
                  : canManage
                  ? `Tabel secara otomatis menampilkan data khusus unit Anda (${
                      userUnitData?.nama || user?.nama_fakultas_unit || user?.fakultas_unit || "Unit Terdaftar"
                    }). Anda dapat menambah, mengubah, dan menghapus data SWOT unit Anda.`
                  : `Tabel secara otomatis menampilkan data khusus unit Anda (${
                      userUnitData?.nama || user?.nama_fakultas_unit || user?.fakultas_unit || "Unit Terdaftar"
                    }) dalam mode pratinjau (hanya level admin dan level user yang memiliki fakultas/unit yang dapat menambah, mengubah, atau menghapus data).`}
              </p>
            </div>
          </div>

          {/* Filter Controls Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Filter Tahun */}
            <div className="w-44 min-w-[140px]">
              <SearchSelect
                icon={Calendar}
                placeholder="Semua Tahun"
                loading={loadingTahun}
                options={tahunOptions}
                value={selectedTahunObj}
                onChange={(item) => {
                  setSelectedTahunObj(item);
                  setSelectedTahun(item ? String(item.Tahun || item.nama || item.id) : "");
                }}
                className="!py-1.5 !text-xs !rounded-xl !bg-gray-50/80 hover:!bg-white focus:!bg-white !border-gray-200"
              />
            </div>

            {/* Filter Fakultas / Unit (Aktif untuk Admin & Evaluator) */}
            {canFilterUnit && (
              <div className="w-56 min-w-[180px]">
                <SearchSelect
                  icon={Building2}
                  placeholder="Semua Fakultas/Unit"
                  loading={loadingFakultas}
                  options={fakultasOptions}
                  value={selectedFakultasObj}
                  onChange={(item) => {
                    setSelectedFakultasObj(item);
                    setSelectedFakultas(item ? String(item.UUID || item.id) : "");
                  }}
                  className="!py-1.5 !text-xs !rounded-xl !bg-gray-50/80 hover:!bg-white focus:!bg-white !border-gray-200"
                />
              </div>
            )}

            {/* Tombol Reset Filter */}
            {(selectedTahun || selectedFakultas || selectedKategori) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedTahun("");
                  setSelectedTahunObj(null);
                  setSelectedFakultas("");
                  setSelectedFakultasObj(null);
                  setSelectedKategori("");
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-semibold rounded-lg transition cursor-pointer"
                title="Reset semua filter"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 Kuadran Matrix Quick Filter Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {loadingCards ? (
            // Skeleton Loading 4 Kartu Kuadran SWOT
            Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={`swot-skeleton-${idx}`}
                className="p-4 rounded-xl border border-gray-200 bg-white shadow-2xs animate-pulse relative overflow-hidden"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="w-9 h-9 rounded-lg bg-gray-200" />
                  <div className="w-6 h-6 rounded bg-gray-100" />
                </div>
                <div className="h-4 bg-gray-200 rounded w-4/5 mb-2" />
                <div className="flex items-center justify-between mt-2">
                  <div className="h-3 bg-gray-200 rounded w-2/5" />
                  <div className="h-4 w-12 bg-gray-100 rounded-full" />
                </div>
              </div>
            ))
          ) : (
            Object.entries(KATEGORI_CONFIG).map(([key, config]) => {
              const Icon = config.icon;
              const isSelected = selectedKategori === key;
              const count = swotCounts[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    setSelectedKategori((prev) => (prev === key ? "" : key))
                  }
                  className={`p-4 rounded-xl border text-left transition relative cursor-pointer ${
                    isSelected
                      ? `${config.cardBg} ring-2 ring-purple-600 shadow-md`
                      : "bg-white border-gray-200 hover:border-gray-300 hover:shadow-xs"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                        isSelected ? "bg-white/80 shadow-xs" : "bg-gray-100"
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${config.iconColor}`} />
                    </div>
                    <span className="text-xl font-extrabold text-gray-300">
                      {config.short}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-gray-900 leading-tight">
                    {config.label}
                  </div>
                  <div className="flex items-center justify-between text-xs text-gray-500 mt-1">
                    <span>
                      {isSelected
                        ? "Filter aktif (klik untuk lepas)"
                        : "Klik untuk filter"}
                    </span>
                    {count !== null && count !== undefined && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          isSelected
                            ? "bg-white/90 text-purple-800 border-purple-200"
                            : "bg-gray-100 text-gray-700 border-gray-200"
                        }`}
                      >
                        {count} data
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Remote Table Section */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
          <RemoteTable
            ref={tableRef}
            endpoint={tableEndpoint}
            mode="paging"
            token={getValidToken()}
            onError={(err) => {
              console.error("TABLE ERROR SWOT:", err);
            }}
            renderAddAction={
              canManage ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs font-semibold shadow-2xs transition shrink-0 cursor-pointer"
                  onClick={openNew}
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah SWOT</span>
                </button>
              ) : null
            }
            listcolumns={listColumns}
            renderAction={
              canManage
                ? ({ row, close }) => (
                    <div className="flex flex-col gap-0.5">
                      <button
                        type="button"
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-gray-700 hover:text-amber-700 hover:bg-amber-50/80 rounded-xl transition cursor-pointer text-left group"
                        onClick={() => {
                          openEdit(row);
                          close();
                        }}
                      >
                        <Pencil className="w-4 h-4 text-amber-600 shrink-0 group-hover:scale-110 transition-transform" />
                        <span>Edit SWOT</span>
                      </button>

                      <div className="my-1 border-t border-gray-150" />

                      <button
                        type="button"
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50/80 rounded-xl transition cursor-pointer text-left group"
                        onClick={() => {
                          setSelectedRow(row);
                          setConfirmDelete(true);
                          close();
                        }}
                      >
                        <Trash2 className="w-4 h-4 text-rose-500 shrink-0 group-hover:scale-110 transition-transform" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  )
                : null
            }
          />
        </div>

        {/* Modals */}
        <SwotFormModal
          open={modalOpen}
          mode={modalMode}
          data={selectedRow}
          isAdmin={isAdmin}
          userUnit={userUnitData}
          loadingUserUnit={loadingFakultas}
          onClose={() => setModalOpen(false)}
          onSuccess={() => {
            fetchSwotCounts();
            tableRef.current?.reload?.({ resetPage: true });
          }}
        />

        <ConfirmDeleteDialog
          open={confirmDelete}
          title="Hapus Analisis SWOT"
          message={`Apakah Anda yakin ingin menghapus analisis SWOT "${selectedRow?.Faktor || ""}"? Data yang dihapus tidak dapat dikembalikan.`}
          onClose={() => setConfirmDelete(false)}
          onConfirm={handleDelete}
        />
          </>
        )}
      </div>
    </>
  );
};

export default SwotPage;
