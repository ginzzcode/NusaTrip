import { categories, interestOptions } from '../data/destinations'

const categoryMap = Object.fromEntries(categories.map((item) => [item.id, item.label]))
const interestMap = Object.fromEntries(interestOptions.map((item) => [item.id, item.label]))

export const categoryLabel = (id) => categoryMap[id] ?? id
export const interestLabel = (id) => interestMap[id] ?? id
