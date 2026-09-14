export type District = string;

export const REGIONS: Record<string, Record<string, District[]>> = {
  "DKI Jakarta": {
    "Jakarta Pusat": ["Gambir", "Menteng", "Tanah Abang", "Senen", "Kemayoran"],
    "Jakarta Selatan": ["Cilandak", "Kebayoran Baru", "Pancoran", "Tebet", "Setiabudi"],
    "Jakarta Barat": ["Grogol Petamburan", "Kebon Jeruk", "Cengkareng", "Palmerah"],
    "Jakarta Timur": ["Matraman", "Jatinegara", "Duren Sawit", "Cakung"],
    "Jakarta Utara": ["Kelapa Gading", "Tanjung Priok", "Penjaringan", "Cilincing"],
  },
  "Jawa Barat": {
    "Kota Bandung": ["Coblong", "Sukajadi", "Bandung Wetan", "Cibeunying Kidul"],
    "Kota Bekasi": ["Bekasi Selatan", "Bekasi Timur", "Medan Satria", "Pondok Gede"],
    "Kota Bogor": ["Bogor Tengah", "Bogor Barat", "Tanah Sareal", "Bogor Utara"],
    "Kota Depok": ["Beji", "Cimanggis", "Sukmajaya", "Sawangan"],
  },
  "Jawa Tengah": {
    "Kota Tegal": ["Tegal Barat", "Tegal Timur", "Tegal Selatan", "Margadana"],
    "Kabupaten Tegal": ["Slawi", "Adiwerna", "Dukuhturi", "Talang", "Kramat"],
    "Kota Semarang": ["Semarang Tengah", "Banyumanik", "Tembalang", "Pedurungan"],
    "Kota Surakarta": ["Laweyan", "Banjarsari", "Jebres", "Serengan"],
  },
  "DI Yogyakarta": {
    "Kota Yogyakarta": ["Gondokusuman", "Umbulharjo", "Mergangsan", "Jetis"],
    "Kabupaten Sleman": ["Depok", "Mlati", "Ngaglik", "Gamping"],
  },
  "Jawa Timur": {
    "Kota Surabaya": ["Gubeng", "Wonokromo", "Rungkut", "Tegalsari"],
    "Kota Malang": ["Klojen", "Blimbing", "Lowokwaru", "Sukun"],
    "Kabupaten Sidoarjo": ["Sidoarjo", "Waru", "Taman", "Candi"],
  },
  Banten: {
    "Kota Tangerang": ["Cipondoh", "Karawaci", "Ciledug", "Batuceper"],
    "Kota Tangerang Selatan": ["Serpong", "Pamulang", "Ciputat", "Pondok Aren"],
  },
  Bali: {
    "Kota Denpasar": ["Denpasar Barat", "Denpasar Timur", "Denpasar Selatan", "Denpasar Utara"],
    "Kabupaten Badung": ["Kuta", "Kuta Utara", "Mengwi", "Abiansemal"],
  },
  "Sumatera Utara": {
    "Kota Medan": ["Medan Baru", "Medan Kota", "Medan Petisah", "Medan Selayang"],
  },
  "Sulawesi Selatan": {
    "Kota Makassar": ["Panakkukang", "Rappocini", "Tamalate", "Biringkanaya"],
  },
};

export const PROVINCES = Object.keys(REGIONS);

export function citiesOf(province: string): string[] {
  return Object.keys(REGIONS[province] ?? {});
}

export function districtsOf(province: string, city: string): string[] {
  return REGIONS[province]?.[city] ?? [];
}
