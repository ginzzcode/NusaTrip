import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Header from '../components/navigation/Header'
import Footer from '../components/navigation/Footer'
import { useScrollReveal } from '../hooks/useScrollReveal'

/** Kembalikan posisi gulir ke atas setiap kali berpindah halaman. */
function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      const target = document.querySelector(hash)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname, hash])
  return null
}

export default function RootLayout() {
  const { pathname } = useLocation()
  useScrollReveal(pathname)
  return (
    <div className="app-shell" data-ai-component="AppShell">
      <ScrollToTop />
      <a
        href="#isi-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-pill focus:bg-cafe-noir focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-old-lace focus:shadow-soft"
      >
        Lompat ke isi utama
      </a>
      <Header />
      <main id="isi-utama" tabIndex={-1} className="page-container">
        <Suspense
          fallback={
            <div role="status" className="flex min-h-[55vh] items-center justify-center text-coffee">
              Memuat halaman...
            </div>
          }
        >
          <div key={pathname} className="route-entrance">
            <Outlet />
          </div>
        </Suspense>
      </main>
      <Footer />
    </div>
  )
}
