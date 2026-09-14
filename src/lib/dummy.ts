import type { HistoryEntry, ReshipRequest, Status } from "./types";
import { ACTOR } from "./types";

type Seed = {
  ticket: string;
  date: string; // YYYY-MM-DD
  hour: string; // HH:MM
  customerName: string;
  phone: string;
  address: string;
  orderNo: string;
  product: string;
  qty: number;
  reason: string;
  status: Status;
  trackingNo?: string;
  issueReason?: string;
  note?: string;
};

const SEEDS: Seed[] = [
  {
    ticket: "RU-20250913-001",
    date: "2025-09-13",
    hour: "09:12",
    customerName: "Budi Santoso",
    phone: "0812 3456 7890",
    address: "Jl. Melati No. 10, RT 03/RW 05, Tegal, Jawa Tengah 52111",
    orderNo: "#INV123456",
    product: "Kaos Polos L",
    qty: 2,
    reason: "Ukuran salah",
    status: "Menunggu Diproses",
    note: "Customer minta dikirim ukuran XL.",
  },
  {
    ticket: "RU-20250913-002",
    date: "2025-09-13",
    hour: "09:20",
    customerName: "Siti Aminah",
    phone: "0813 2211 8899",
    address: "Jl. Kenanga No. 4, Cilandak, Jakarta Selatan 12430",
    orderNo: "#INV123457",
    product: "Hoodie M",
    qty: 1,
    reason: "Barang rusak",
    status: "Sedang Diproses",
  },
  {
    ticket: "RU-20250912-015",
    date: "2025-09-12",
    hour: "14:05",
    customerName: "Andi Wijaya",
    phone: "0821 7788 1122",
    address: "Perum Griya Asri Blok C2, Sidoarjo, Jawa Timur 61256",
    orderNo: "#INV123458",
    product: "Sepatu 42",
    qty: 1,
    reason: "Salah kirim produk",
    status: "Siap Kirim",
  },
  {
    ticket: "RU-20250912-014",
    date: "2025-09-12",
    hour: "11:31",
    customerName: "Dewi Lestari",
    phone: "0857 6655 4433",
    address: "Jl. Cendrawasih No. 88, Denpasar, Bali 80223",
    orderNo: "#INV123459",
    product: "Tas Selempang",
    qty: 1,
    reason: "Barang kurang/hilang",
    status: "Dikirim",
    trackingNo: "JNE0099887766",
  },
  {
    ticket: "RU-20250911-012",
    date: "2025-09-11",
    hour: "10:02",
    customerName: "Rudi Hartono",
    phone: "0878 1234 5566",
    address: "Jl. Diponegoro No. 21, Semarang, Jawa Tengah 50241",
    orderNo: "#INV123460",
    product: "Jaket XL",
    qty: 1,
    reason: "Ukuran salah",
    status: "Selesai",
    trackingNo: "SICEPAT223344",
  },
  {
    ticket: "RU-20250911-011",
    date: "2025-09-11",
    hour: "09:15",
    customerName: "Maya Puspita",
    phone: "0811 9090 7070",
    address: "Jl. Ahmad Yani No. 5, Bandung, Jawa Barat 40262",
    orderNo: "#INV123461",
    product: "Kemeja Flanel M",
    qty: 2,
    reason: "Barang rusak",
    status: "Kendala",
    issueReason: "Stok pengganti kosong, menunggu restock dari supplier.",
  },
  {
    ticket: "RU-20250910-009",
    date: "2025-09-10",
    hour: "16:40",
    customerName: "Fajar Nugroho",
    phone: "0852 3344 1100",
    address: "Jl. Gajah Mada No. 17, Malang, Jawa Timur 65119",
    orderNo: "#INV123462",
    product: "Celana Chino 32",
    qty: 1,
    reason: "Ukuran salah",
    status: "Selesai",
    trackingNo: "JNT556677889",
  },
  {
    ticket: "RU-20250910-008",
    date: "2025-09-10",
    hour: "13:12",
    customerName: "Nur Halimah",
    phone: "0895 6677 2233",
    address: "Jl. Sudirman No. 45, Pekanbaru, Riau 28116",
    orderNo: "#INV123463",
    product: "Sandal 39",
    qty: 1,
    reason: "Salah kirim produk",
    status: "Dikirim",
    trackingNo: "ANTERAJA778899",
  },
  {
    ticket: "RU-20250910-007",
    date: "2025-09-10",
    hour: "10:55",
    customerName: "Agus Prasetyo",
    phone: "0819 4455 6677",
    address: "Jl. Pahlawan No. 3, Surabaya, Jawa Timur 60174",
    orderNo: "#INV123464",
    product: "Topi Baseball",
    qty: 3,
    reason: "Barang kurang/hilang",
    status: "Sedang Diproses",
  },
  {
    ticket: "RU-20250909-006",
    date: "2025-09-09",
    hour: "15:20",
    customerName: "Lina Marlina",
    phone: "0813 7788 9900",
    address: "Jl. Merdeka No. 12, Medan, Sumatera Utara 20112",
    orderNo: "#INV123465",
    product: "Dress Casual S",
    qty: 1,
    reason: "Barang rusak",
    status: "Menunggu Diproses",
  },
  {
    ticket: "RU-20250909-005",
    date: "2025-09-09",
    hour: "11:08",
    customerName: "Hendra Saputra",
    phone: "0812 1212 3434",
    address: "Jl. Pemuda No. 90, Makassar, Sulawesi Selatan 90231",
    orderNo: "#INV123466",
    product: "Sweater L",
    qty: 1,
    reason: "Alamat tidak sesuai",
    status: "Siap Kirim",
  },
  {
    ticket: "RU-20250908-004",
    date: "2025-09-08",
    hour: "09:45",
    customerName: "Ratna Sari",
    phone: "0856 2323 4545",
    address: "Jl. Kartini No. 7, Yogyakarta, DIY 55223",
    orderNo: "#INV123467",
    product: "Kaos Oversize XL",
    qty: 2,
    reason: "Ukuran salah",
    status: "Selesai",
    trackingNo: "JNE112233445",
  },
  {
    ticket: "RU-20250908-003",
    date: "2025-09-08",
    hour: "08:30",
    customerName: "Yoga Pratama",
    phone: "0822 9988 1010",
    address: "Jl. Imam Bonjol No. 30, Palembang, Sumatera Selatan 30121",
    orderNo: "#INV123468",
    product: "Sepatu Lari 43",
    qty: 1,
    reason: "Barang rusak",
    status: "Kendala",
    issueReason: "Alamat kirim tidak lengkap, menunggu konfirmasi CS.",
  },
  {
    ticket: "RU-20250907-002",
    date: "2025-09-07",
    hour: "14:18",
    customerName: "Intan Permata",
    phone: "0838 5656 7878",
    address: "Jl. Veteran No. 66, Balikpapan, Kalimantan Timur 76114",
    orderNo: "#INV123469",
    product: "Tas Ransel",
    qty: 1,
    reason: "Salah kirim produk",
    status: "Dikirim",
    trackingNo: "SICEPAT998877",
  },
];

function iso(date: string, hour: string, plusMinutes = 0) {
  const d = new Date(`${date}T${hour}:00`);
  d.setMinutes(d.getMinutes() + plusMinutes);
  return d.toISOString();
}

const ORDER: Status[] = [
  "Menunggu Diproses",
  "Sedang Diproses",
  "Siap Kirim",
  "Dikirim",
  "Selesai",
];

export function seedRequests(): ReshipRequest[] {
  return SEEDS.map((s) => {
    const history: HistoryEntry[] = [
      {
        at: iso(s.date, s.hour),
        status: "Menunggu Diproses",
        actor: ACTOR.cs,
        role: "cs",
        note: "Request dibuat oleh CS",
      },
    ];
    const target = s.status === "Kendala" ? "Sedang Diproses" : s.status;
    const idx = ORDER.indexOf(target);
    for (let i = 1; i <= idx; i++) {
      history.push({
        at: iso(s.date, s.hour, i * 95),
        status: ORDER[i]!,
        actor: ACTOR.gudang,
        role: "gudang" as const,
        note: "Status diperbarui oleh Tim Gudang",
      });
    }
    if (s.status === "Kendala") {
      history.push({
        at: iso(s.date, s.hour, (idx + 1) * 95),
        status: "Kendala",
        actor: ACTOR.gudang,
        role: "gudang",
        note: s.issueReason,
      });
    }
    return {
      ticket: s.ticket,
      createdAt: iso(s.date, s.hour),
      customerName: s.customerName,
      phone: s.phone,
      address: s.address,
      orderNo: s.orderNo,
      product: s.product,
      qty: s.qty,
      reason: s.reason,
      note: s.note,
      status: s.status,
      trackingNo: s.trackingNo,
      issueReason: s.issueReason,
      history,
    } satisfies ReshipRequest;
  });
}
