import { Card, PageHeader } from "@/components/ui";

// Halaman ini STATIS. Tidak memanggil database atau AI. Semua angka adalah data contoh.
export default function PaketPintarPage() {
  return (
    <>
      <PageHeader
        title="Paket Pintar"
        description="Fitur di bawah ini belum aktif di demo. Ini contoh tampilan untuk menggambarkan hasilnya."
        action={<span className="rounded-full border border-accent/50 px-3 py-1 text-xs font-medium text-accent">Paket Pintar · contoh tampilan</span>}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <h2 className="font-semibold">Draf pesan tagihan WA</h2>
          <p className="mt-1 text-xs text-muted">Contoh (statis)</p>
          <div className="mt-4 rounded-lg bg-ink p-4 text-sm leading-relaxed text-muted">
            Selamat siang Bengkel Contoh Jaya, mohon dicek nota INV-CONTOH-000123 sebesar Rp1.250.000 yang sudah lewat jatuh tempo. Terima kasih.
          </div>
          <p className="mt-3 text-xs text-muted">Aktif setelah sistem menyimpan data toko Bapak beberapa bulan.</p>
        </Card>
        <Card>
          <h2 className="font-semibold">Peringatan selisih stok</h2>
          <p className="mt-1 text-xs text-muted">Contoh (statis)</p>
          <ul className="mt-4 space-y-2 text-sm text-muted">
            <li>Kampas rem depan (rak R-01-1): selisih −4 pada 3 opname berturut-turut.</li>
            <li>Busi iridium (rak M-01-2): selisih terus muncul setiap akhir pekan.</li>
          </ul>
          <p className="mt-3 text-xs text-muted">Aktif setelah 2–3 kali stok opname.</p>
        </Card>
        <Card>
          <h2 className="font-semibold">Saran pesan ulang</h2>
          <p className="mt-1 text-xs text-muted">Contoh (statis)</p>
          <ul className="mt-4 space-y-2 text-sm text-muted">
            <li>Oli mesin 0W-20 sintetik: perkiraan habis dalam 6 hari.</li>
            <li>Shockbreaker depan kiri: stok di bawah minimum.</li>
          </ul>
          <p className="mt-3 text-xs text-muted">Aktif setelah 3–6 bulan data penjualan.</p>
        </Card>
      </div>
    </>
  );
}
