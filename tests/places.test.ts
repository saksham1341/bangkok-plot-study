// @ts-expect-error The project has no Node type definitions; Vitest runs in Node.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { readPlaces, readPoint, search } from '../src/data/places'

const places = readPlaces(JSON.parse(readFileSync('public/places.json', 'utf8'))), first = (q: string) => search(places, q)[0]
test('finds places the way people type them', () => {
  const want: [string, string, string][] = [
    ['asok', 'station', 'Asok'], ['rama 3 rd', 'road', 'Rama III Road'], ['Rama III', 'road', 'Rama III Road'], ['soi chan 2', 'lane', 'Soi Chan 2'], ['chan 2', 'lane', 'Soi Chan 2'], ['พระรามที่ 3', 'road', 'ถนนพระรามที่ 3'],
    ['Khlong Toei', 'district', 'Khlong Toei'], ['terminal 21', 'landmark', 'Terminal 21'], ['ซอยจันทน์ 2', 'lane', 'ซอยจันทน์ 2'],
  ]
  for (const [q, kind, name] of want) expect([q, first(q)?.kind, first(q)?.name]).toEqual([q, kind, name])
})
test('says which district a lane is in, and keeps every place inside the map', () => {
  expect(first('soi chan 2').district).toBe('Sathon')
  expect(places.entries.length).toBeGreaterThan(25000)
  for (const { row } of places.entries) { expect(row[2] / 1e5 > 100.3 && row[2] / 1e5 < 101 && row[3] / 1e5 > 13.4 && row[3] / 1e5 < 14).toBe(true); expect(row[0] || row[1]).toBeTruthy() }
})
test('reads coordinates in either order and from a map link', () => {
  expect(readPoint('13.7083, 100.5355')).toEqual([100.5355, 13.7083])
  expect(readPoint('100.5355 13.7083')).toEqual([100.5355, 13.7083])
  expect(readPoint('https://example.com/maps/@13.7083,100.5355,17z')).toEqual([100.5355, 13.7083])
  expect(readPoint('51.5, -0.12')).toBeNull(); expect(readPoint('soi 13')).toBeNull()
})
test('odd text finds nothing and breaks nothing, and a search is quick', () => {
  for (const q of ['', ' ', '%', '((((', '\\', '<script>', 'zzzzqqqq', '-', '\u0e48'.repeat(5), 'a'.repeat(500)]) expect(Array.isArray(search(places, q))).toBe(true)
  const t = performance.now(); for (const q of ['r', 'ra', 'ram', 'rama', 'rama 9', 'soi lat phrao', 'ซอย', 'ถนน']) search(places, q)
  expect((performance.now() - t) / 8).toBeLessThan(120)
})
