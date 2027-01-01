type Ballot = { id: number; optionId: number }

export function badgesFor(votes: Ballot[], jurySize: number, mine?: Ballot, suggestion?: number | null) {
  const badges: string[] = []
  if (!votes.length) return badges
  const counts = new Map<number, number>()
  let last = votes[0]
  for (const vote of votes) {
    counts.set(vote.optionId, (counts.get(vote.optionId) ?? 0) + 1)
    if (vote.id > last.id) last = vote
  }
  const high = Math.max(...counts.values())
  const leaders = [...counts].filter(([, n]) => n === high)
  const winner = leaders.length === 1 ? leaders[0][0] : null
  if (suggestion != null && suggestion === winner) badges.push('WILDCARD_WIN')
  if (!mine) return badges
  if (counts.get(mine.optionId) !== high) badges.push('MINORITY')
  if (votes.length === jurySize && counts.size === 1) badges.push('UNANIMOUS')
  if (mine.id === last.id && mine.optionId === winner && [...counts.values()].includes(high - 1)) {
    badges.push('CASTING_VOTE')
  }
  return badges
}
