export function currentActivities(itinerary) {
  const activities = []
  for (const stop of itinerary.stops) {
    for (const [index, item] of stop.activities.entries()) {
      const day = stop.startDay + (item.day || 1) - 1
      activities.push({ id: `${stop.id}:activity:${index}`, day,
        order: activities.filter((a) => a.day === day).length + 1,
        destinationId: stop.destinationId, description: `${item.title}. ${item.detail || ''}`,
        suggestedVisitMinutes: item.suggestedVisitMinutes || 60 })
    }
  }
  return { totalDays: itinerary.totalDays, activities }
}

export function reviewAIProposal(itinerary, proposal, instruction) {
  if (!proposal?.requiresConfirmation || !proposal.base || !proposal.proposed || !Array.isArray(proposal.changes)) throw new Error('Usulan AI tidak valid.')
  if (JSON.stringify(currentActivities(itinerary)) !== JSON.stringify(proposal.base)) throw new Error('Itinerary berubah. Minta usulan baru sebelum menerapkan.')
  // The legacy timeline groups by destination blocks. Do not silently relocate activities across those blocks.
  const assigned = new Set()
  const stops = itinerary.stops.map((stop) => {
    const planned = proposal.proposed.activities.filter((a) => a.destinationId === stop.destinationId && a.day >= stop.startDay && a.day <= stop.endDay)
      .sort((a, b) => a.day - b.day || a.order - b.order)
    for (const activity of planned) {
      if (assigned.has(activity.id)) throw new Error('Usulan tidak cocok dengan blok destinasi. Minta perubahan dalam destinasi yang sama.')
      assigned.add(activity.id)
    }
    const activities = planned.map((activity) => {
      const index = proposal.base.activities.findIndex((a) => a.id === activity.id)
      const previous = index >= 0 ? proposal.base.activities[index] : null
      const localIndex = activity.id.startsWith(`${stop.id}:activity:`)
        ? Number(activity.id.slice(`${stop.id}:activity:`.length))
        : -1
      const existingLocal = localIndex >= 0 ? stop.activities[localIndex] : null
      if (previous && JSON.stringify(previous) === JSON.stringify(activity) && existingLocal) return existingLocal
      return {
        ...(existingLocal ? {
          startTime: existingLocal.startTime,
          endTime: existingLocal.endTime,
          timeSlot: existingLocal.timeSlot,
          placeQuery: existingLocal.placeQuery,
          transportNote: existingLocal.transportNote,
        } : {}),
        ...(activity.startTime ? { startTime: activity.startTime } : {}),
        ...(activity.endTime ? { endTime: activity.endTime } : {}),
        ...(activity.timeSlot ? { timeSlot: activity.timeSlot } : {}),
        ...(activity.placeQuery ? { placeQuery: activity.placeQuery } : {}),
        ...(activity.transportNote ? { transportNote: activity.transportNote } : {}),
        day: activity.day - stop.startDay + 1,
        title: activity.title || 'Kegiatan yang diusulkan',
        detail: activity.description,
        suggestedVisitMinutes: activity.suggestedVisitMinutes,
      }
    })
    return JSON.stringify(activities) === JSON.stringify(stop.activities) ? stop : { ...stop, activities }
  })
  if (assigned.size !== proposal.proposed.activities.length) throw new Error('Usulan lintas blok destinasi belum didukung linimasa ini. Minta perubahan dalam destinasi yang sama.')
  const changes = proposal.changes.map((change) => ({ target: change.activityId || change.activity.id, text: change.reason }))
  return { itinerary: { ...itinerary, stops, updatedAt: new Date().toISOString(), revisions: [...(itinerary.revisions || []), { id: crypto.randomUUID(), instruction, at: new Date().toISOString(), changes }] }, changes }
}
