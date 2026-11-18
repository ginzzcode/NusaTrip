import Button from '../components/ui/Button'

export default function NotFoundPage() {
  return (
    <div className="amber-glow-container min-h-[calc(100dvh-65px)] flex items-center justify-center py-20">
      <div className="amber-radial-1 opacity-50" aria-hidden="true" />
      <div className="shell relative z-10 max-w-xl text-center">
        <p className="eyebrow mx-auto">Halaman tidak ditemukan</p>
        <h1 className="mt-4 font-display text-[2rem] leading-tight tracking-[-0.025em] text-navy sm:text-[2.6rem]">
          Tautan ini tidak menuju halaman mana pun
        </h1>
        <p className="mt-4 text-[0.96rem] leading-relaxed text-body">
          Mungkin alamatnya salah tulis, atau halaman sudah dipindahkan. Gunakan tombol di bawah
          untuk kembali ke alur utama.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button to="/" variant="accent">
            Kembali ke beranda
          </Button>
          <Button to="/jelajah" variant="outline">
            Jelajahi destinasi
          </Button>
        </div>
      </div>
    </div>
  )
}
