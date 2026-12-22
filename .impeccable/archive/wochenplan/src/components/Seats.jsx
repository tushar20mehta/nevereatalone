// A dinner's seats as tick boxes on the plan: taken seats are crossed in
// ballpoint, free ones stay empty. One free seat on the page can be circled
// with a handwritten note ("dein Platz").

const MAX_BOXES = 6

// Hand-made crosses: each stroke overshoots the box (the box spans 6–32 in this
// 38-unit frame) and no two neighbours are the same.
const CROSSES = [
  ['M3 5 C 11 12, 24 25, 35 34', 'M34 3 C 26 13, 14 24, 4 35'],
  ['M5 2 C 12 13, 22 22, 36 31', 'M32 6 C 22 14, 15 26, 2 33'],
  ['M2 8 C 13 14, 26 27, 33 36', 'M36 5 C 24 12, 13 22, 6 36'],
  ['M4 4 C 15 16, 21 20, 34 35', 'M35 8 C 27 15, 12 25, 3 31'],
]

// `own` rings the visitor's own crossed seat instead of the first free one.
export default function Seats({ max, taken, label, circled = false, own = false, note, freeText, maxBoxes = MAX_BOXES }) {
  const shown = Math.min(max, maxBoxes)
  const hiddenSeats = max - shown
  // When there are more seats than boxes, keep one free box visible if any seat is free.
  const takenShown = Math.min(taken, max > taken ? shown - 1 : shown)
  const firstFree = takenShown < shown ? takenShown : -1
  const ringed = own ? takenShown - 1 : circled ? firstFree : -1
  const flipped = ringed >= 3

  return (
    <div className={`seats${shown > MAX_BOXES ? ' seats-many' : ''}`} role="img" aria-label={label}>
      {Array.from({ length: shown }, (_, i) => (
        <span key={i} className="seat" style={{ '--n': i }}>
          {i < takenShown && (
            <svg className="seat-cross" viewBox="0 0 38 38" aria-hidden="true">
              <path d={CROSSES[i % CROSSES.length][0]} />
              <path d={CROSSES[i % CROSSES.length][1]} />
            </svg>
          )}
          {i === ringed && (
            <svg className="seat-ring" viewBox="0 0 50 48" aria-hidden="true">
              <path d="M27 5 C 12 3, 3 13, 4 25 C 5 38, 17 45, 29 43 C 42 41, 48 31, 46 20 C 44 9, 34 3, 21 6" />
            </svg>
          )}
        </span>
      ))}
      {hiddenSeats > 0 && freeText && <span className="seats-free" aria-hidden="true">{freeText}</span>}
      {ringed >= 0 && note && (
        <>
          <span className="seats-break" aria-hidden="true" />
          <span className={`seat-note${flipped ? ' is-flipped' : ''}`} style={{ '--free': ringed }} aria-hidden="true">
            {!flipped && <PenArrow />}
            {note}
            {flipped && <PenArrow />}
          </span>
        </>
      )}
    </div>
  )
}

// A drawn arrow in the ring's stroke, pointing up at the circled box.
function PenArrow() {
  return (
    <svg className="seat-arrow" viewBox="0 0 22 30" aria-hidden="true">
      <path d="M12 28 C 9 20, 9 12, 11 3" />
      <path d="M4 11 C 7 8, 9 6, 11 3 C 13 6, 16 9, 19 11" />
    </svg>
  )
}
