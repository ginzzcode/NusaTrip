/**
 * Katalog destinasi contoh untuk prototipe NusaTrip AI.
 *
 * Catatan kejujuran data:
 * - `budgetFrom` adalah rentang biaya ilustratif per orang untuk 3 hari 2 malam,
 *   dihitung dari kategori akomodasi dan transport lokal. Bukan tarif resmi.
 * - `bestMonths` adalah musim kunjungan yang umum diketahui, bukan jaminan cuaca.
 * - Foto berasal dari Unsplash dan hanya mewakili suasana, bukan dokumentasi resmi.
 * Ganti seluruh isi berkas ini saat data asli tersedia.
 */

export const categories = [
  {
    id: 'pantai',
    label: 'Pantai dan pulau',
    short: 'Pantai',
    blurb: 'Pasir putih, air toska, dan pulau kecil yang hanya bisa dicapai dengan perahu.',
  },
  {
    id: 'gunung',
    label: 'Gunung dan kawah',
    short: 'Gunung',
    blurb: 'Pendakian sebelum fajar, lautan awan, dan kawah belerang yang berasap.',
  },
  {
    id: 'budaya',
    label: 'Budaya dan candi',
    short: 'Budaya',
    blurb: 'Candi batu, pura di tepi danau, dan kota yang masih merawat tradisinya.',
  },
  {
    id: 'bahari',
    label: 'Menyelam dan bahari',
    short: 'Bahari',
    blurb: 'Terumbu karang, manta, dan kapal yang berlayar dari satu pulau ke pulau lain.',
  },
  {
    id: 'alam',
    label: 'Alam dan satwa',
    short: 'Alam',
    blurb: 'Hutan hujan, danau vulkanik, dan jalur bertemu satwa endemik.',
  },
  {
    id: 'kuliner',
    label: 'Kota dan kuliner',
    short: 'Kuliner',
    blurb: 'Pasar pagi, warung legendaris, dan kota yang enak dijelajahi dengan berjalan kaki.',
  },
]

export const provinces = [
  'Bali',
  'Jawa Tengah',
  'Jawa Timur',
  'Nusa Tenggara Barat',
  'Nusa Tenggara Timur',
  'Papua Barat Daya',
  'Sumatera Utara',
  'Kepulauan Bangka Belitung',
  'Sulawesi Tenggara',
]

export const destinationList = [
  {
    id: 'kintamani-batur',
    name: 'Kintamani dan Gunung Batur',
    province: 'Bali',
    area: 'Bangli',
    category: 'gunung',
    tagline: 'Mendaki sebelum matahari, lalu berendam di air panas kaki gunung.',
    summary:
      'Jalur pendakian pendek dengan pemandangan kaldera dan danau. Setelah turun, homestay di Kintamani menyediakan air panas alami.',
    photo: 'https://images.unsplash.com/photo-1666138873881-f43934e1ec71?auto=format&fit=crop&w=900&q=70',
    alt: 'Gunung berapi dan lautan awan saat matahari terbit',
    budgetFrom: 1450000,
    daysIdeal: 2,
    bestMonths: ['Mei', 'Juni', 'September'],
    tags: ['pendakian', 'air panas', 'sejuk'],
    coordinates: { lat: -8.2422, lng: 115.375 },
    interests: ['gunung', 'alam'],
  },
  {
    id: 'ubud-sawah',
    name: 'Ubud dan Terasering Tegallalang',
    province: 'Bali',
    area: 'Gianyar',
    category: 'budaya',
    tagline: 'Sawah bertingkat, bengkel ukir kayu, dan pasar seni yang buka sebelum matahari.',
    summary:
      'Ubud paling enak dijalani dengan berjalan kaki. Pilih penginapan di utara pusat kota agar dekat sawah dan jalur setapak.',
    photo: 'https://images.unsplash.com/photo-1589631857180-20d1473a1604?auto=format&fit=crop&w=900&q=70',
    alt: 'Terasering sawah hijau di Ubud',
    budgetFrom: 1650000,
    daysIdeal: 3,
    bestMonths: ['April', 'Mei', 'Oktober'],
    tags: ['budaya', 'kuliner', 'jalan kaki'],
    coordinates: { lat: -8.5069, lng: 115.2625 },
    interests: ['budaya', 'kuliner'],
  },
  {
    id: 'nusa-penida',
    name: 'Nusa Penida',
    province: 'Bali',
    area: 'Klungkung',
    category: 'pantai',
    tagline: 'Tebing Kelingking, Diamond Beach, dan jalan sempit yang harus dipacu pelan.',
    summary:
      'Pulau kecil dengan tebing tinggi dan air jernih. Sebaiknya menginap dua malam karena perjalanan pagi dari Sanur memakan waktu.',
    photo: 'https://images.unsplash.com/photo-1671804609823-f9b5e12f7ba5?auto=format&fit=crop&w=900&q=70',
    alt: 'Tebing menjorok ke laut toska di Nusa Penida',
    budgetFrom: 2150000,
    daysIdeal: 3,
    bestMonths: ['April', 'Mei', 'Juni'],
    tags: ['pantai', 'snorkeling', 'sepeda'],
    coordinates: { lat: -8.7278, lng: 115.5444 },
    interests: ['pantai', 'bahari'],
  },
  {
    id: 'tanah-lot',
    name: 'Tanah Lot dan Pesisir Tabanan',
    province: 'Bali',
    area: 'Tabanan',
    category: 'budaya',
    tagline: 'Pura di atas karang, sawah Jatiluwih, dan sore yang panjang di tepi laut.',
    summary:
      'Kawasan yang mudah dijangkau dari Denpasar. Datang saat air surut agar bisa berjalan mendekati karang pura.',
    photo: 'https://images.unsplash.com/photo-1624935851312-845758a99160?auto=format&fit=crop&w=900&q=70',
    alt: 'Pura di atas karang dengan pengunjung saat surut',
    budgetFrom: 1100000,
    daysIdeal: 2,
    bestMonths: ['Mei', 'Juni', 'September'],
    tags: ['budaya', 'pura', 'matahari terbenam'],
    coordinates: { lat: -8.6212, lng: 115.0868 },
    interests: ['budaya', 'pantai'],
  },
  {
    id: 'borobudur',
    name: 'Borobudur dan Magelang',
    province: 'Jawa Tengah',
    area: 'Magelang',
    category: 'budaya',
    tagline: 'Candi terbesar yang masih berdiri, dikelilingi sawah dan kampung tembikar.',
    summary:
      'Datang sebelum pukul enam lewat jalur khusus pagi. Sisakan satu hari untuk menyusuri kampung sekitar dengan sepeda.',
    photo: 'https://images.unsplash.com/photo-1588312578101-cacee14bb0ab?auto=format&fit=crop&w=900&q=70',
    alt: 'Stupa candi Borobudur dengan siluet pegunungan',
    budgetFrom: 980000,
    daysIdeal: 2,
    bestMonths: ['Mei', 'Juni', 'Juli'],
    tags: ['candi', 'sejarah', 'sepeda'],
    coordinates: { lat: -7.6079, lng: 110.2038 },
    interests: ['budaya'],
  },
  {
    id: 'prambanan',
    name: 'Prambanan dan Yogyakarta',
    province: 'Jawa Tengah',
    area: 'Sleman',
    category: 'budaya',
    tagline: 'Candi Siwa setinggi 47 meter, lalu malam di Malioboro.',
    summary:
      'Jogja mudah dijelajahi tanpa kendaraan pribadi. Gabungkan Prambanan dengan desa kerajinan perak di Kotagede.',
    photo: 'https://images.unsplash.com/photo-1707198258023-b878b512709a?auto=format&fit=crop&w=900&q=70',
    alt: 'Deretan candi batu dengan langit senja',
    budgetFrom: 850000,
    daysIdeal: 3,
    bestMonths: ['Juni', 'Juli', 'Agustus'],
    tags: ['candi', 'kuliner', 'kereta'],
    coordinates: { lat: -7.752, lng: 110.4915 },
    interests: ['budaya', 'kuliner'],
  },
  {
    id: 'bromo',
    name: 'Bromo dan Tengger',
    province: 'Jawa Timur',
    area: 'Probolinggo',
    category: 'gunung',
    tagline: 'Penanjakan pukul empat, kawah yang berasap, lalu lautan pasir.',
    summary:
      'Suhu bisa turun mendekati nol sebelum fajar. Perjalanan dari Malang sekitar tiga jam, jadi sebaiknya menginap di Cemoro Lawang.',
    photo: 'https://images.unsplash.com/photo-1666138873881-f43934e1ec71?auto=format&fit=crop&w=900&q=70',
    alt: 'Siluet gunung di atas lautan awan saat fajar',
    budgetFrom: 1250000,
    daysIdeal: 2,
    bestMonths: ['Juni', 'Juli', 'Agustus'],
    tags: ['pendakian', 'fajar', 'jeep'],
    coordinates: { lat: -7.9425, lng: 112.953 },
    interests: ['gunung', 'alam'],
  },
  {
    id: 'ijen',
    name: 'Kawah Ijen',
    province: 'Jawa Timur',
    area: 'Banyuwangi',
    category: 'gunung',
    tagline: 'Api biru di dini hari dan danau asam berwarna toska.',
    summary:
      'Pendakian sekitar dua jam dengan jalur landai tapi panjang. Masker dan pemandu lokal disarankan karena gas belerang.',
    photo: 'https://images.unsplash.com/photo-1576078137358-d330f3642834?auto=format&fit=crop&w=900&q=70',
    alt: 'Kawah vulkanik dengan air berwarna toska di tengah kabut',
    budgetFrom: 1350000,
    daysIdeal: 2,
    bestMonths: ['Mei', 'Juni', 'September'],
    tags: ['pendakian', 'geologi', 'malam'],
    coordinates: { lat: -8.0583, lng: 114.2425 },
    interests: ['gunung', 'alam'],
  },
  {
    id: 'labuan-bajo',
    name: 'Labuan Bajo dan Pulau Komodo',
    province: 'Nusa Tenggara Timur',
    area: 'Manggarai Barat',
    category: 'bahari',
    tagline: 'Kapal pinisi, Padar, dan manta di perairan selatan.',
    summary:
      'Tiga hari dua malam di kapal sudah cukup untuk Padar, Pink Beach, dan Manta Point. Pilih kapal dengan kabin dan toilet dalam.',
    photo: 'https://images.unsplash.com/photo-1612421702125-efdb61f50f4b?auto=format&fit=crop&w=900&q=70',
    alt: 'Perahu di perairan biru dengan pulau berbukit',
    budgetFrom: 4850000,
    daysIdeal: 4,
    bestMonths: ['April', 'Mei', 'September'],
    tags: ['kapal', 'menyelam', 'komodo'],
    coordinates: { lat: -8.4964, lng: 119.8877 },
    interests: ['bahari', 'pantai'],
  },
  {
    id: 'padar',
    name: 'Bukit Padar',
    province: 'Nusa Tenggara Timur',
    area: 'Manggarai Barat',
    category: 'bahari',
    tagline: 'Tiga teluk berwarna berbeda hanya bisa dilihat dari puncak.',
    summary:
      'Pendakian singkat tapi berdebu, tanpa pohon di sebagian jalur. Bawa air dua liter bila mendaki siang hari.',
    photo: 'https://images.unsplash.com/photo-1644027619121-427f32320228?auto=format&fit=crop&w=900&q=70',
    alt: 'Bukit kecokelatan dengan teluk biru berbentuk tapal kuda',
    budgetFrom: 3900000,
    daysIdeal: 3,
    bestMonths: ['April', 'Mei', 'September'],
    tags: ['pendakian', 'pemandangan', 'kapal'],
    coordinates: { lat: -8.65, lng: 119.5833 },
    interests: ['bahari', 'gunung'],
  },
  {
    id: 'wayag',
    name: 'Wayag dan Raja Ampat',
    province: 'Papua Barat Daya',
    area: 'Raja Ampat',
    category: 'bahari',
    tagline: 'Gugusan karst yang terlihat seperti pulau buatan, padahal bukan.',
    summary:
      'Perjalanan ke Wayag membutuhkan kapal cepat dan waktu tempuh panjang. Biasanya disatukan dengan Piaynemo dalam satu paket.',
    photo: 'https://images.unsplash.com/photo-1724258391590-6cfdc2d783b4?auto=format&fit=crop&w=900&q=70',
    alt: 'Gugusan pulau karst hijau di laut biru jernih',
    budgetFrom: 11500000,
    daysIdeal: 6,
    bestMonths: ['Oktober', 'November', 'Desember'],
    tags: ['karst', 'menyelam', 'kapal'],
    coordinates: { lat: -0.2, lng: 130.15 },
    interests: ['bahari', 'pantai'],
  },
  {
    id: 'danau-toba',
    name: 'Danau Toba dan Samosir',
    province: 'Sumatera Utara',
    area: 'Samosir',
    category: 'alam',
    tagline: 'Danau vulkanik terluas, dengan pulau di tengahnya.',
    summary:
      'Samosir bisa dikelilingi sepeda motor dalam satu hari. Datang di luar akhir pekan agar jalan lebih tenang.',
    photo: 'https://images.unsplash.com/photo-1625024017825-1a1dfc2f4ad7?auto=format&fit=crop&w=900&q=70',
    alt: 'Hamparan danau luas dengan perbukitan di tepi',
    budgetFrom: 1450000,
    daysIdeal: 3,
    bestMonths: ['Mei', 'Juni', 'Juli'],
    tags: ['danau', 'budaya', 'sepeda motor'],
    coordinates: { lat: 2.68, lng: 98.85 },
    interests: ['alam', 'budaya'],
  },
  {
    id: 'belitung',
    name: 'Belitung dan Tanjung Tinggi',
    province: 'Kepulauan Bangka Belitung',
    area: 'Belitung',
    category: 'pantai',
    tagline: 'Batu granit raksasa, air tenang, dan pulau yang bisa dicapai setengah jam.',
    summary:
      'Opsi liburan pantai tanpa ombak besar. Cocok untuk keluarga dengan anak kecil.',
    photo: 'https://images.unsplash.com/photo-1672717567780-6d5c2eb6e01c?auto=format&fit=crop&w=900&q=70',
    alt: 'Pantai dengan batu granit besar dan air jernih',
    budgetFrom: 1750000,
    daysIdeal: 3,
    bestMonths: ['April', 'Mei', 'Juni'],
    tags: ['pantai', 'keluarga', 'perahu'],
    coordinates: { lat: -2.9, lng: 107.9 },
    interests: ['pantai', 'kuliner'],
  },
  {
    id: 'rinjani',
    name: 'Sembalun dan Gunung Rinjani',
    province: 'Nusa Tenggara Barat',
    area: 'Lombok Timur',
    category: 'gunung',
    tagline: 'Tiga hari mendaki, satu danau kawah, dan punggungan yang terbuka.',
    summary:
      'Butuh kebugaran lebih dari jalur Batur. Pilih paket dua hari tiga malam bila hanya ingin sampai bibir kawah.',
    photo: 'https://images.unsplash.com/photo-1654046920188-6e7ee051d7a4?auto=format&fit=crop&w=900&q=70',
    alt: 'Punggungan gunung dengan lembah di bawahnya',
    budgetFrom: 3450000,
    daysIdeal: 4,
    bestMonths: ['Mei', 'Juni', 'September'],
    tags: ['pendakian', 'kemah', 'danau kawah'],
    coordinates: { lat: -8.4122, lng: 116.4575 },
    interests: ['gunung', 'alam'],
  },
  {
    id: 'gili-trawangan',
    name: 'Gili Trawangan',
    province: 'Nusa Tenggara Barat',
    area: 'Lombok Utara',
    category: 'pantai',
    tagline: 'Pulau tanpa kendaraan bermotor, sepeda jadi kendaraan utama.',
    summary:
      'Sisi timur lebih tenang untuk menginap, sisi barat untuk matahari terbenam. Tidak ada mobil atau motor.',
    photo: 'https://images.unsplash.com/photo-1581773683033-bf4c79d885cf?auto=format&fit=crop&w=900&q=70',
    alt: 'Pesisir pulau dengan air toska dan perahu kecil',
    budgetFrom: 1850000,
    daysIdeal: 3,
    bestMonths: ['April', 'Mei', 'Juni'],
    tags: ['pantai', 'sepeda', 'snorkeling'],
    coordinates: { lat: -8.35, lng: 116.04 },
    interests: ['pantai', 'bahari'],
  },
  {
    id: 'sumba',
    name: 'Sumba Barat Daya',
    province: 'Nusa Tenggara Timur',
    area: 'Sumba Barat Daya',
    category: 'pantai',
    tagline: 'Padang savana, pantai kosong, dan kampung adat di perbukitan.',
    summary:
      'Jarak antartitik cukup jauh, sekitar dua sampai tiga jam dengan mobil. Alokasikan waktu lebih untuk perjalanan.',
    photo: 'https://images.unsplash.com/photo-1590324571844-dd64c19c2ded?auto=format&fit=crop&w=900&q=70',
    alt: 'Pantai berpasir panjang dengan perbukitan savana',
    budgetFrom: 4250000,
    daysIdeal: 5,
    bestMonths: ['April', 'Mei', 'Oktober'],
    tags: ['savana', 'budaya', 'pantai'],
    coordinates: { lat: -9.5, lng: 119.1 },
    interests: ['pantai', 'budaya'],
  },
  {
    id: 'wakatobi',
    name: 'Taman Nasional Wakatobi',
    province: 'Sulawesi Tenggara',
    area: 'Wakatobi',
    category: 'bahari',
    tagline: 'Terumbu karang dengan visibilitas panjang dan sedikit pengunjung.',
    summary:
      'Akses melalui Kendari lalu perahu cepat. Banyak resor menargetkan penyelam, jadi bawa pilihan kegiatan lain bila tidak menyelam.',
    photo: 'https://images.unsplash.com/photo-1745917784557-a93bf209232c?auto=format&fit=crop&w=900&q=70',
    alt: 'Pulau kecil dikelilingi laut biru dan terumbu',
    budgetFrom: 5600000,
    daysIdeal: 5,
    bestMonths: ['April', 'Mei', 'Oktober'],
    tags: ['menyelam', 'terumbu', 'pulau'],
    coordinates: { lat: -5.3, lng: 123.5 },
    interests: ['bahari', 'pantai'],
  },
]

export const destinationById = Object.fromEntries(destinationList.map((item) => [item.id, item]))

// Penjaga integritas data: hentikan lebih awal bila kategori atau provinsi
// yang dirujuk destinasi tidak ada di daftar, atau ada id ganda.
{
  const ids = destinationList.map((item) => item.id)
  const duplicate = ids.filter((id, index) => ids.indexOf(id) !== index)
  const badCategory = destinationList.filter(
    (item) => !categories.some((category) => category.id === item.category),
  )
  const badProvince = destinationList.filter((item) => !provinces.includes(item.province))
  if (duplicate.length || badCategory.length || badProvince.length) {
    throw new Error(
      `Data destinasi tidak konsisten. id ganda: ${duplicate.join(', ') || '-'}; ` +
        `kategori tidak dikenal: ${badCategory.map((item) => item.id).join(', ') || '-'}; ` +
        `provinsi tidak terdaftar: ${badProvince.map((item) => item.province).join(', ') || '-'}`,
    )
  }
}

export const featuredIds = ['wayag', 'borobudur', 'bromo', 'labuan-bajo', 'ubud-sawah']

export const travellerOrigins = [
  'Jakarta',
  'Bandung',
  'Surabaya',
  'Yogyakarta',
  'Denpasar',
  'Medan',
  'Makassar',
  'Balikpapan',
  'Semarang',
  'Palembang',
]

export const transportModes = [
  { id: 'pesawat', label: 'Pesawat', note: 'Cepat untuk jarak jauh' },
  { id: 'kereta', label: 'Kereta dan darat', note: 'Cocok untuk pulau Jawa' },
  { id: 'kapal', label: 'Kapal dan feri', note: 'Untuk pulau dan kepulauan' },
  { id: 'sewa', label: 'Sewa kendaraan', note: 'Fleksibel di dalam kota' },
  { id: 'pribadi', label: 'Kendaraan pribadi', note: 'Biaya bensin & tol perjalanan' },
]

export const interestOptions = [
  { id: 'pantai', label: 'Pantai' },
  { id: 'gunung', label: 'Gunung' },
  { id: 'budaya', label: 'Budaya dan sejarah' },
  { id: 'bahari', label: 'Menyelam dan bahari' },
  { id: 'kuliner', label: 'Kuliner' },
  { id: 'alam', label: 'Alam dan satwa' },
]
