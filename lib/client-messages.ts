// Pemetaan kode error dari API ke pesan manusiawi untuk pengguna.
const MESSAGES: Record<string, string> = {
  VALIDATION_FAILED: "Ada isian yang belum benar. Periksa kembali.",
  UNAUTHENTICATED: "Sesi habis. Silakan login lagi.",
  FORBIDDEN_ORIGIN: "Permintaan ditolak. Muat ulang halaman.",
  UNSUPPORTED_MEDIA_TYPE: "Permintaan tidak dikenali. Muat ulang halaman.",
  NOT_FOUND: "Data tidak ditemukan. Mungkin sudah dihapus.",
  INSUFFICIENT_STOCK: "Stok tidak cukup untuk sebagian barang. Kurangi jumlah.",
  OVERPAYMENT: "Jumlah bayar melebihi sisa tagihan.",
  INVALID_STATE: "Aksi ini tidak bisa dilakukan untuk data ini.",
  ADJUSTMENT_REASON_REQUIRED: "Ada selisih stok tanpa alasan. Isi alasannya dulu.",
  LOGIN_FAILED: "Email atau kata sandi salah.",
  ACCOUNT_LOCKED: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.",
  AI_NOT_CONFIGURED: "Pencarian AI belum aktif. Pakai pencarian biasa.",
  AI_UNAVAILABLE: "Pencarian AI sedang tidak tersedia. Pakai pencarian biasa.",
  AI_PARSE_FAILED: "Kalimat belum bisa dipahami. Coba tulis merk, model, atau nama part.",
  INTERNAL_ERROR: "Terjadi kesalahan di server. Coba lagi.",
};

export function messageForCode(code: string | undefined): string {
  return (code && MESSAGES[code]) || MESSAGES.INTERNAL_ERROR;
}
