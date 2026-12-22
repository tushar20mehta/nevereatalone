/**
 * Puts documents back the way a backup from backup-firestore.mjs has them.
 *
 *   GOOGLE_APPLICATION_CREDENTIALS=~/secrets/nevereatalone-sa.json \\
 *     node scripts/restore-firestore.mjs ~/secrets/nevereatalone-backup-….json
 *
 * Shows what differs and writes nothing. Add --write to do it. Changes people made to those
 * documents since the backup are lost. Documents that are not in the backup stay as they are.
 * --only users,runningDinners limits it to some top-level collections.
 *
 * Restoring brings private values back into public documents, so only do this together
 * with the old website and rules.
 */
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { initializeApp, applicationDefault } from 'firebase-admin/app'
import { getFirestore, Timestamp, GeoPoint } from 'firebase-admin/firestore'

const args = process.argv.slice(2)
const write = args.includes('--write')
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null
const file = args.find((a) => a.endsWith('.json'))
if (!file) { console.error('Which backup? node scripts/restore-firestore.mjs <file.json> [--only users] [--write]'); process.exit(1) }

const { documents, exportedAt } = JSON.parse(readFileSync(file, 'utf8'))
if (!documents) { console.error('This file has the format used before 2026-12, without subcollections. Not restored.'); process.exit(1) }

initializeApp({ projectId: 'nevereatalone-2', ...(!process.env.FIRESTORE_EMULATOR_HOST && { credential: applicationDefault() }) })
const db = getFirestore()

function revive(value) {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(revive)
  if (value._timestamp) return new Timestamp(...value._timestamp)
  if (value._reference) return db.doc(value._reference)
  if ('_latitude' in value) return new GeoPoint(value._latitude, value._longitude)
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, revive(v)]))
}

console.log(`Backup of ${exportedAt}, ${Object.keys(documents).length} documents`)
let changed = 0
for (const [path, data] of Object.entries(documents)) {
  if (only && !only.includes(path.split('/')[0])) continue
  const ref = db.doc(path)
  const now = await ref.get()
  const then = revive(data)
  if (now.exists && isDeepStrictEqual(now.data(), then)) continue
  changed += 1
  console.log(`${write ? 'restoring' : 'would restore'} ${path}`)
  if (write) await ref.set(then)
}
console.log(`${changed} document(s) ${write ? 'restored' : 'differ. Nothing was written; add --write to do it.'}`)
