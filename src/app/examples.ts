/** Starting plots. Drawn by us to be plausible; they are not surveyed boundaries. */
export interface Example { id: string; name: string; about: string; corners: [number, number][] }
export const EXAMPLES: Example[] = [
  { id: 'naradhiwas', name: 'Naradhiwas Road', about: 'Main road with a special 15 m strip', corners: [[100.5357, 13.7081], [100.5363, 13.7081], [100.5363, 13.7087], [100.5357, 13.7087]] },
  { id: 'rama3', name: 'Rama III riverside', about: 'Between a main road and the river', corners: [[100.5490, 13.6812], [100.5499, 13.6812], [100.5499, 13.6824], [100.5490, 13.6824]] },
  { id: 'khlongtoei', name: 'Khlong Toei', about: 'Beside an MRT station', corners: [[100.5579, 13.7217], [100.5589, 13.7217], [100.5589, 13.7226], [100.5579, 13.7226]] },
]
