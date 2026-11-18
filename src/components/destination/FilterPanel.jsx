import { useMemo, useState } from 'react'
import { SlidersHorizontal, X } from 'lucide-react'
import { categories, provinces } from '../../data/destinations'
import { sortOptions } from '../../services/exploreMock'

const defaultFilters = {
  query: '',
  category: 'semua',
  province: 'semua',
  maxBudget: '',
  sortBy: 'popular',
}

export { defaultFilters }

/**
 * Share filter controls between the desktop sidebar and mobile panel.
 */
export default function FilterPanel({ filters, onChange, resultCount, areas = [] }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const activeCount = useMemo(() => {
    let count = 0
    if (filters.category !== 'semua') count += 1
    if (filters.province !== 'semua') count += 1
    if (filters.maxBudget) count += 1
    return count
  }, [filters])

  const body = (
    <div className="space-y-6">
      <div>
        <label htmlFor="filter-query" className="text-[0.78rem] font-bold uppercase tracking-[0.08em] text-body">
          Kata kunci
        </label>
        <input
          id="filter-query"
          type="search"
          value={filters.query}
          onChange={(event) => onChange({ query: event.target.value })}
          placeholder="Cari nama tempat atau daerah"
          className="field mt-2"
        />
      </div>

      <fieldset>
        <legend className="text-[0.78rem] font-bold uppercase tracking-[0.08em] text-body">
          Kategori
        </legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {[{ id: 'semua', short: 'Semua' }, ...categories].map((item) => {
            const active = filters.category === item.id
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ category: item.id })}
                className={`pressable min-h-[44px] rounded-btn border px-3.5 text-[0.82rem] font-semibold ${
                  active
                    ? 'border-ocean bg-ice text-ocean'
                    : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                }`}
              >
                {item.short ?? item.label}
              </button>
            )
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="filter-province" className="text-[0.78rem] font-bold uppercase tracking-[0.08em] text-body">
          Provinsi
        </label>
        <select
          id="filter-province"
          value={filters.province}
          onChange={(event) => onChange({ province: event.target.value })}
          className="field mt-2"
        >
          <option value="semua">Seluruh provinsi</option>
          {provinces.map((province) => (
            <option key={province} value={province}>
              {province}
            </option>
          ))}
        </select>
        {areas.length ? (
          <p className="mt-2 text-[0.78rem] leading-relaxed text-muted">
            Daerah tersedia: {areas.join(', ')}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="filter-budget" className="text-[0.78rem] font-bold uppercase tracking-[0.08em] text-body">
          Anggaran per orang
        </label>
        <select
          id="filter-budget"
          value={filters.maxBudget}
          onChange={(event) => onChange({ maxBudget: event.target.value })}
          className="field mt-2"
        >
          <option value="">Tanpa batas</option>
          <option value="1500000">Sampai Rp 1,5 juta</option>
          <option value="2500000">Sampai Rp 2,5 juta</option>
          <option value="4500000">Sampai Rp 4,5 juta</option>
          <option value="10000000">Sampai Rp 10 juta</option>
        </select>
        <p className="mt-2 text-[0.78rem] leading-relaxed text-muted">
          Angka ini estimasi contoh, bukan tarif resmi.
        </p>
      </div>

      <div>
        <label htmlFor="filter-sort" className="text-[0.78rem] font-bold uppercase tracking-[0.08em] text-body">
          Urutkan
        </label>
        <select
          id="filter-sort"
          value={filters.sortBy}
          onChange={(event) => onChange({ sortBy: event.target.value })}
          className="field mt-2"
        >
          {sortOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  )

  return (
    <>
      <div className="flex items-center justify-between gap-3 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((value) => !value)}
          aria-expanded={mobileOpen}
          aria-controls="panel-filter"
          className="pressable inline-flex min-h-[44px] items-center gap-2 rounded-btn border border-line bg-paper px-4 text-[0.85rem] font-semibold text-ocean hover:border-ocean"
        >
          <SlidersHorizontal aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
          Filter
          {activeCount > 0 ? (
            <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-pill bg-action px-1.5 text-[0.7rem] font-bold text-canvas">
              {activeCount}
            </span>
          ) : null}
        </button>
        <p className="text-[0.82rem] text-muted">{resultCount} destinasi</p>
      </div>

      {mobileOpen ? (
        <div
          id="panel-filter"
          className="mt-5 animate-menu-in rounded-panel border border-line bg-paper p-5 shadow-panel lg:hidden"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-sans text-base font-bold text-navy">Filter destinasi</h2>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="pressable min-h-11 min-w-11 rounded-btn p-2 text-muted hover:text-ocean hover:bg-ice"
              aria-label="Tutup filter"
            >
              <X aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
          {body}
        </div>
      ) : null}

      <div className="hidden lg:block">
        <div className="sticky top-24 rounded-panel border border-line bg-paper p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-sans text-[0.95rem] font-bold text-navy">Filter</h2>
            <button
              type="button"
              onClick={() => onChange({ ...defaultFilters })}
              className="link-subtle min-h-11 text-[0.78rem] font-semibold text-ocean underline decoration-ocean/40 underline-offset-4 hover:decoration-ocean"
            >
              Setel ulang
            </button>
          </div>
          <div className="mt-5">{body}</div>
          <p className="mt-6 border-t border-line pt-4 text-[0.82rem] text-muted">
            {resultCount} destinasi cocok dengan filter Anda.
          </p>
        </div>
      </div>
    </>
  )
}
