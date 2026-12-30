import { useState } from 'react';

const HARI = [
  "MINGGU", "SENIN", "SELASA", "RABU", "KAMIS", "JUMAT", "SABTU",
];
const BULAN = [
  "JANUARI", "FEBRUARI", "MARET", "APRIL", "MEI", "JUNI",
  "JULI", "AGUSTUS", "SEPTEMBER", "OKTOBER", "NOVEMBER", "DESEMBER",
];

export function formatTanggal(value) {
  if (!value) return "";
  const [y, m, d] = value.split("-").map(Number);
  const tanggal = new Date(y, m - 1, d);
  return `${HARI[tanggal.getDay()]}, ${String(d).padStart(2, "0")} ${BULAN[m - 1]} ${y}`;
}

export default function TitleInput({
  title,
  onTitleChange,
  date,
  onDateChange,
}) {
  return (
    <div className="space-y-3">
      <div>
        <label className="text-sm font-semibold text-slate-700 block mb-1">
          Judul Kolase
        </label>
        <textarea
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder="Ketik judul di sini..."
          rows={2}
          className="w-full px-4 py-3.5 text-lg border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition resize-none"
        />
      </div>

      <div>
        <label className="text-sm font-semibold text-slate-700 block mb-1">
          Tanggal
        </label>
        <input
          type="date"
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
          className="w-full px-4 py-3.5 text-lg border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition"
        />
      </div>

      {date && (
        <p className="text-xs text-slate-500 text-center italic">
          {formatTanggal(date)}
        </p>
      )}
      <p className="text-xs text-slate-500 text-center">
        Judul dan tanggal akan ditampilkan di tengah kotak putih, rata tengah,
        tebal, hitam. Judul 1 baris dan mengecil jika terlalu panjang.
      </p>
    </div>
  );
}
