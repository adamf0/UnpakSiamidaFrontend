import RemoteTable from "@/Components/RemoteTable";
import React, { useEffect, useMemo, useRef, useState } from "react";
import IndikatorRenstraFormModal from "./IndikatorRenstraFormModal";
import IndikatorRenstraIkuModal from "./IndikatorRenstraIkuModal";
import ConfirmDeleteDialog from "@/Components/ConfirmDeleteDialog";
import Navbar from "@/Components/Navbar";
import ChangeLevelModal from "@/Components/ChangeLevelModal";
import { useContent } from "@/Providers/ContentProvider";
import {
  Plus,
  Pencil,
  Trash2,
  Target,
  Building2,
  Calendar,
  Layers,
  RotateCcw,
  BookmarkCheck,
} from "lucide-react";
import Tooltip from "@/Components/Tooltip";
import { useAuth } from "@/Providers/AuthProvider";
import { useToast } from "@/Providers/ToastProvider";
import { isEmpty } from "@/Common/Utils";
import { apiClient } from "@/Common/api";
import PageHeader from "@/Components/PageHeader";
import SearchSelect from "@/Components/SearchSelect";
import MultiSearchSelect from "@/Components/MultiSearchSelect";
import AdminOnlyBlockCard from "@/Components/AdminOnlyBlockCard";

const IndikatorRenstraPage = () => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const tableRef = useRef(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("new");
  const [selectedRow, setSelectedRow] = useState(null);
  const [ikuModalOpen, setIkuModalOpen] = useState(false);
  const [selectedIkuRow, setSelectedIkuRow] = useState(null);
  const { getValidToken, user } = useAuth();
  const { addToast } = useToast();
  const {
    level,
    listLevel,
    setLevel,
    openChangeLevel,
    setOpenChangeLevel,
  } = useContent();

  const isAdmin = level === "admin" || user?.level === "admin";

  // Filter States
  const [selectedTahun, setSelectedTahun] = useState("");
  const [selectedTahunObj, setSelectedTahunObj] = useState(null);
  const [selectedStandar, setSelectedStandar] = useState("");
  const [selectedStandarObj, setSelectedStandarObj] = useState(null);
  const [selectedIkus, setSelectedIkus] = useState([]);

  // Options Lists
  const [tahunList, setTahunList] = useState([]);
  const [standarList, setStandarList] = useState([]);
  const [ikuList, setIkuList] = useState([]);
  const [loadingTahun, setLoadingTahun] = useState(true);
  const [loadingStandar, setLoadingStandar] = useState(true);
  const [loadingIku, setLoadingIku] = useState(true);

  // Fetch filter metadata (Tahun, Standar & Master IKU) secara paralel
  useEffect(() => {
    let active = true;

    const fetchTahun = async () => {
      setLoadingTahun(true);
      try {
        let years = [];
        try {
          const res = await apiClient.get("/tahunrenstras?mode=all");
          const data = res?.data ?? res;
          if (Array.isArray(data) && data.length > 0) {
            years = data;
          }
        } catch (e) {
          console.warn("Gagal fetch tahunrenstras:", e);
        }

        if (years.length === 0) {
          try {
            const res = await apiClient.get("/tahunprokers?mode=all");
            const data = res?.data ?? res;
            if (Array.isArray(data)) {
              years = data;
            }
          } catch (e) {
            console.warn("Gagal fetch tahunprokers:", e);
          }
        }

        const uniqueYears = [];
        const seen = new Set();
        for (const item of years) {
          const y = String(item.Tahun || item.tahun || "").trim();
          if (y && !seen.has(y)) {
            seen.add(y);
            uniqueYears.push({
              id: item.UUID || item.id || y,
              Tahun: y,
              nama: y,
              ...item,
            });
          }
        }
        uniqueYears.sort((a, b) => Number(b.Tahun) - Number(a.Tahun));
        if (active) setTahunList(uniqueYears);
      } finally {
        if (active) setLoadingTahun(false);
      }
    };

    const fetchStandar = async () => {
      setLoadingStandar(true);
      try {
        const resStandar = await apiClient.get("/standarrenstras?mode=all");
        const dataStandar = resStandar?.data ?? resStandar;
        const list = Array.isArray(dataStandar) ? dataStandar : [];
        const mappedStandar = list.map((s) => ({
          id: s.UUID || s.Uuid || s.id,
          UUID: s.UUID || s.Uuid,
          nama: s.Nama || s.nama || "",
          ...s,
        }));
        if (active) setStandarList(mappedStandar);
      } catch (err) {
        console.error("Gagal mengambil standar renstra:", err);
      } finally {
        if (active) setLoadingStandar(false);
      }
    };

    const fetchIku = async () => {
      setLoadingIku(true);
      try {
        const resIku = await apiClient.get("/master_iku");
        const dataIku = resIku?.data ?? resIku;
        if (active && Array.isArray(dataIku)) {
          setIkuList(dataIku);
        }
      } catch (e) {
        console.warn("Gagal fetch master_iku:", e);
      } finally {
        if (active) setLoadingIku(false);
      }
    };

    fetchTahun();
    fetchStandar();
    fetchIku();

    return () => {
      active = false;
    };
  }, []);

  // Dynamic RemoteTable Endpoint
  const tableEndpoint = useMemo(() => {
    const filterParts = [];
    if (selectedTahun && selectedTahun !== "all") {
      filterParts.push(`tahun:eq:${selectedTahun}`);
    }
    if (selectedStandar && selectedStandar !== "all") {
      filterParts.push(`standar:like:${selectedStandar}`);
    }
    if (selectedIkus && selectedIkus.length > 0) {
      const ids = selectedIkus
        .map((it) => it.id ?? it.ID)
        .filter((id) => id !== undefined && id !== null && id !== "");
      if (ids.length > 0) {
        filterParts.push(`iku:in:${ids.join(",")}`);
      }
    }

    if (filterParts.length > 0) {
      return `/indikatorrenstras?filters=${encodeURIComponent(
        filterParts.join(";")
      )}`;
    }
    return "/indikatorrenstras";
  }, [selectedTahun, selectedStandar, selectedIkus]);

  const openNew = () => {
    setModalMode("new");
    setSelectedRow(null);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setModalMode("edit");
    setSelectedRow(row);
    setModalOpen(true);
  };

  const openIku = (row) => {
    setSelectedIkuRow(row);
    setIkuModalOpen(true);
  };

  const deleteData = async () => {
    if (!selectedRow?.Uuid) return;

    try {
      await apiClient.delete(`/indikatorrenstra/${selectedRow.Uuid}`);
      addToast("success", "Data berhasil dihapus");
    } catch (err) {
      addToast(
        "error",
        `Layanan tidak dapat dihubungi (${err?.message || "Network Error"})`
      );
    } finally {
      setConfirmDelete(false);
      tableRef.current?.reload?.({ resetPage: true });
    }
  };

  // Columns definition (Mapping IKU di samping kiri kolom Nama Standar)
  const listcolumns = [
    { key: "Tahun", label: "Tahun", width: "85px" },
    {
      key: "IkuList",
      label: "Mapping IKU",
      width: "195px",
      renderKey: (row) => {
        const rawIku = row?.IkuList || row?.iku_list;
        const items =
          !rawIku || !String(rawIku).trim()
            ? []
            : String(rawIku)
                .split("||")
                .map((str) => {
                  const parts = str.split("::");
                  return {
                    id: parts[0] || "",
                    iku: parts[1] || "",
                  };
                })
                .filter((it) => it.iku);

        if (items.length === 0) {
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openIku(row);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 hover:text-purple-800 border border-dashed border-purple-300 hover:border-purple-400 transition-all cursor-pointer shadow-2xs whitespace-nowrap group"
              title="Tambah mapping IKU"
            >
              <Plus className="w-3.5 h-3.5 text-purple-600 group-hover:scale-110 transition-transform shrink-0" />
              <span>Tambah Mapping IKU</span>
            </button>
          );
        }

        return (
          <div className="flex flex-wrap items-center gap-1.5 py-0.5">
            {items.map((it, idx) => (
              <span
                key={idx}
                onClick={(e) => {
                  e.stopPropagation();
                  openIku(row);
                }}
                className="px-2 py-0.5 rounded-md bg-purple-50 hover:bg-purple-100 text-purple-700 hover:text-purple-800 text-xs font-bold font-mono border border-purple-200 transition-colors shadow-2xs cursor-pointer"
                title="Klik untuk mengubah pemetaan IKU"
              >
                {it.iku}
              </span>
            ))}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openIku(row);
              }}
              className="inline-flex items-center justify-center w-5 h-5 rounded-md text-purple-600 hover:text-purple-800 hover:bg-purple-100 border border-dashed border-purple-300 hover:border-purple-400 transition-colors cursor-pointer"
              title="Ubah / Tambah mapping IKU"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        );
      },
    },
    { key: "Standar", label: "Nama Standar", width: "230px" },
    {
      key: "Indikator",
      label: "Nama Indikator",
      searchable: true,
    },
    {
      key: "TipeTarget",
      label: "Tipe Target",
      searchable: true,
      renderKey: (row) => {
        if (!row?.TipeTarget && !row?.Operator) {
          return <span className="text-gray-400">-</span>;
        }
        return (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="capitalize font-medium text-gray-800">
              {row.TipeTarget || "-"}
            </span>
            {row.Operator && (
              <span className="px-1.5 py-0.5 bg-purple-50 text-purple-700 border border-purple-200 rounded text-xs font-mono font-semibold">
                {row.Operator}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "CreatedAt",
      label: "Created At",
      width: "210px",
      renderKey: (row) => {
        const raw = row?.CreatedAt || row?.created_at;
        if (!raw) return <span className="text-gray-400">-</span>;
        const d = new Date(raw);
        if (Number.isNaN(d.getTime())) {
          return <span className="text-xs text-gray-600">{String(raw)}</span>;
        }
        const datePart = new Intl.DateTimeFormat("id-ID", {
          weekday: "long",
          day: "2-digit",
          month: "long",
          year: "numeric",
        }).format(d);
        const pad = (n) => String(n).padStart(2, "0");
        const timePart = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        return (
          <span className="text-xs text-gray-700 whitespace-nowrap">
            {`${datePart} ${timePart}`}
          </span>
        );
      },
    },
    {
      key: "UpdatedAt",
      label: "Updated At",
      width: "210px",
      renderKey: (row) => {
        const raw = row?.UpdatedAt || row?.updated_at;
        if (!raw) return <span className="text-gray-400">-</span>;
        const d = new Date(raw);
        if (Number.isNaN(d.getTime())) {
          return <span className="text-xs text-gray-600">{String(raw)}</span>;
        }
        const datePart = new Intl.DateTimeFormat("id-ID", {
          weekday: "long",
          day: "2-digit",
          month: "long",
          year: "numeric",
        }).format(d);
        const pad = (n) => String(n).padStart(2, "0");
        const timePart = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        return (
          <span className="text-xs text-gray-700 whitespace-nowrap">
            {`${datePart} ${timePart}`}
          </span>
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
              setLevel(val);
              setOpenChangeLevel(false);
            }}
          />
        )}
      />
      <div className="p-4 sm:p-6 bg-gray-50 min-h-screen space-y-4">
        <PageHeader
          icon={Target}
          title="Indikator IKU/IKT"
          subtitle="Kelola indikator kinerja, target capaian, dan operator penilaian renstra"
        />

        {!isAdmin ? (
          <AdminOnlyBlockCard
            pageTitle="Indikator IKU/IKT"
            curRole={level}
            activeRoleUnit={{ name: user?.fakultas_unit || user?.nama_fakultas_unit }}
            onChangeLevel={() => setOpenChangeLevel(true)}
          />
        ) : (
          <>
            {/* Status Role & Filter Scoping Notification Banner */}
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
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {isAdmin ? "Admin (Semua Unit)" : "Auditee Unit Terbatas"}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-gray-700 font-medium mt-0.5">
                    Menampilkan seluruh data indikator renstra universitas. Anda dapat memfilter per tahun, nama standar, dan IKU.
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
                    options={tahunList}
                    value={selectedTahunObj}
                    onChange={(item) => {
                      setSelectedTahunObj(item);
                      setSelectedTahun(
                        item ? String(item.Tahun || item.nama || item.id) : ""
                      );
                    }}
                    className="!py-1.5 !text-xs !rounded-xl !bg-gray-50/80 hover:!bg-white focus:!bg-white !border-gray-200"
                  />
                </div>

                {/* Filter Nama Standar */}
                <div className="w-64 min-w-[200px]">
                  <SearchSelect
                    icon={Layers}
                    placeholder="Semua Standar"
                    loading={loadingStandar}
                    options={standarList}
                    value={selectedStandarObj}
                    onChange={(item) => {
                      setSelectedStandarObj(item);
                      setSelectedStandar(
                        item ? String(item.nama || item.Nama || "") : ""
                      );
                    }}
                    className="!py-1.5 !text-xs !rounded-xl !bg-gray-50/80 hover:!bg-white focus:!bg-white !border-gray-200"
                  />
                </div>

                {/* Filter IKU (Dropdown Search Multiple) */}
                <div className="w-56 min-w-[180px]">
                  <MultiSearchSelect
                    icon={BookmarkCheck}
                    placeholder="Semua IKU"
                    loading={loadingIku}
                    options={ikuList}
                    value={selectedIkus}
                    onChange={(items) => setSelectedIkus(items)}
                    className="!py-1.5 !text-xs !rounded-xl !bg-gray-50/80 hover:!bg-white focus:!bg-white !border-gray-200"
                  />
                </div>

                {/* Tombol Reset Filter */}
                {(selectedTahun || selectedStandar || selectedIkus.length > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTahun("");
                      setSelectedTahunObj(null);
                      setSelectedStandar("");
                      setSelectedStandarObj(null);
                      setSelectedIkus([]);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-semibold rounded-lg transition cursor-pointer"
                    title="Reset filter"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
              <RemoteTable
                ref={tableRef}
                endpoint={tableEndpoint}
                mode="sse"
                forceShowActions={isAdmin}
                token={getValidToken()}
                onError={(err) => {
                  console.error("TABLE ERROR:", err);
                }}
                renderAddAction={
                  isAdmin ? (
                    <Tooltip content="Tambah Indikator Renstra">
                      <button
                        type="button"
                        className="w-9 h-9 bg-purple-600 hover:bg-purple-700 text-white rounded-lg flex items-center justify-center transition shadow-xs shrink-0 cursor-pointer"
                        onClick={() => openNew()}
                        aria-label="Tambah Indikator Renstra"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </Tooltip>
                  ) : null
                }
                listcolumns={listcolumns}
                renderAction={({ row, close }) => (
                  <div className="flex flex-col gap-0.5">
                    <button
                      type="button"
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-gray-700 hover:text-purple-700 hover:bg-purple-50/80 rounded-xl transition-all cursor-pointer text-left group"
                      onClick={() => {
                        openIku(row);
                        close();
                      }}
                    >
                      <BookmarkCheck className="w-4 h-4 text-purple-600 shrink-0 group-hover:scale-110 transition-transform" />
                      <span>Mapping IKU</span>
                    </button>

                    <button
                      type="button"
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-gray-700 hover:text-amber-700 hover:bg-amber-50/80 rounded-xl transition-all cursor-pointer text-left group"
                      onClick={() => {
                        openEdit(row);
                        close();
                      }}
                    >
                      <Pencil className="w-4 h-4 text-amber-600 shrink-0 group-hover:scale-110 transition-transform" />
                      <span>Edit</span>
                    </button>

                    <div className="my-1 border-t border-gray-150" />

                    <button
                      type="button"
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50/80 rounded-xl transition-all cursor-pointer text-left group"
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
                )}
              />
            </div>

            <IndikatorRenstraFormModal
              open={modalOpen}
              mode={modalMode}
              data={selectedRow}
              onClose={() => setModalOpen(false)}
              onSuccess={() => tableRef.current?.reload?.({ resetPage: true })}
            />

            <IndikatorRenstraIkuModal
              open={ikuModalOpen}
              indikatorData={selectedIkuRow}
              onClose={() => setIkuModalOpen(false)}
              onSuccess={() => tableRef.current?.reload?.()}
            />

            <ConfirmDeleteDialog
              open={confirmDelete}
              onClose={() => setConfirmDelete(false)}
              onConfirm={async () => deleteData()}
            />
          </>
        )}
      </div>
    </>
  );
};

export default IndikatorRenstraPage;
