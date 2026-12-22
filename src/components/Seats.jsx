// A dinner's seats as plates on the table: a taken place is a filled plate, a
// free one an empty rim, the visitor's own plate is yellow.

const MAX_PLATES = 12

// `ownAt` names your plate (counted from 0); without it, the last taken one is yours.
export default function Seats({ max, taken, label, own = false, ownAt }) {
  const shown = Math.min(max, MAX_PLATES)
  // When there are more seats than plates, keep one free plate visible if any seat is free.
  const takenShown = Math.min(taken, max > taken ? shown - (max > shown ? 1 : 0) : shown)

  return (
    <span className="plates" role="img" aria-label={label}>
      {Array.from({ length: shown }, (_, i) => (
        <span
          key={i}
          className={`plate${i < takenShown ? ' is-taken' : ''}${own && i === (ownAt ?? takenShown - 1) ? ' is-own' : ''}`}
        />
      ))}
    </span>
  )
}
