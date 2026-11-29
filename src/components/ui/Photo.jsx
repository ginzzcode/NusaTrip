import { useState } from 'react'
import { responsivePhoto } from '../../lib/responsivePhoto'

const RADIUS = {
  control: 'rounded-control',
  btn: 'rounded-btn',
  input: 'rounded-input',
  card: 'rounded-[15px]',
  panel: 'rounded-[22px]',
  hero: 'rounded-[28px]',
  pill: 'rounded-pill',
  none: '',
}

export function PhotoPlaceholder({ label = 'Gambar belum tersedia', className = '' }) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`flex h-full w-full items-center justify-center bg-coffee/10 px-4 text-center text-[12px] font-semibold text-coffee ${className}`}
    >
      {label}
    </div>
  )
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
  const [failedSrc, setFailedSrc] = useState(null)
  const unavailable = failedSrc === src || !src || !String(src).trim()

  return (
    <figure className={`media-frame ${radiusClass} ${ratio} ${className}`}>
      {unavailable ? (
        <PhotoPlaceholder label={alt ? `${alt}: gambar belum tersedia` : 'Gambar belum tersedia'} />
      ) : (
        <img
          src={src}
          {...responsivePhoto(src, sizes)}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          className={`h-full w-full object-cover object-center transition-[transform,opacity] duration-300 ease-natural ${
            zoom ? 'group-hover:scale-[1.04]' : ''
          } ${imgClassName}`}
          onError={() => setFailedSrc(src)}
        />
      )}
      {caption ? (
        <figcaption className="absolute inset-x-0 bottom-0 rounded-b-[inherit] bg-gradient-to-t from-cafe-noir/85 to-transparent px-4 pb-3 pt-10 text-[0.78rem] text-old-lace">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  )
}
