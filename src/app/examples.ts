/**
 * Starting plots on land that looks empty in the building data. We drew the outlines to be plausible;
 * they are not surveyed boundaries and nobody is known to be selling them.
 */
import type { Road, Side } from '../rules/types'

export interface Example { id: string; name: string; about: string; corners: [number, number][]; sides: Side[]; roads: Road[] }
const N: Side = { kind: 'neighbour' }, A: Side = { kind: 'road', road: 'A' }, B: Side = { kind: 'road', road: 'B' }, R: Side = { kind: 'river' }
const listed = (id: string, name: string, strip: Road['strip'], ref: string, stretch: string): Road => ({ id, name, width: 30, listed: true, greenStrip: true, strip, basis: 'list', note: `City plan list ${ref}: 30 m or more, from ${stretch}.` })
export const EXAMPLES: Example[] = [
  {
    id: 'naradhiwas', name: 'Naradhiwas Road', about: 'Main road with a special 15 m strip, narrow lane behind',
    corners: [[100.535458, 13.708304], [100.535619, 13.708004], [100.536362, 13.708373], [100.536479, 13.708146], [100.536849, 13.708223], [100.536696, 13.708561], [100.536275, 13.708473], [100.536118, 13.708461]],
    sides: [B, N, N, N, A, N, N, N],
    roads: [listed('A', 'Naradhiwas Rajanagarindra Road', 'naradhiwas', '14 no. 15', 'Surawong Road to Rama III Road'), { id: 'B', name: 'Soi Chan 2', width: 8, listed: false, strip: null, basis: 'guess', note: 'Not found in the city plan lists. The width is our guess.' }],
  },
  {
    id: 'rama3', name: 'Rama III riverside', about: 'Long plot from a main road to the river',
    corners: [[100.548048, 13.682326], [100.548771, 13.682276], [100.55054, 13.682], [100.55063, 13.682069], [100.550697, 13.682238], [100.550665, 13.682384], [100.549557, 13.682488], [100.549007, 13.68253], [100.548889, 13.682641], [100.548076, 13.682634]],
    sides: [N, N, R, R, R, N, N, N, N, A],
    roads: [listed('A', 'Rama III Road', 'rama3', '14 no. 28', 'Charoen Krung Road to Ratchadaphisek Road')],
  },
  {
    id: 'khlongtoei', name: 'Khlong Toei', about: 'Wide main road, beside an MRT station',
    corners: [[100.557795, 13.722411], [100.557795, 13.722031], [100.559351, 13.722016], [100.559489, 13.722077], [100.559591, 13.722354], [100.559265, 13.722315], [100.557976, 13.722407]],
    sides: [N, N, N, A, N, N, N],
    roads: [listed('A', 'Ratchadaphisek Road', 'ratchada', '14 no. 45', 'Sukhumvit Road to Rama III Road')],
  },
]
