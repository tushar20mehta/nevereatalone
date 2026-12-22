import { doc, collection, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, query, where, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { isRestaurant } from './dinner'

// One wish per person and restaurant dinner: dinners/{id}/wishes/{uid}.
const wishRef = (dinnerId, uid) => doc(db, 'dinners', dinnerId, 'wishes', uid)

/** Sends a wish, or replaces the earlier one together with its answer. */
export function sendWish(dinnerId, uid, { time, text }) {
  return setDoc(wishRef(dinnerId, uid), { time: time || '', text: text.trim(), createdAt: serverTimestamp() })
}

export function withdrawWish(dinnerId, uid) {
  return deleteDoc(wishRef(dinnerId, uid))
}

export function answerWish(dinnerId, uid, reply) {
  return updateDoc(wishRef(dinnerId, uid), { reply: reply.trim() })
}

/** A wish still waits until it is answered or the dinner has moved to its time. */
export function isOpenWish(wish, dinner) {
  return !wish.reply && !(wish.time && wish.time === dinner.time)
}

/** Moves the dinner and tells everyone at the table, or does neither. */
export async function moveDinner(dinner, time, user, text) {
  const batch = writeBatch(db)
  batch.update(doc(db, 'dinners', dinner.id), { time })
  if (dinner.guests?.length) {
    batch.set(doc(collection(db, 'dinners', dinner.id, 'messages')), {
      text, userId: user.uid, userName: user.displayName || '', userPhoto: null, createdAt: serverTimestamp()
    })
  }
  await batch.commit()
}

/** Deletes a dinner together with the wishes sent to its host. */
export async function removeDinner(dinner) {
  const batch = writeBatch(db)
  if (isRestaurant(dinner)) (await getDocs(collection(db, 'dinners', dinner.id, 'wishes'))).forEach((w) => batch.delete(w.ref))
  batch.delete(doc(db, 'dinners', dinner.id))
  await batch.commit()
}

/** For a deleted account: takes back every wish this person sent. */
export async function withdrawAllWishes(uid) {
  const snap = await getDocs(query(collection(db, 'dinners'), where('kind', '==', 'restaurant')))
  await Promise.all(snap.docs.map((d) => withdrawWish(d.id, uid)))
}
