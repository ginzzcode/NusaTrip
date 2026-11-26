/**
 * Validasi jawaban pertanyaan perencanaan yang dipakai bersama di TripBuilderPage
 * maupun AdaptiveOnboardingPage agar tidak duplikasi logika.
 */
export function validatePlanningQuestion(question, prefs, customAnswers = {}) {
  if (!question || !question.required) return ''
  const field = question.targetField

  if (field === 'origin' && !prefs.origin?.value?.trim()) {
    return 'Pilih atau tulis kota keberangkatan Anda terlebih dahulu.'
  }
  if (field === 'destination' && prefs.destination?.status !== 'known') {
    return 'Pilih salah satu destinasi atau biarkan AI mencarikan rekomendasi.'
  }
  if (field === 'duration' && !prefs.duration?.value) {
    return 'Pilih perkiraan lama perjalanan Anda.'
  }
  if (field === 'budget' && (!prefs.budget?.value || prefs.budget?.basis === 'unknown')) {
    return 'Pilih perkiraan anggaran dan basis perhitungannya.'
  }
  if (field === 'companions' && (!prefs.travelGroup?.value || !prefs.travellers?.value)) {
    return 'Pilih rekan dan jumlah peserta perjalanan.'
  }
  if (field === 'interests' && !prefs.interests?.value?.length) {
    return 'Pilih minimal satu minat agar rekomendasi dapat disusun.'
  }
  if (field === 'transport' && (prefs.transport?.status !== 'known' || !prefs.transport?.value)) {
    return 'Pilih moda transportasi yang ingin digunakan.'
  }
  if (field === 'custom') {
    const answer = customAnswers[question.id]
    const empty = Array.isArray(answer) ? answer.length === 0 : !String(answer || '').trim()
    if (empty) {
      return 'Lengkapi jawaban pertanyaan ini terlebih dahulu.'
    }
  }
  return ''
}
