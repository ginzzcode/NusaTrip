import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Header from '../components/navigation/Header'
import Footer from '../components/navigation/Footer'
import AmbientBackground from '../components/ui/AmbientBackground'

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
  return (
    <div className="site-layout relative isolate flex min-h-dvh flex-col">
      <AmbientBackground />
      <ScrollToTop />
      <a
        href="#isi-utama"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-btn focus:border focus:border-action focus:bg-action focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-canvas focus:shadow-soft"
      >
        Lompat ke isi utama
      </a>
      <Header />
      <main id="isi-utama" tabIndex={-1} className="relative flex-1">
        <Suspense fallback={<div role="status" className="shell min-h-[60vh] py-16 text-ivory-muted">Memuat halaman...</div>}>
          <div key={pathname} className="route-entrance">
            <Outlet />
          </div>
        </Suspense>
      </main>
      <Footer />
    </div>
  )
}
