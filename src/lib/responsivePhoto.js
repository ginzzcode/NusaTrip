const widths = [320, 480, 640, 900]

export function responsivePhoto(src, sizes = '100vw', heightRatio) {
  if (!src || !src.startsWith('https://images.unsplash.com/')) return {}

  const url = new URL(src)
  const srcSet = widths.map((width) => {
    url.searchParams.set('w', String(width))
    if (heightRatio) url.searchParams.set('h', String(Math.round(width * heightRatio)))
    return `${url.href} ${width}w`
  }).join(', ')

  return { srcSet, sizes }
}
