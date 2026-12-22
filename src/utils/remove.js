import { doc, collection, getDocs, deleteDoc, writeBatch, query, where } from 'firebase/firestore'
import { db } from '../firebase'
import { isRestaurant } from './dinner'

// Firestore keeps everything below a document when only the document is deleted,
// and afterwards nobody can reach it any more. So all of it goes first or together.

const BATCH = 450 // Firestore allows 500 writes at once.

/** Deletes a dinner with its address, chat, ratings, wishes and shared allergies. */
export async function removeDinner(dinner) {
  const at = (...path) => [db, 'dinners', dinner.id, ...path]
  const [messages, ratings, wishes] = await Promise.all([
    getDocs(collection(...at('messages'))),
    getDocs(collection(...at('ratings'))),
    isRestaurant(dinner) ? getDocs(collection(...at('wishes'))) : { docs: [] },
  ])
  // The host cannot list allergies, but knows who may have shared some.
  const people = [...new Set([...(dinner.guests || []), ...(dinner.pendingGuests || [])])]
  const refs = [
    ...messages.docs.map((d) => d.ref),
    ...wishes.docs.map((d) => d.ref),
    ...people.map((uid) => doc(...at('needs', uid))),
    ...ratings.docs.map((d) => d.ref),
    doc(...at('private', 'location')),
    doc(db, 'dinners', dinner.id),
  ]
  // The dinner goes in the last batch, so a failed attempt can be repeated.
  for (let i = 0, end = refs.length % BATCH || BATCH; i < refs.length; i = end, end += BATCH) {
    const batch = writeBatch(db)
    refs.slice(i, end).forEach((ref) => batch.delete(ref))
    await batch.commit()
  }
}

/** Once someone is no longer a guest, the host has no reason to know their allergies. */
export function forgetNeeds(dinnerId, uid) {
  return deleteDoc(doc(db, 'dinners', dinnerId, 'needs', uid)).catch(() => {})
}

/** What a guest wrote at one dinner. Only possible while they are still at the table. */
export async function removeOwnWords(dinnerId, uid) {
  for (const name of ['messages', 'ratings']) {
    const own = await getDocs(query(collection(db, 'dinners', dinnerId, name), where('userId', '==', uid)))
    await Promise.all(own.docs.map((d) => deleteDoc(d.ref)))
  }
}
