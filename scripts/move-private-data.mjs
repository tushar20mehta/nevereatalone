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
initializeApp({ projectId: 'nevereatalone-2', ...(!process.env.FIRESTORE_EMULATOR_HOST && { credential: applicationDefault() }) })
const db = getFirestore()

const USER_FIELDS = ['email', 'allergies', 'postalCode', 'plz', 'address', 'street', 'location', 'geo']
const TEAM_FIELDS = ['address', 'plz', 'city', 'country', 'partnerEmail', 'route']
const present = (data, fields) => fields.filter((f) => f in data)
const removal = (fields) => Object.fromEntries(fields.map((f) => [f, FieldValue.delete()]))
let changed = 0

// One transaction per document: either all of it happens or nothing does, and if someone
// saves in the meantime it starts over with their values.
async function move(ref, allFields, copiesOf) {
  const plan = async (tx) => {
    const d = (await tx.get(ref)).data()
    const fields = d ? present(d, allFields) : []
    if (!fields.length) return null
    const copies = []
    for (const [target, data] of copiesOf(d)) copies.push([target, data, (await tx.get(target)).data()])
    return { fields, copies }
  }
  const result = await db.runTransaction(async (tx) => {
    const p = await plan(tx)
    if (p && write) {
      // Values already in the private place are newer and win; only missing ones are added.
      for (const [target, data, there] of p.copies) tx.set(target, { ...data, ...there })
      tx.update(ref, removal(p.fields))
    }
    return p
  })
  if (!result) return
  changed += 1
  console.log(`${write ? 'moved' : 'would move'} ${ref.path}: ${result.fields.join(', ')}`)
  for (const [target, data, there] of result.copies) {
    const differs = Object.keys(data).filter((k) => there && k in there && data[k] && String(data[k]) !== String(there[k]))
    if (differs.length) console.log(`   note: ${target.path} already has another ${differs.join(', ')}; that one is kept, the old one is only in the backup`)
  }
}

for (const user of (await db.collection('users').get()).docs) {
  await move(user.ref, USER_FIELDS, (d) => {
    const details = { postalCode: d.postalCode || d.plz || '', country: d.country || 'DE', geo: null, allergies: d.allergies || [], shareAllergies: false }
    // A free-text address is kept for its owner, since a postcode cannot always be read from it.
    const old = [d.address, d.street, d.location].filter(Boolean).join('\n')
    return [[user.ref.collection('private').doc('details'), { ...details, ...(old && !details.postalCode && { oldAddress: old }) }]]
  })
}

for (const dinner of (await db.collection('dinners').get()).docs) {
  await move(dinner.ref, ['address', 'street', 'postalCode'], (d) => {
    const street = d.address || d.street || ''
    return street || d.postalCode ? [[dinner.ref.collection('private').doc('location'), { street, postalCode: d.postalCode || '' }]] : []
  })
}

for (const event of await db.collection('runningDinners').listDocuments()) {
  for (const team of (await event.collection('teams').get()).docs) {
    await move(team.ref, TEAM_FIELDS, (d) => {
      const address = [d.address, [d.plz, d.city].filter(Boolean).join(' ')].filter(Boolean).join('\n')
      const contact = [team.ref.collection('private').doc('contact'), { address, country: d.country || 'DE', partnerEmail: d.partnerEmail || '' }]
      return d.route?.length ? [contact, [team.ref.collection('private').doc('route'), { route: d.route }]] : [contact]
    })
  }
}

console.log(`${changed} document(s) ${write ? 'changed' : 'would change. Nothing was written; add --write to do it.'}`)
