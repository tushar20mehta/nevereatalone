// Development-only fixtures for looking at the plan with entries in it.
// Loaded only when the dev server runs and the URL carries ?demo — never in a
// production build. Every title is marked as an example.

let base = new Date()

function inDays(n) {
  const d = new Date(base)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const demoDinners = (today = new Date()) => { base = today; return [
  { id: 'demo-1', geo: [52.499, 13.403], title: 'Pasta-Abend bei mir (Beispiel)', cuisine: 'Italienisch', description: 'Selbstgemachte Tagliatelle, bring gern Wein mit', date: inDays(0), time: '23:59', location: 'Berlin Kreuzberg', hostName: 'Lena', maxGuests: 5, guests: ['a', 'b', 'c'] },
  { id: 'demo-2', geo: [52.481, 13.435], title: 'Curry für alle (Beispiel)', cuisine: 'Indisch', description: 'Vegetarisch und mittelscharf, mit Reis, Raita und selbst gebackenem Naan. Wer mag, bringt ein Chutney oder etwas Süßes für danach mit.', date: inDays(2), time: '18:30', location: 'Berlin Neukölln', hostName: 'Arjun', maxGuests: 6, guests: ['a', 'b'] },
  { id: 'demo-3', geo: [52.539, 13.424], title: 'Ramen selbst gemacht (Beispiel)', cuisine: 'Asiatisch', description: 'Brühe kocht seit dem Morgen', date: inDays(2), time: '20:00', location: 'Berlin Prenzlauer Berg', hostName: 'Kenji', maxGuests: 4, guests: ['a'], approvalRequired: true },
  { id: 'demo-8', kind: 'restaurant', restaurant: 'Trattoria Beispiel', restaurantAddress: 'Beispielallee 7, 10437', geo: [52.541, 13.411], title: 'Pizza im Kiez (Beispiel)', cuisine: 'Italienisch', description: 'Tisch ist reserviert, jeder zahlt selbst.', date: inDays(2), time: '19:00', location: 'Berlin Prenzlauer Berg', hostName: 'Noor', maxGuests: 5, guests: ['a', 'b'] },
  { id: 'demo-4', geo: [52.55, 13.359], title: 'Käsespätzle & Salat (Beispiel)', cuisine: 'Deutsch', description: 'Nachtisch darf mitgebracht werden', date: inDays(3), time: '19:30', location: 'Berlin Wedding', hostName: 'Mareike', maxGuests: 4, guests: ['a', 'b', 'c', 'd'] },
  { id: 'demo-5', geo: [53.551, 9.935], title: 'Großes Mezze-Buffet für die ganze Nachbarschaft (Beispiel)', cuisine: 'Mediterran', description: 'Hummus, Baba Ganoush, Falafel, Tabouleh und frisches Fladenbrot aus dem Ofen', date: inDays(5), time: '18:00', location: 'Hamburg Altona', hostName: 'Yasemin', maxGuests: 12, guests: ['a', 'b', 'c', 'd', 'e'] },
  { id: 'demo-7', geo: [53.5510, 9.9350], title: 'Frühstück am Sonntag (Beispiel)', cuisine: 'Deutsch', description: 'Brötchen, Eier, Kaffee', date: inDays(6), time: '10:30', location: 'Hamburg Altona', hostName: 'Yasemin', maxGuests: 6, guests: ['a'] },
  { id: 'demo-6', geo: [50.949, 6.918], title: 'Taco-Abend (Beispiel)', cuisine: 'Mexikanisch', description: '', date: inDays(11), time: '19:00', location: 'Köln Ehrenfeld', hostName: 'Carlos', maxGuests: 6, guests: [] },
] }

// One dinner for the detail page, seen as a given role:
// ?demo&as=guest | pending | host | past | full  (no `as`: a signed-out visitor).
export const DEMO_ME = { uid: 'demo-me', displayName: 'Du (Beispiel)', photoURL: '' }

export function demoDinner(id, role, today = new Date()) {
  const found = demoDinners(today).find((d) => d.id === id)
  if (!found) return null
  const d = { hostId: 'demo-host', ...found }
  if (role === 'guest') { d.guests = [...d.guests.slice(0, 2), DEMO_ME.uid]; d.address = 'Beispielstraße 12, 2. Stock' }
  if (role === 'pending') { d.approvalRequired = true; d.pendingGuests = [DEMO_ME.uid] }
  if (role === 'approval') d.approvalRequired = true
  if (role === 'host') { d.hostId = DEMO_ME.uid; d.hostName = DEMO_ME.displayName; d.approvalRequired = true; d.pendingGuests = ['p1', 'p2'] }
  if (role === 'full') d.guests = Array.from({ length: d.maxGuests }, (_, i) => `g${i}`)
  if (role === 'past') { d.date = inDays(-3); d.guests = [...d.guests.slice(0, 2), DEMO_ME.uid] }
  return d
}

export const demoProfiles = {
  a: { displayName: 'Jonas (Beispiel)' }, b: { displayName: 'Aylin (Beispiel)' }, c: { displayName: 'Tom (Beispiel)' },
  p1: { displayName: 'Sophie (Beispiel)' }, p2: { displayName: 'Malik (Beispiel)' },
}

export const demoRatings = [
  { id: 'r1', userId: 'a', userName: 'Jonas (Beispiel)', stars: 5, comment: 'Sehr herzlich, tolles Essen.' },
  { id: 'r2', userId: 'b', userName: 'Aylin (Beispiel)', stars: 4, comment: '' },
]

export const demoMessages = () => {
  const at = (h, m) => { const d = new Date(); d.setHours(h, m, 0, 0); return { toDate: () => d } }
  return [
    { id: 'm1', userId: 'demo-host', userName: 'Lena (Beispiel)', text: 'Schön, dass ihr kommt! Klingelt bei Lena, 2. Stock.', createdAt: at(10, 12) },
    { id: 'm2', userId: 'a', userName: 'Jonas (Beispiel)', text: 'Ich bringe Rotwein mit.', createdAt: at(10, 40) },
    { id: 'm3', userId: DEMO_ME.uid, userName: DEMO_ME.displayName, text: 'Ich kümmere mich um den Nachtisch.', createdAt: at(11, 5) },
  ]
}

// Running Dinner events in each status, one with a long title.
export const demoEvents = () => {
  base = new Date()
  return {
    events: [
      { id: 'rd-1', title: 'Running Dinner Kreuzberg (Beispiel)', city: 'Berlin', date: inDays(18), eventTime: '18:00', registrationDeadline: inDays(11), status: 'registration', description: 'Drei Gänge in drei Küchen, zum Abschluss treffen sich alle an einem Ort.' },
      { id: 'rd-2', title: 'Großes Running Dinner durch die ganze Kölner Südstadt mit Abschluss am Rhein (Beispiel)', city: 'Köln', date: inDays(25), eventTime: '17:30', registrationDeadline: inDays(20), status: 'registration', description: '' },
      { id: 'rd-3', title: 'Running Dinner Altona (Beispiel)', city: 'Hamburg', date: inDays(4), eventTime: '18:30', registrationDeadline: inDays(-3), status: 'assigned', description: 'Die Teams stehen fest.' },
      { id: 'rd-4', title: 'Running Dinner München (Beispiel)', city: 'München', date: inDays(-40), eventTime: '18:00', registrationDeadline: inDays(-47), status: 'closed', description: '' },
    ],
    teamCounts: { 'rd-1': 7, 'rd-2': 12, 'rd-3': 9, 'rd-4': 6 },
  }
}

export const demoProfile = {
  displayName: 'Mareike (Beispiel)', photoURL: '', city: 'Berlin',
  bio: 'Ich komme aus dem Allgäu und koche am liebsten für viele. Bei mir gibt es große Pfannen, laute Musik und immer Nachtisch.',
  cuisinePreferences: ['Deutsch', 'Mediterran'], instagram: 'mareike_beispiel',
}

export function demoEvent(id, role) {
  const event = { ...(demoEvents().events.find((e) => e.id === id) || demoEvents().events[0]), organizerName: 'Tarek (Beispiel)', organizerId: role === 'organizer' ? DEMO_ME.uid : 'org', courseDuration: 90 }
  const teams = [
    { id: 't1', member1Id: role === 'team' ? DEMO_ME.uid : 'u1', member1Name: role === 'team' ? 'Du' : 'Jonas', member2Name: 'Aylin', assignedCourse: '' },
    { id: 't2', member1Id: 'u2', member1Name: 'Sophie', member2Name: 'Malik', assignedCourse: '' },
    { id: 't3', member1Id: 'u3', member1Name: 'Tom', member2Name: '', assignedCourse: '' },
  ]
  if (event.status === 'assigned') teams.forEach((t, i) => { t.assignedCourse = ['main', 'appetizer', 'dessert'][i] })
  if (role === 'team' && event.status === 'assigned') {
    teams[0].route = [
      { courseNumber: 1, courseKey: 'appetizer', hostTeamId: 't2', hostAddress: 'Beispielweg 4\n22765 Hamburg', time: '18:30' },
      { courseNumber: 2, courseKey: 'main', hostTeamId: 't1', hostAddress: '', time: '20:00' },
      { courseNumber: 3, courseKey: 'dessert', hostTeamId: 't3', hostAddress: 'Musterallee 19\n22767 Hamburg', time: '21:30' },
    ]
  }
  if (role === 'organizer') { event.status = 'registration'; event.registrationDeadline = '2026-12-01' }
  return { event, teams, userTeam: role === 'team' ? teams[0] : null }
}

export const demoDetails = { postalCode: '13353', country: 'DE', geo: [52.54, 13.36], allergies: ['Haselnüsse'], shareAllergies: true }
export const demoNeeds = { a: ['Laktose', 'Erdnüsse'] }
export const demoWishes = [
  { uid: 'p1', time: '20:00', text: 'Ich arbeite bis halb acht. Ginge es auch etwas später?', reply: '' },
  { uid: 'p2', time: '', text: 'Gibt es dort auch etwas Veganes?', reply: 'Ja, zwei Pizzen und mehrere Vorspeisen.' },
]
