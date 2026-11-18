import { destinationList } from '../data/destinations'

/** Cari destinasi dari kata kunci pada nama, daerah, provinsi, tagline, dan tag. */
export function searchDestinations(list, query) {
  const term = query.trim().toLowerCase()
  if (!term) return list
  return list.filter((destination) =>
    [
      destination.name,
      destination.province,
      destination.area,
      destination.tagline,
      destination.summary,
      ...destination.tags,
    ]
      .join(' ')
      .toLowerCase()
      .includes(term),
  )
}

/** Daftar area per provinsi, untuk mengisi filter tingkat kedua. */
export function areasFor(province) {
  if (!province) return []
  const areas = new Set(
    destinationList.filter((item) => item.province === province).map((item) => item.area),
  )
  return [...areas].sort((a, b) => a.localeCompare(b))
}

export const sortOptions = [
  { id: 'popular', label: 'Paling direkomendasikan' },
  { id: 'budget', label: 'Biaya terendah' },
  { id: 'duration', label: 'Durasi tersingkat' },
  { id: 'name', label: 'Nama A sampai Z' },
]

export function sortDestinations(list, sortBy) {
  const items = [...list]
  switch (sortBy) {
    case 'budget':
      return items.sort((a, b) => a.budgetFrom - b.budgetFrom)
    case 'duration':
      return items.sort((a, b) => a.daysIdeal - b.daysIdeal)
    case 'name':
      return items.sort((a, b) => a.name.localeCompare(b.name))
    default:
      return items
  }
}
