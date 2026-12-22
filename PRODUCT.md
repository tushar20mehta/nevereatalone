# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Three audiences, weighted equally by the owner (confirmed 2026-12-21):

- People new in a city (students, people starting a job) who want to meet others.
- Anyone, of any age, who does not want to eat alone.
- Hobby cooks who like having guests at their table.

The interface language is German first (informal "du"), with English as a second locale.

## Product Purpose

Never Eat Alone lets private people open their own dinner table to others, or suggest a restaurant where others can join them (added 2026-12-22 at the owner's request). A host posts a dinner (date, time, city, cuisine, a fixed number of seats); others find it and take a seat. The primary action on the homepage is **joining a dinner**; hosting is secondary there.

## Positioning

Dinners happen in private homes or, as a second kind, at a restaurant one person suggests; always hosted by ordinary people, with a small fixed number of seats. The host picks place and time first, then people join. It is neither a restaurant booking tool nor an event platform.

## Operating Context

- Guests browse dinners as a list or on a map, or one at a time on the swipe page ("Stöbern"), then join or request to join.
- Hosts create a dinner through a form and manage guests and requests under "Meine Dinner".
- Joined guests see the street address and a group chat for that dinner.
- "Running Dinner": teams register for a city-wide evening of three courses at three homes; an organiser assigns the routes.
- Mostly used on phones, in the evening.

## Capabilities and Constraints

- React + Vite single-page app; Firebase Auth (Google sign-in only), Firestore, Firebase Hosting.
- Routes: `/` (Entdecken), `/stöbern`, `/create` (Hosten), `/my-dinners`, `/dinner/:id`, `/profile`, `/running-dinner`, `/running-dinner/:id`, `/impressum`, `/datenschutz`.
- A dinner's street and postcode are required, stored separately and shown only to the host and confirmed guests. Public is the area and a point rounded to about a kilometre, used for distances and the map.
- `users/{uid}` is readable by everyone signed in: name, photo, city, bio, cuisines, Instagram. Postcode and allergies live in `users/{uid}/private/details`; a host sees a confirmed guest's allergies only if the guest agreed (`dinners/{id}/needs/{uid}`).
- A restaurant dinner (`kind: 'restaurant'`) shows the restaurant's name and address to everyone. Anyone signed in can send its host one wish (another time, a question), read only by the two of them (`dinners/{id}/wishes/{uid}`). The host answers it or moves the dinner, which also writes the new time into the group chat. Allergies are not shared there, because the host does not cook. The app does not book tables or handle payment.
- Running Dinner team addresses, partner e-mails and routes live under each team's `private` documents.
- Hosts can require approval for join requests.
- Cuisine values are stored in German in Firestore (Italienisch, Asiatisch, Deutsch, Mexikanisch, Indisch, Mediterran, Vegetarisch).
- Not built: notifications or emails to hosts and guests, photo upload for dinners (`imageUrl` is never written by the UI), editing a published dinner (except moving a restaurant dinner to a wished time).

## Brand Commitments

- The name "Never Eat Alone".
- The crossed-utensils logo symbol stays (confirmed 2026-12-21).
- Everything else about the look may be replaced: colours, typefaces, layout (confirmed 2026-12-21).
- A finished design must not feel cool and corporate, playful and childish, or upscale and elitist (confirmed 2026-12-21). It should feel like someone's home, not an expensive restaurant.

## Evidence on Hand

- Real copy in `src/i18n/locales/de.json` and `en.json`.
- No real dinner photos, testimonials, user numbers or press. Do not invent any.
- The live database currently holds no upcoming dinners, so the homepage usually shows its empty state.

## Product Principles

1. A seat is the unit: every dinner is a table with a fixed number of places, some taken, some free.
2. Trust before commitment: a guest is going to a stranger's home, so who hosts and who else is coming matters more than the cuisine.
3. Joining comes first; hosting is the invitation that follows.
4. Homely, not exclusive: ordinary kitchens and ordinary people.

## Accessibility & Inclusion

No formal standard set. Working baseline: WCAG AA contrast, full keyboard access, visible focus.
