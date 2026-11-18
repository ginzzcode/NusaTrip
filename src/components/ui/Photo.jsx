import { responsivePhoto } from '../../lib/responsivePhoto'

/**
 * Bingkai foto dengan rasio tetap, sudut membulat, dan latar pengganti.
 *
 * Rasio dikunci lewat `aspect-ratio` supaya tidak ada pergeseran tata letak
 * saat gambar selesai dimuat. Pembungkus memakai `.media-frame` dengan
 * `overflow: hidden`, jadi gambar selalu terpotong rapi mengikuti radius dan
 * tidak pernah bocor keluar kotak. Bila gambar gagal, tampil penanda netral.
 */
const RADIUS = {
  control: 'rounded-control',
  btn: 'rounded-btn',
  input: 'rounded-input',
  card: 'rounded-card',
  panel: 'rounded-panel',
  hero: 'rounded-hero',
  pill: 'rounded-pill',
  none: '',
}

export default function Photo({
  src,
  alt,
  ratio = 'aspect-[4/3]',
  radius = 'card',
  className = '',
  imgClassName = '',
  zoom = false,
  priority = false,
  caption,
  sizes,
}) {
  const radiusClass = RADIUS[radius] ?? RADIUS.card

  return (
    <figure className={`media-frame ${radiusClass} ${ratio} ${className}`}>
      <img
        src={src}
        {...responsivePhoto(src, sizes)}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        className={`h-full w-full object-cover object-center transition-[transform,opacity] duration-300 ease-natural ${
          zoom ? 'group-hover:scale-[1.03]' : ''
        } ${imgClassName}`}
        onError={(event) => {
          event.currentTarget.style.opacity = '0'
        }}
      />
      {caption ? (
        <figcaption className="absolute inset-x-0 bottom-0 rounded-b-[inherit] bg-gradient-to-t from-canvas/90 to-transparent px-4 pb-3 pt-10 text-[0.78rem] text-ivory/90">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  )
}
