import { doc, getDoc, setDoc, deleteDoc, deleteField, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'

// Everyone who is signed in can read users/{uid}. Postcode, allergies and the like
// belong in users/{uid}/private/details, which only the owner can read.
export const PRIVATE_FIELDS = ['email', 'allergies', 'postalCode', 'plz', 'address', 'street', 'location', 'geo']

const EMPTY = { postalCode: '', country: 'DE', geo: null, allergies: [], shareAllergies: false }

/** A new account gets its public document at first login; the rules require `uid`. */
export async function ensureAccount(user) {
  const ref = doc(db, 'users', user.uid)
  const snap = await getDoc(ref)
  if (snap.exists()) return snap.data()
  const fresh = { uid: user.uid, displayName: (user.displayName || '').slice(0, 100), photoURL: '', bio: '', cuisinePreferences: [], createdAt: serverTimestamp() }
  await setDoc(ref, fresh)
  return fresh
}

/** The owner's private details; falls back to values older versions kept in public. */
export async function loadDetails(uid, publicProfile) {
  const snap = await getDoc(doc(db, 'users', uid, 'private', 'details'))
  if (snap.exists()) return { ...EMPTY, ...snap.data() }
  const old = publicProfile || {}
  return { ...EMPTY, postalCode: old.postalCode || old.plz || '', country: old.country || 'DE', allergies: old.allergies || [] }
}

/** Saves both halves of a profile and takes old private values out of the public one. */
export async function saveProfile(uid, publicPart, details, before = {}) {
  await setDoc(doc(db, 'users', uid, 'private', 'details'), details)
  const stale = Object.fromEntries(PRIVATE_FIELDS.filter((f) => f in before).map((f) => [f, deleteField()]))
  const ref = doc(db, 'users', uid)
  try {
    await setDoc(ref, { ...publicPart, ...stale }, { merge: true })
  } catch (err) {
    // The rules in force until 2026-12 do not let the e-mail field go.
    if (!('email' in stale)) throw err
    const { email, ...rest } = stale
    await setDoc(ref, { ...publicPart, ...rest }, { merge: true })
  }
  // The street in the profile was never used for anything.
  await deleteDoc(doc(db, 'users', uid, 'private', 'address')).catch(() => {})
}

/** Tells one dinner's host what this guest cannot eat, or takes it back. */
export async function shareNeeds(dinnerId, uid, details) {
  const ref = doc(db, 'dinners', dinnerId, 'needs', uid)
  if (details?.shareAllergies && details.allergies?.length > 0) await setDoc(ref, { allergies: details.allergies.slice(0, 20) })
  else await deleteDoc(ref)
}
