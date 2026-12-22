/**
 * One-time migration (2026-12): take private values out of publicly readable documents.
 *
 *   users/{uid}                 email, allergies, postalCode, plz, address, street, location
 *                               → users/{uid}/private/details (postcode, country, allergies)
 *   dinners/{id}                address → dinners/{id}/private/location.street
 *   runningDinners/x/teams/{id} address, plz, city, country, partnerEmail, route
 *                               → teams/{id}/private/contact and /private/route
 *
 * E-mail addresses are not copied: Firebase Auth has them. Allergies are copied with
 * shareAllergies = false, so nobody sees them until the person agrees.
 *
 * Usage (needs a service account, see backup-firestore.mjs; take a backup first):
 *   GOOGLE_APPLICATION_CREDENTIALS=~/secrets/nevereatalone-sa.json node scripts/move-private-data.mjs
 *   … shows what would change and writes nothing. Add --write to do it.
 *
 * Order: backup → deploy website and rules together → this script with --write.
 * Running it twice is safe: values that were already moved are left alone.
 */
import { initializeApp, applicationDefault } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'

const write = process.argv.includes('--write')
initializeApp({ credential: applicationDefault(), projectId: 'nevereatalone-2' })
const db = getFirestore()

const USER_FIELDS = ['email', 'allergies', 'postalCode', 'plz', 'address', 'street', 'location', 'geo']
const TEAM_FIELDS = ['address', 'plz', 'city', 'country', 'partnerEmail', 'route']
const present = (data, fields) => fields.filter((f) => f in data)
const removal = (fields) => Object.fromEntries(fields.map((f) => [f, FieldValue.delete()]))
let changed = 0

// Copy first and remove second, in one batch: either both happen or neither does.
async function move(ref, fields, copies) {
  changed += 1
  console.log(`${write ? 'moving' : 'would move'} ${ref.path}: ${fields.join(', ')}`)
  if (!write) return
  const batch = db.batch()
  for (const [target, data] of copies) {
    if (!(await target.get()).exists) batch.set(target, data)
  }
  batch.update(ref, removal(fields))
  await batch.commit()
}

for (const user of (await db.collection('users').get()).docs) {
  const d = user.data()
  const fields = present(d, USER_FIELDS)
  if (!fields.length) continue
  const details = { postalCode: d.postalCode || d.plz || '', country: d.country || 'DE', geo: null, allergies: d.allergies || [], shareAllergies: false }
  // A free-text address is kept for its owner, since a postcode cannot always be read from it.
  const old = [d.address, d.street, d.location].filter(Boolean).join('\n')
  await move(user.ref, fields, [[user.ref.collection('private').doc('details'), { ...details, ...(old && !details.postalCode && { oldAddress: old }) }]])
}

for (const dinner of (await db.collection('dinners').get()).docs) {
  const d = dinner.data()
  const fields = present(d, ['address', 'street', 'postalCode'])
  if (!fields.length) continue
  const street = d.address || d.street || ''
  await move(dinner.ref, fields, street || d.postalCode ? [[dinner.ref.collection('private').doc('location'), { street, postalCode: d.postalCode || '' }]] : [])
}

for (const event of (await db.collection('runningDinners').get()).docs) {
  for (const team of (await event.ref.collection('teams').get()).docs) {
    const d = team.data()
    const fields = present(d, TEAM_FIELDS)
    if (!fields.length) continue
    const address = [d.address, [d.plz, d.city].filter(Boolean).join(' ')].filter(Boolean).join('\n')
    const copies = [[team.ref.collection('private').doc('contact'), { address, country: d.country || 'DE', partnerEmail: d.partnerEmail || '' }]]
    if (d.route?.length) copies.push([team.ref.collection('private').doc('route'), { route: d.route }])
    await move(team.ref, fields, copies)
  }
}

console.log(`${changed} document(s) ${write ? 'changed' : 'would change. Nothing was written; add --write to do it.'}`)
