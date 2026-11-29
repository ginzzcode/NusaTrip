import {
  destinationById as baseDestinationById,
  destinationList as baseDestinationList,
} from '../../supabase/functions/_shared/catalog.js'

export * from '../../supabase/functions/_shared/catalog.js'

export const destinationList = [...baseDestinationList]
export const destinationById = { ...baseDestinationById }

/**
 * Modul lain menyimpan referensi ke array/objek ini, jadi pembaruan dilakukan
 * dengan mutate in-place agar katalog publik berubah tanpa reload modul.
 */
export function applyCustomDestinations(customDestinations = []) {
  const list = [...baseDestinationList]
  const indexById = new Map(list.map((item, index) => [item.id, index]))

  for (const raw of Array.isArray(customDestinations) ? customDestinations : []) {
    if (!raw?.id) continue
    const item = { ...raw }
    const index = indexById.get(item.id)
    if (typeof index === 'number') {
      list[index] = item
    } else {
      indexById.set(item.id, list.length)
      list.push(item)
    }
  }

  destinationList.splice(0, destinationList.length, ...list)
  for (const key of Object.keys(destinationById)) delete destinationById[key]
  Object.assign(destinationById, Object.fromEntries(list.map((item) => [item.id, item])))
}
