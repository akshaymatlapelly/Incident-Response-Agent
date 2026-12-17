/**
 * Parses Hindsight HistoricalIncidentItem records ({ id, text, type, context })
 * without fabricating fields that are not present in the API response.
 */

export function parseMemoryRecord(item, index = 0) {
  const rawText = (item?.text || '').trim()
  const lines = rawText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  const fields = {}
  for (const line of lines) {
    const colonIdx = line.indexOf(':')
    if (colonIdx > 0 && colonIdx < 32) {
      const key = line.slice(0, colonIdx).trim().toLowerCase()
      const value = line.slice(colonIdx + 1).trim()
      if (value) fields[key] = value
    }
  }

  // Extract inline "| When: ... | Where: ..." metadata if present
  let whenValue = null
  let whereValue = null
  const whenMatch = rawText.match(/\|\s*When:\s*([^|]+)/i)
  if (whenMatch) whenValue = whenMatch[1].trim()
  const whereMatch = rawText.match(/\|\s*Where:\s*([^|]+)/i)
  if (whereMatch) whereValue = whereMatch[1].trim()

  const lower = rawText.toLowerCase()
  let derivedSeverity = 'Medium'
  if (
    lower.includes('critical') ||
    lower.includes('504') ||
    lower.includes('outage') ||
    lower.includes('down')
  ) {
    derivedSeverity = 'Critical'
  } else if (
    lower.includes('high latency') ||
    lower.includes('exhaustion') ||
    lower.includes('exhausted') ||
    lower.includes('timeout')
  ) {
    derivedSeverity = 'High'
  } else if (
    lower.includes('returned to normal') ||
    item?.type === 'observation'
  ) {
    derivedSeverity = 'Low'
  }

  const incidentId = fields['incident id'] || null
  const title =
    fields.incident ||
    (rawText.split('|')[0]?.trim().slice(0, 90) || `Memory #${index + 1}`)
  const rootCause =
    fields['verified root cause'] || fields['root cause'] || null
  const resolution = fields.resolution || null
  const outcome = fields.outcome || null
  const lessons = fields['lessons learned'] || null

  const hasResolution =
    Boolean(resolution) ||
    lower.includes('resolved') ||
    lower.includes('increased') ||
    lower.includes('restarted') ||
    lower.includes('returned to normal')

  return {
    id: String(item?.id || `mem-${index + 1}`),
    shortId: String(item?.id || `mem-${index + 1}`).slice(0, 8),
    incidentId,
    title,
    rawText,
    type: item?.type || 'unknown',
    context: item?.context || null,
    when: whenValue,
    where: whereValue,
    derivedSeverity,
    rootCause,
    resolution,
    outcome,
    lessons,
    hasResolution,
  }
}

export function computeMemoryStats(records = []) {
  const byType = {
    world: 0,
    experience: 0,
    observation: 0,
    other: 0,
  }
  let withResolution = 0
  let withRootCause = 0
  let withLessons = 0
  let criticalCount = 0
  let highCount = 0

  for (const rec of records) {
    if (rec.type === 'world') byType.world += 1
    else if (rec.type === 'experience') byType.experience += 1
    else if (rec.type === 'observation') byType.observation += 1
    else byType.other += 1

    if (rec.hasResolution) withResolution += 1
    if (rec.rootCause) withRootCause += 1
    if (rec.lessons) withLessons += 1
    if (rec.derivedSeverity === 'Critical') criticalCount += 1
    if (rec.derivedSeverity === 'High') highCount += 1
  }

  return {
    total: records.length,
    byType,
    withResolution,
    withRootCause,
    withLessons,
    criticalCount,
    highCount,
  }
}
