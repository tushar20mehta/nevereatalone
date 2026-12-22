import { useState, useEffect, useRef } from 'react'
import { collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, doc, getDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../context/AuthContext'
import { Send } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export default function DinnerChat({ dinnerId, dinner, demo = false }) {
  const { t, i18n } = useTranslation()
  const { user, profilePhoto } = useAuth()
  const [messages, setMessages] = useState([])
  const [newMessage, setNewMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [userPhotos, setUserPhotos] = useState({})
  const messagesEndRef = useRef(null)

  const isParticipant = user && dinner && (
    dinner.hostId === user.uid ||
    (dinner.guests && dinner.guests.includes(user.uid))
  )

  useEffect(() => {
    if (!dinnerId) return
    if (import.meta.env.DEV && demo) {
      import('../dev/demoDinners').then((m) => setMessages(m.demoMessages()))
      return undefined
    }

    if (!isParticipant) return undefined

    const messagesRef = collection(db, 'dinners', dinnerId, 'messages')
    const q = query(messagesRef, orderBy('createdAt', 'asc'))

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }))
      setMessages(msgs)
    }, () => setMessages([]))

    return unsubscribe
  }, [dinnerId, isParticipant])

  // Fetch profile photos for all unique users in the chat
  useEffect(() => {
    const userIds = [...new Set(messages.map(m => m.userId))]
    const missing = userIds.filter(id => !(id in userPhotos))
    if (missing.length === 0 || demo) return

    const fetchPhotos = async () => {
      const updates = {}
      for (const uid of missing) {
        try {
          const snap = await getDoc(doc(db, 'users', uid))
          updates[uid] = snap.exists() ? (snap.data().photoURL || '') : ''
        } catch {
          updates[uid] = ''
        }
      }
      setUserPhotos(prev => ({ ...prev, ...updates }))
    }
    fetchPhotos()
  }, [messages])

  useEffect(() => {
    // Keep the newest message in view inside the chat box only; scrolling the
    // element into view would drag the whole page down to the chat on load.
    const box = messagesEndRef.current?.parentElement
    if (box) box.scrollTop = box.scrollHeight
  }, [messages])

  const handleSend = async (e) => {
    e.preventDefault()
    if (!newMessage.trim() || !user || sending || demo) return

    setSending(true)
    try {
      const messagesRef = collection(db, 'dinners', dinnerId, 'messages')
      await addDoc(messagesRef, {
        text: newMessage.trim(),
        userId: user.uid,
        userName: user.displayName || t('common.anonymous'),
        userPhoto: profilePhoto || null,
        createdAt: serverTimestamp()
      })
      setNewMessage('')
    } catch (error) {
      console.error('Send message failed:', error)
    }
    setSending(false)
  }

  const locale = i18n.language === 'en' ? 'en-US' : 'de-DE'

  const formatTime = (timestamp) => {
    if (!timestamp) return ''
    const date = timestamp.toDate()
    return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  }

  const formatDate = (timestamp) => {
    if (!timestamp) return ''
    const date = timestamp.toDate()
    const today = new Date()
    const msgDate = new Date(date)
    if (today.toDateString() === msgDate.toDateString()) return t('chat.today')
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    if (yesterday.toDateString() === msgDate.toDateString()) return t('chat.yesterday')
    return date.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })
  }

  // Group messages by date
  const groupedMessages = messages.reduce((groups, msg) => {
    const dateKey = msg.createdAt ? formatDate(msg.createdAt) : t('chat.today')
    if (!groups[dateKey]) groups[dateKey] = []
    groups[dateKey].push(msg)
    return groups
  }, {})

  if (!isParticipant) return null

  return (
    <div className="chat-section">
      <div className="chat-header">
        <h2 className="zettel-label">{t('chat.title')}</h2>
        <span className="chat-count">{messages.length} {t('chat.messages')}</span>
      </div>

      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="chat-empty">
            <p>{t('chat.empty')}</p>
          </div>
        )}

        {Object.entries(groupedMessages).map(([date, msgs]) => (
          <div key={date}>
            <div className="chat-date-divider">
              <span>{date}</span>
            </div>
            {msgs.map((msg) => {
              const photo = userPhotos[msg.userId] || msg.userPhoto || ''
              return (
                <div
                  key={msg.id}
                  className={`chat-message ${msg.userId === user.uid ? 'chat-message-own' : ''}`}
                >
                  <div className="chat-message-avatar">
                    {photo ? (
                      <img src={photo} alt={msg.userName} />
                    ) : (
                      <span>{msg.userName?.charAt(0)?.toUpperCase()}</span>
                    )}
                  </div>
                  <div className="chat-message-content">
                    {msg.userId !== user.uid && (
                      <span className="chat-message-name">
                        {msg.userName}
                        {dinner.hostId === msg.userId && <span className="chat-host-badge">{t('chat.host')}</span>}
                      </span>
                    )}
                    <div className="chat-bubble">
                      <p>{msg.text}</p>
                      <span className="chat-time">{formatTime(msg.createdAt)}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form className="chat-input-form" onSubmit={handleSend}>
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder={t('chat.placeholder')}
          aria-label={t('chat.placeholder')}
          className="chat-input"
          maxLength={500}
        />
        <button
          type="submit"
          className="chat-send-btn"
          disabled={!newMessage.trim() || sending}
          aria-label={t('chat.send')}
        >
          <Send size={18} aria-hidden="true" />
        </button>
      </form>
    </div>
  )
}
