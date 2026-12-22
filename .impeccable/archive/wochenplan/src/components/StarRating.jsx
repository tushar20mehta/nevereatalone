import { useState } from 'react'
import { Star } from 'lucide-react'
import { useTranslation } from 'react-i18next'

// A rating someone gave is written out in pen ("4 von 5"); only the input uses marks.
export default function StarRating({ rating = 0, onRate, size = 20, readOnly = false }) {
  const { t } = useTranslation()
  const [hover, setHover] = useState(0)

  if (readOnly) {
    return <span className="rating-written">{t('dinner.ratingOf', { stars: rating })}</span>
  }

  return (
    <div className="star-rating" role="group" aria-label={t('dinner.rating')}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          className={`star-btn ${star <= (hover || rating) ? 'star-filled' : ''}`}
          onClick={() => onRate && onRate(star)}
          onMouseEnter={() => setHover(star)}
          onMouseLeave={() => setHover(0)}
          aria-label={t('dinner.ratingLabel', { count: star })}
          aria-pressed={star === rating}
        >
          <Star size={size} fill={star <= (hover || rating) ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      ))}
    </div>
  )
}
