import { destinationById, destinationList } from '../data/destinations.js'

/**
 * Hitung kecocokan destinasi terhadap preferensi pengguna.
 *
 * Skor disusun dari komponen yang bisa dijelaskan satu per satu, sehingga
 * antarmuka bisa menampilkan alasan mengapa sebuah destinasi muncul.
 * Fungsi ini murni, tanpa akses jaringan, agar mudah diganti dengan API AI.
 */
const BUDGET_MIN_DAYS = 2

export function scoreDestinations(prefs) {
  const {
    origin = '',
    destinationId = '',
    budget = 0,
    days = 3,
    travellers = 2,
    transport = 'pesawat',
    interests = [],
  } = prefs

  const originProvince = ORIGIN_PROVINCE[origin] ?? null
  const perDayBudget = budget > 0 ? budget / Math.max(1, days) : 0

  const scored = destinationList.map((destination) => {
    const reasons = []
    const cautions = []
    let score = 0

    if (destinationId) {
      if (destination.id === destinationId) {
        score += 60
        reasons.push('Sesuai dengan destinasi yang Anda pilih')
      } else if (destination.category === destinationById[destinationId]?.category) {
        score += 8
        reasons.push(`Sekategori dengan ${destinationById[destinationId]?.name}`)
      }
    }

    const matchedInterests = interests.filter((item) => destination.interests.includes(item))
    if (matchedInterests.length) {
      score += matchedInterests.length * 18
      reasons.push(`Cocok dengan minat ${matchedInterests.map(labelFor).join(', ')}`)
    } else if (interests.length) {
      score -= 6
    }

    if (perDayBudget > 0) {
      const roomy = destination.budgetFrom / BUDGET_MIN_DAYS
      if (roomy <= perDayBudget) {
        score += 22
        const headroom = Math.round(((perDayBudget - roomy) / roomy) * 100)
        reasons.push(
          headroom > 40
            ? 'Masih jauh di bawah anggaran harian Anda'
            : 'Masuk dalam anggaran harian Anda',
        )
      } else {
        const gap = Math.round(((roomy - perDayBudget) / perDayBudget) * 100)
        score -= Math.min(30, gap / 3)
        cautions.push(`Perkiraan biaya sekitar ${gap}% di atas anggaran harian Anda`)
      }
    }

    if (destination.daysIdeal <= days) {
      score += 14
      if (destination.daysIdeal === days) reasons.push(`Cukup untuk ${days} hari Anda`)
    } else {
      score -= (destination.daysIdeal - days) * 6
      cautions.push(`Idealnya ${destination.daysIdeal} hari, Anda punya ${days} hari`)
    }

    if (transport === 'kereta' && !['Jawa Tengah', 'Jawa Timur', 'Jawa Barat', 'DKI Jakarta'].includes(destination.province)) {
      score -= 12
      cautions.push('Butuh pesawat atau kapal, kereta tidak menjangkau wilayah ini')
    }
    if (transport === 'pribadi') {
      const originIsJava = ['DKI Jakarta', 'Jawa Barat', 'Jawa Tengah', 'Jawa Timur'].includes(originProvince)
      const destIsJava = ['DKI Jakarta', 'Jawa Barat', 'Jawa Tengah', 'Jawa Timur'].includes(destination.province)
      if (originIsJava && destIsJava) {
        score += 12
        reasons.push(`Terjangkau via jalan darat dengan kendaraan pribadi dari ${origin}`)
      } else if (!destIsJava && destination.category === 'bahari') {
        score -= 10
        cautions.push('Jarak jauh / butuh penyeberangan laut untuk kendaraan pribadi')
      }
    }
    if (transport === 'kapal' && destination.category !== 'bahari' && destination.category !== 'pantai') {
      score -= 8
      cautions.push('Akses laut lebih panjang daripada jalur darat')
    }
    if ((transport === 'sewa' || transport === 'pribadi') && destination.daysIdeal > days) {
      score -= 6
    }

    const sameProvince = originProvince && destination.province === originProvince
    if (sameProvince) {
      score += transport === 'sewa' || transport === 'pribadi' ? 12 : 6
      reasons.push(`Berada di provinsi yang sama dengan ${origin}`)
    }

    const estimatedPerPerson = estimateBudget(destination, days, transport)
    const estimatedTotal = estimatedPerPerson * Math.max(1, travellers)

    if (budget > 0 && estimatedTotal > budget) {
      score -= Math.min(25, ((estimatedTotal - budget) / budget) * 40)
      cautions.push('Total untuk seluruh peserta sedikit melewati anggaran')
    }

    return {
      destination,
      score: Math.max(1, Math.round(score)),
      reasons,
      cautions,
      estimatedPerPerson,
      estimatedTotal,
      fit:
        score >= 55 ? 'high' : score >= 32 ? 'medium' : 'low',
    }
  })

  return scored
    .filter((item) => (destinationId ? item.destination.id !== undefined : true))
    .sort((a, b) => b.score - a.score)
}

/** Estimasi biaya per orang untuk jumlah hari tertentu, dipakai juga oleh itinerari. */
export function estimateBudget(destination, days, transport = 'pesawat') {
  const baseDays = BUDGET_MIN_DAYS
  const dailyLodging = destination.budgetFrom / baseDays
  const arrivalPenalty =
    transport === 'pesawat'
      ? 0.18
      : transport === 'kapal'
        ? 0.12
        : transport === 'pribadi'
          ? 0.05
          : transport === 'kereta'
            ? 0.08
            : 0.1
  const extraDays = Math.max(0, days - baseDays)
  return Math.round(destination.budgetFrom + extraDays * dailyLodging + destination.budgetFrom * arrivalPenalty)
}

const ORIGIN_PROVINCE = {
  Jakarta: 'DKI Jakarta',
  Bandung: 'Jawa Barat',
  Surabaya: 'Jawa Timur',
  Yogyakarta: 'Jawa Tengah',
  Denpasar: 'Bali',
  Medan: 'Sumatera Utara',
  Makassar: 'Sulawesi Selatan',
  Balikpapan: 'Kalimantan Timur',
  Semarang: 'Jawa Tengah',
  Palembang: 'Sumatera Selatan',
}

function labelFor(id) {
  const labels = {
    pantai: 'pantai',
    gunung: 'gunung',
    budaya: 'budaya',
    bahari: 'bahari',
    kuliner: 'kuliner',
    alam: 'alam',
  }
  return labels[id] ?? id
}

export const rankDestinations = scoreDestinations
