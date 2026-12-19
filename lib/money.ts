// Semua uang disimpan sebagai integer rupiah. Fungsi ini hanya untuk tampilan.
const formatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number): string {
  return formatter.format(amount);
}

// Pembulatan harga ke kelipatan Rp500 agar harga jual terlihat rapi.
export function roundUpToStep(amount: number, step = 500): number {
  return Math.ceil(amount / step) * step;
}
