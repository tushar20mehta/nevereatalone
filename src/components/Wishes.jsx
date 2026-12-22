import { useEffect, useState } from 'react'
import { collection, doc, getDoc, onSnapshot } from 'firebase/firestore'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { db } from '../firebase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { sendWish, withdrawWish, answerWish, moveDinner, isOpenWish } from '../utils/wishes'

// What someone would like to change about a dinner in a restaurant. Only the
// person who wrote it and the host can read it.

/** For everyone but the host: one message, before or after taking a seat. */
export function WishToHost({ dinner, demo, onLogin }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { showToast } = useToast()
  const [wish, setWish] = useState(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  const [time, setTime] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const name = dinner.hostName

  useEffect(() => {
    if (import.meta.env.DEV && demo) {
      if (demo.role === 'guest') import('../dev/demoDinners').then((m) => setWish(m.demoWishes[0]))
      return undefined
    }
    setWish(null)
    setFailed(false)
    if (!user) return undefined
    return onSnapshot(doc(db, 'dinners', dinner.id, 'wishes', user.uid),
      (snap) => setWish(snap.exists() ? snap.data() : null), () => setFailed(true))
  }, [dinner.id, user?.uid])

  const start = () => {
    if (!user) { onLogin(); return }
    setTime(wish?.time || '')
    setText(wish?.text || '')
    setOpen(true)
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!time && !text.trim()) return
    setBusy(true)
    try {
      if (demo) setWish({ time, text: text.trim() })
      else await sendWish(dinner.id, user.uid, { time, text })
      setOpen(false)
      showToast(t('wish.sent', { name }), 'success')
    } catch {
      showToast(t('wish.sendError'), 'error')
    }
    setBusy(false)
  }

  const withdraw = async () => {
    setBusy(true)
    try {
      if (demo) setWish(null)
      else await withdrawWish(dinner.id, user.uid)
      showToast(t('wish.withdrawn'), 'info')
    } catch {
      showToast(t('wish.sendError'), 'error')
    }
    setBusy(false)
  }

  if (failed) return null

  if (open) {
    return (
      <form className="wish wish-form" onSubmit={submit} aria-labelledby="wish-h">
        <h2 id="wish-h">{t('wish.title', { name })}</h2>
        <p className="zettel-hint">{t('wish.onlyHost', { name })}{!(dinner.guests || []).includes(user?.uid) && ` ${t('wish.noSeat')}`}</p>
        <div className="form-group">
          <label className="form-label" htmlFor="wish-time">{t('wish.time')}</label>
          <input className="form-input" type="time" id="wish-time" value={time} onChange={(e) => setTime(e.target.value)} autoFocus />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="wish-text">{t('wish.text')}</label>
          <textarea className="form-textarea" id="wish-text" maxLength={300} placeholder={t('wish.placeholder')} value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="wish-actions">
          <button type="submit" className="btn btn-primary" disabled={busy || (!time && !text.trim())}>{busy ? t('dinner.processing') : t('wish.send')}</button>
          <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>{t('common.cancel')}</button>
        </div>
      </form>
    )
  }

  if (!wish) {
    return (
      <p className="wish wish-ask">
        {t('wish.ask')} <button type="button" className="text-link" onClick={start}>{t('wish.write', { name })}</button>
      </p>
    )
  }

  return (
    <section className="wish" aria-labelledby="wish-h">
      <h2 id="wish-h">{t('wish.yours', { name })}</h2>
      <WishText wish={wish} />
      <p className={wish.reply ? 'wish-reply' : 'zettel-hint'}>
        {wish.reply
          ? <><strong>{t('wish.replyFrom', { name })}</strong> {wish.reply}</>
          : isOpenWish(wish, dinner) ? t('wish.waiting', { name }) : t('wish.moved', { time: dinner.time })}
      </p>
      <div className="wish-actions">
        <button type="button" className="text-link" onClick={start}>{t('wish.change')}</button>
        <button type="button" className="text-link" onClick={withdraw} disabled={busy}>{t('wish.withdraw')}</button>
      </div>
    </section>
  )
}

function WishText({ wish }) {
  const { t } = useTranslation()
  return (
    <div className="wish-text">
      {wish.time && <p><strong>{t('wish.wantsTime', { time: wish.time })}</strong></p>}
      {wish.text && <p>{wish.text}</p>}
    </div>
  )
}

/** For the host: all wishes, each to be answered or, for a time, taken over. */
export function HostWishes({ dinner, demo, onMoved }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { showToast } = useToast()
  const [wishes, setWishes] = useState([])
  const [names, setNames] = useState({})
  const [failed, setFailed] = useState(false)
  const [answering, setAnswering] = useState(null)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (import.meta.env.DEV && demo) {
      import('../dev/demoDinners').then((m) => { setWishes(m.demoWishes); setNames(Object.fromEntries(Object.entries(m.demoProfiles).map(([k, p]) => [k, p.displayName]))) })
      return undefined
    }
    return onSnapshot(collection(db, 'dinners', dinner.id, 'wishes'),
      (snap) => setWishes(snap.docs.map((d) => ({ uid: d.id, ...d.data() }))
        .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0))),
      () => setFailed(true))
  }, [dinner.id])

  useEffect(() => {
    if (demo) return
    wishes.filter((w) => !(w.uid in names)).forEach((w) => {
      getDoc(doc(db, 'users', w.uid)).catch(() => null)
        .then((snap) => setNames((prev) => ({ ...prev, [w.uid]: snap?.data()?.displayName || '' })))
    })
  }, [wishes])

  const move = async (time) => {
    const guests = (dinner.guests || []).length > 0
    if (!window.confirm(t(guests ? 'wish.confirmMoveTell' : 'wish.confirmMove', { time }))) return
    setBusy(true)
    try {
      if (!demo) await moveDinner(dinner, time, user, t('wish.chatMoved', { time }))
      onMoved(time)
      showToast(t('wish.movedToast', { time }), 'success')
    } catch {
      showToast(t('wish.moveError'), 'error')
    }
    setBusy(false)
  }

  const answer = async (e) => {
    e.preventDefault()
    if (!reply.trim()) return
    setBusy(true)
    try {
      if (demo) setWishes((prev) => prev.map((w) => (w.uid === answering ? { ...w, reply: reply.trim() } : w)))
      else await answerWish(dinner.id, answering, reply)
      setAnswering(null)
      showToast(t('wish.answered'), 'success')
    } catch {
      showToast(t('wish.answerError'), 'error')
    }
    setBusy(false)
  }

  if (failed) return <p className="wish zettel-hint" role="alert">{t('wish.loadError')}</p>
  if (wishes.length === 0) return null

  return (
    <section className="zettel-list wishes" aria-labelledby="wishes-h">
      <h2 id="wishes-h" className="zettel-label">{t('wish.listTitle')} ({wishes.length})</h2>
      <ul>
        {wishes.map((w) => {
          const name = names[w.uid] || t('common.user')
          return (
            <li key={w.uid} className="wish-row">
              <Link to={`/profile/${w.uid}`} className="guest-name-link sweep">{name}</Link>
              <WishText wish={w} />
              {w.reply && answering !== w.uid && <p className="wish-reply"><strong>{t('wish.yourReply')}</strong> {w.reply}</p>}
              {answering === w.uid ? (
                <form className="wish-form" onSubmit={answer}>
                  <label className="form-label" htmlFor="wish-reply">{t('wish.replyTo', { name })}</label>
                  <textarea className="form-textarea" id="wish-reply" maxLength={300} value={reply} onChange={(e) => setReply(e.target.value)} autoFocus />
                  <div className="wish-actions">
                    <button type="submit" className="btn btn-primary" disabled={busy || !reply.trim()}>{busy ? t('dinner.processing') : t('wish.sendReply')}</button>
                    <button type="button" className="btn btn-outline" onClick={() => setAnswering(null)}>{t('common.cancel')}</button>
                  </div>
                </form>
              ) : (
                <div className="wish-actions">
                  {w.time && w.time !== dinner.time && (
                    <button type="button" className="btn btn-outline" onClick={() => move(w.time)} disabled={busy}>{t('wish.move', { time: w.time })}</button>
                  )}
                  <button type="button" className="btn btn-outline" onClick={() => { setAnswering(w.uid); setReply(w.reply || '') }}>{w.reply ? t('wish.changeReply') : t('wish.reply')}</button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
