export default function StepIndicator({ step }) {
  const labels = ['Layout', 'Judul & Tanggal', 'Masukkan Media', 'Preview'];

  return (
    <div className="mb-6">
      <div className="flex items-center gap-2">
        {[1, 2, 3, 4].map((n) => (
          <>
            <div
              key={`${n}-dot`}
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                n < step ? 'bg-emerald-500 text-white' : n === step ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-400'
              }`}
            >
              {n}
            </div>
            {n < 4 && <div key={`${n}-line`} className="w-24 h-0.5 bg-slate-200"></div>}
          </>
        ))}
      </div>
      <p className="text-sm text-slate-500 mt-2">{labels[step - 1]}</p>
    </div>
  );
}
