export function normalizeIsoDate(val) {
  if (!val) return "";
  return String(val).split("T")[0].trim();
}

export function getJadwalItemFields(item) {
  const uuid = String(item?.uuid ?? item?.UUID ?? "").trim();
  const tahun = String(item?.tahun ?? item?.Tahun ?? "").trim();
  const tanggalMulai = normalizeIsoDate(item?.tanggal_mulai ?? item?.TanggalMulai);
  const tanggalAkhir = normalizeIsoDate(item?.tanggal_akhir ?? item?.TanggalAkhir);
  const rawUnitId = item?.id_fakultas_unit ?? item?.IdFakultasUnit ?? null;
  const unitId =
    rawUnitId && Number(rawUnitId) > 0 ? String(Number(rawUnitId)) : "";
  const unitName = unitId
    ? String(
        item?.nama_fakultas_unit ?? item?.NamaFakultasUnit ?? `Unit #${unitId}`,
      ).trim()
    : "Semua Unit (Global)";
  const unitType = String(
    item?.type_fakultas_unit ?? item?.TypeFakultasUnit ?? "",
  ).trim();
  return { uuid, tahun, tanggalMulai, tanggalAkhir, unitId, unitName, unitType };
}

export function summarizeBatchSelection(items) {
  const normalized = (Array.isArray(items) ? items : []).map(getJadwalItemFields);
  const uniqueTahuns = [...new Set(normalized.map((i) => i.tahun).filter(Boolean))];
  const uniqueMulai = [
    ...new Set(normalized.map((i) => i.tanggalMulai).filter(Boolean)),
  ];
  const uniqueAkhir = [
    ...new Set(normalized.map((i) => i.tanggalAkhir).filter(Boolean)),
  ];

  return {
    items: normalized,
    uniqueTahuns,
    uniqueMulai,
    uniqueAkhir,
    sharedTahun: uniqueTahuns.length === 1 ? uniqueTahuns[0] : "",
    sharedMulai: uniqueMulai.length === 1 ? uniqueMulai[0] : "",
    sharedAkhir: uniqueAkhir.length === 1 ? uniqueAkhir[0] : "",
    hasMixedTahun: uniqueTahuns.length > 1,
    hasMixedMulai: uniqueMulai.length > 1,
    hasMixedAkhir: uniqueAkhir.length > 1,
    hasMixedDates: uniqueMulai.length > 1 || uniqueAkhir.length > 1,
    hasMixedAny:
      uniqueTahuns.length > 1 ||
      uniqueMulai.length > 1 ||
      uniqueAkhir.length > 1,
  };
}

export function buildUniformBatchUpdates(
  items,
  { tahun = "", tanggalMulai = "", tanggalAkhir = "" } = {},
) {
  const summary = summarizeBatchSelection(items);
  const normalized = summary.items;
  const nextTahun = String(tahun || "").trim();
  const nextMulai = normalizeIsoDate(tanggalMulai);
  const nextAkhir = normalizeIsoDate(tanggalAkhir);

  if (normalized.length === 0) {
    return { error: "Pilih minimal satu jadwal untuk diubah.", payloads: [] };
  }
  if (summary.hasMixedDates && (!nextMulai || !nextAkhir)) {
    return {
      error:
        "Lengkapi Tanggal Mulai dan Tanggal Akhir terlebih dahulu untuk menyamakan jadwal yang memiliki tanggal beragam.",
      payloads: [],
    };
  }
  if (!nextTahun && !nextMulai && !nextAkhir) {
    return {
      error:
        "Isi minimal satu field (Tahun, Tanggal Mulai, atau Tanggal Akhir) yang ingin diperbarui.",
      payloads: [],
    };
  }

  const invalidUnits = [];
  const payloads = [];

  for (const item of normalized) {
    const effTahun = nextTahun || item.tahun;
    const effMulai = nextMulai || item.tanggalMulai;
    const effAkhir = nextAkhir || item.tanggalAkhir;

    if (!effTahun || !effMulai || !effAkhir) {
      invalidUnits.push(`${item.unitName} (data tanggal/tahun kosong)`);
      continue;
    }
    if (effAkhir < effMulai) {
      invalidUnits.push(`${item.unitName} (${effMulai} > ${effAkhir})`);
      continue;
    }

    payloads.push({
      uuid: item.uuid,
      tahun: effTahun,
      tanggal_mulai: effMulai,
      tanggal_akhir: effAkhir,
      // Always preserve each item's unit ID because Go PUT handler unconditionally applies id_fakultas_unit.
      id_fakultas_unit: item.unitId,
      unitName: item.unitName,
    });
  }

  if (invalidUnits.length > 0) {
    const preview = invalidUnits.slice(0, 3).join(", ");
    const extra =
      invalidUnits.length > 3 ? ` (+${invalidUnits.length - 3} lainnya)` : "";
    return {
      error: `Tanggal akhir tidak boleh lebih awal dari tanggal mulai pada: ${preview}${extra}.`,
      payloads: [],
    };
  }

  return { error: "", payloads };
}

export function buildPerItemBatchUpdates(originalItems, draftRows) {
  const origMap = new Map(
    (Array.isArray(originalItems) ? originalItems : []).map((raw) => {
      const f = getJadwalItemFields(raw);
      return [f.uuid, f];
    }),
  );

  if (!Array.isArray(draftRows) || draftRows.length === 0) {
    return {
      error: "Tidak ada jadwal yang dipilih untuk diperbarui.",
      payloads: [],
    };
  }

  const payloads = [];
  for (const row of draftRows) {
    const uuid = String(row.uuid || "").trim();
    const orig = origMap.get(uuid);
    if (!orig) continue;

    const effTahun = String(row.tahun || "").trim();
    const effMulai = normalizeIsoDate(row.tanggalMulai);
    const effAkhir = normalizeIsoDate(row.tanggalAkhir);

    if (!effTahun) {
      return {
        error: `Tahun wajib diisi untuk ${orig.unitName}.`,
        payloads: [],
        invalidUuid: uuid,
      };
    }
    if (!effMulai || !effAkhir) {
      return {
        error: `Tanggal mulai dan akhir wajib diisi untuk ${orig.unitName}.`,
        payloads: [],
        invalidUuid: uuid,
      };
    }
    if (effAkhir < effMulai) {
      return {
        error: `Tanggal akhir tidak boleh lebih awal dari tanggal mulai untuk ${orig.unitName}.`,
        payloads: [],
        invalidUuid: uuid,
      };
    }

    const changed =
      effTahun !== orig.tahun ||
      effMulai !== orig.tanggalMulai ||
      effAkhir !== orig.tanggalAkhir;

    if (changed) {
      payloads.push({
        uuid,
        tahun: effTahun,
        tanggal_mulai: effMulai,
        tanggal_akhir: effAkhir,
        id_fakultas_unit: orig.unitId,
        unitName: orig.unitName,
      });
    }
  }

  if (payloads.length === 0) {
    return {
      error: "Belum ada perubahan nilai pada jadwal yang dipilih.",
      payloads: [],
      noChanges: true,
    };
  }

  return { error: "", payloads };
}
