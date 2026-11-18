import { useEffect, useState } from 'react'
import { tripService } from '../services/tripService'

/** Muat daftar itinerary tersimpan, dengan status memuat dan galat eksplisit. */
export function useTrips() {
  const [trips, setTrips] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')

  const reload = async () => {
    try {
      const items = await tripService.list()
      setTrips(items)
      setStatus('ready')
    } catch (cause) {
      setError(cause.message ?? 'Daftar perjalanan gagal dimuat.')
      setStatus('error')
    }
  }

  useEffect(() => {
    let active = true
    tripService
      .list()
      .then((items) => {
        if (!active) return
        setTrips(items)
        setStatus('ready')
      })
      .catch((cause) => {
        if (!active) return
        setError(cause.message ?? 'Daftar perjalanan gagal dimuat.')
        setStatus('error')
      })
    return () => {
      active = false
    }
  }, [])

  const remove = async (id) => {
    await tripService.remove(id)
    await reload()
  }

  return { trips, status, error, reload, remove }
}
