import { useEffect } from 'react'
import { useMotionPreferences } from './useMotionPreferences'

/**
 * Fallback scroll-reveal berbasis IntersectionObserver untuk perangkat/browser
 * yang belum mendukung penuh CSS Scroll-Driven View Timelines
 * (`(animation-timeline: view()) and (animation-range: entry)`).
 * Pada browser modern, animasi dikendalikan sepenuhnya oleh CSS View Timeline.
 */
export function useScrollReveal(routeKey) {
  const { reduceMotion } = useMotionPreferences()

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined

    const root = document.documentElement
    const supportsNativeViewTimeline = Boolean(
      window.CSS?.supports?.('(animation-timeline: view()) and (animation-range: entry)'),
    )

    if (reduceMotion || supportsNativeViewTimeline || typeof window.IntersectionObserver === 'undefined') {
      delete root.dataset.srFallback
      document.querySelectorAll('[data-scroll-reveal][data-sr-shown]').forEach((el) => {
        delete el.dataset.srShown
      })
      return undefined
    }

    root.dataset.srFallback = 'ready'

    const revealElement = (el) => {
      if (el instanceof HTMLElement) {
        el.dataset.srShown = 'true'
      }
    }

    const observer = new window.IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight * 0.96) {
            revealElement(entry.target)
            observer.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.01, rootMargin: '0px 0px -2% 0px' },
    )

    const scanElements = () => {
      const vh = window.innerHeight || 800
      document.querySelectorAll('[data-scroll-reveal]').forEach((el) => {
        if (!(el instanceof window.Element) || !el.isConnected) return
        if (el.dataset?.srShown === 'true') return
        const rect = el.getBoundingClientRect()
        if (rect.top < vh * 0.96 && rect.bottom > 0) {
          revealElement(el)
          observer.unobserve(el)
        } else {
          observer.observe(el)
        }
      })
    }

    let rafId = window.requestAnimationFrame(scanElements)
    const scheduleScan = () => {
      window.cancelAnimationFrame(rafId)
      rafId = window.requestAnimationFrame(scanElements)
    }

    const mainEl = document.getElementById('isi-utama') || document.body
    const mutationObserver = new window.MutationObserver(scheduleScan)
    mutationObserver.observe(mainEl, { childList: true, subtree: true })
    window.addEventListener('resize', scheduleScan, { passive: true })

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', scheduleScan)
      mutationObserver.disconnect()
      observer.disconnect()
    }
  }, [reduceMotion, routeKey])
}
