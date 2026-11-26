export const formatRupiah = (value, options = {}) => {
  const { compact = false } = options
  if (compact) {
    if (value >= 1_000_000) {
      const millions = value / 1_000_000
      return `Rp ${millions.toFixed(millions < 10 ? 1 : 0).replace('.', ',').replace(/,0$/, '')} jt`
    }
    if (value >= 1_000) return `Rp ${Math.round(value / 1_000)} rb`
  }
  return `Rp ${Math.round(value).toLocaleString('id-ID')}`
}

export const formatHours = (hours) => {
  if (hours === 0) return 'Di lokasi'
  if (hours < 1) return `${Math.round(hours * 60)} menit`
  const whole = Math.floor(hours)
  const minutes = Math.round((hours - whole) * 60)
  if (minutes === 0) return `${whole} jam`
  return `${whole} jam ${minutes} menit`
}

export const formatDays = (days) => `${days} hari ${Math.max(1, days - 1)} malam`

export const formatDate = (isoDate) =>
  new Date(`${isoDate}T00:00:00`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

export const addDays = (isoDate, days) => {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export const todayISO = () => new Date().toISOString().slice(0, 10)

export const makeId = (prefix = 'trip') =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
