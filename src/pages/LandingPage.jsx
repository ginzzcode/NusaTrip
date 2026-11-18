import AmbientMarqueeCarousel from '../components/home/AmbientMarqueeCarousel'
import UnifiedAiChatInput from '../components/home/UnifiedAiChatInput'

export default function LandingPage() {
  return (
    <div className="landing-page relative overflow-x-clip">
      <section aria-labelledby="hero-title" className="relative pt-12 sm:pt-16 lg:pt-20">
        <div className="shell landing-entrance text-center" style={{ '--entrance-delay': '50ms' }}>
          <h1 id="hero-title" className="hero-title mx-auto max-w-4xl font-display text-[clamp(2.75rem,5.5vw,5.25rem)] leading-[1.06] tracking-[-0.035em] text-ivory">
            Ke mana perjalananmu<br className="hidden sm:block" />{' '}
            <span className="text-ocean italic">selanjutnya?</span>
          </h1>
          <p className="mx-auto mt-5 max-w-lg text-[0.95rem] leading-relaxed text-body sm:text-base">
            Ceritakan perjalanan yang kamu impikan.<br className="hidden sm:block" /> Biar kami bantu menyusunnya, satu tempat demi satu tempat.
          </p>
        </div>

        <div className="shell landing-entrance relative z-10 mt-8 sm:mt-9" style={{ '--entrance-delay': '180ms' }}>
          <UnifiedAiChatInput />
        </div>

        <div className="landing-entrance mt-10 pb-7 sm:mt-12 sm:pb-10" style={{ '--entrance-delay': '300ms' }}>
          <AmbientMarqueeCarousel />
        </div>
      </section>
    </div>
  )
}
