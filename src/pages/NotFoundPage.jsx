import { Link } from 'react-router-dom'
import DepthCard from '../components/ui/DepthCard'

export default function NotFoundPage() {
  return (
    <section
      className="page-view active"
      data-route="*"
      data-access="fallback"
      data-page-name="NotFoundPage"
    >
      <DepthCard className="mx-auto my-7 max-w-[560px] px-6 py-16 text-center">
        <div className="text-[88px] font-extrabold leading-none text-ebony" aria-hidden="true">
          404
        </div>
        <h1 className="mt-3 mb-2 text-[28px] font-semibold text-cafe-noir">
          Rute Tidak Ditemukan di Peta
        </h1>
        <p className="muted mb-6">
          Halaman yang kamu cari mungkin sudah dipindahkan atau belum tersedia. Yuk kembali ke jalur perjalananmu!
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn btn-dark">
            ← Kembali ke Beranda
          </Link>
          <Link to="/jelajah" className="btn btn-ebony">
            Jelajah Destinasi
          </Link>
        </div>
      </DepthCard>
    </section>
  )
}
