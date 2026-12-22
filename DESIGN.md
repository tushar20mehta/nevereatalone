---
name: Never Eat Alone
description: A cookbook opened on the table; the dish fills the left page, the evening's details the right one.
colors:
  paper: "#ffffff"
  ink: "#1b2440"
  ink-soft: "#4a5473"
  blue: "#24408e"
  blue-deep: "#1a3070"
  tint: "#edf1fb"
  yolk: "#ffd05c"
  line: "#c4cbe0"
  field: "#75819f"
  red: "#a8261c"
typography:
  display: { fontFamily: "Alegreya, Georgia, serif", fontSize: "clamp(2.9rem, 5.3vw, 5.2rem)", fontWeight: 700, lineHeight: 0.98, letterSpacing: "-0.02em" }
  title: { fontFamily: "Alegreya, Georgia, serif", fontSize: "1.75rem", fontWeight: 700, lineHeight: 1.1 }
  body: { fontFamily: "'Alegreya Sans', sans-serif", fontSize: "1.06rem", fontWeight: 400, lineHeight: 1.5 }
  label: { fontFamily: "'Alegreya Sans', sans-serif", fontSize: "1.02rem", fontWeight: 700 }
rounded: { control: "3px", card: "4px", plate: "50%" }
---

# Design System: Never Eat Alone

## Overview

**North Star: "Das Kochbuch".** The owner replaced the earlier "Wochenplan" look on 2026-12-22 because it read as a concert poster and not professional; they asked for something more classic, with dishes, where the subject (food and time together) is clear at once, and with scroll animation. They chose this direction from three drafts (`.impeccable/mocks/classic/`). The old look is kept in `.impeccable/archive/wochenplan/`.

The page is a cookbook spread: a large dish on the left page, words on the right. White paper, navy text, one cover blue. The food photographs bring all other colour, so the interface stays quiet. Never: uppercase poster type, neon, thick bars, decorative handwriting, cream paper with terracotta.

## Colour

- **Blue** is the cover and the action: buttons, links, taken plates, one full-width block per page at most.
- **Yolk** marks what is yours or happening now: "Heute", your own plate, open requests, a chosen rating star.
- **Tint** is the quiet fill (chat bubbles, photo placeholders, hover). **Line** divides; a 2px ink rule opens a list. **Field** is the input border (3.9:1 on white).
- **Red** only for errors and destructive text links.

## Type

Alegreya for headings and titles, Alegreya Sans for everything else; self-hosted in `public/fonts`. Sentence case everywhere.

## Photographs

`public/images/dishes` holds one picture per cuisine, `public/images/table` the laid table, the eaten table, people at the table and two people cooking. All are AI-generated (Higgsfield, 2026-12-22), one light and one oak table throughout. They are illustrations, not real dinners or users: every large photo that stands for a dinner or its guests carries "Symbolbild", and the footer says so on every page. Never present them as real guests or testimonials. `dishOf(dinner)` picks the host's own `imageUrl` first, then the cuisine picture, then the table.

## Components

- **Spread** (`.spread`): two equal pages; the left is sticky under the 72px navigation. Used by the homepage, the dinner page, the hosting form, a person's profile (their favourite cuisine on the left), one Running Dinner (arriving at the door on the left, the evening as three timed lines on the right) and the login pages. Below 900px the photo sits on top and every dinner line brings its own dish; from 601 to 900px that dish stands beside the words. Pages that need a login use the same spread (`LoginGate`).
- **Dish stage** (`DishStage`): the next dish is laid over the last one from below (clip-path, 0.85s). On the homepage it follows the line nearest the reading height, or the one hovered or focused; on the hosting form it follows the chosen cuisine. The map takes the same place.
- **Dinner line** (`.line`): day, date and time, then title, host and place, description, plates and the one action.
- **Restaurant dinners** use the same line, card and page as dinners at home. They differ in words, not in colour: "Im Restaurant: …" in bold above the host line, "mit" instead of "bei", address open to all. The form starts with the choice between home and restaurant (`.picks`).
- **Wish** (`Wishes.jsx`): one quiet line under the seats ("Passt die Uhrzeit nicht …? Schreib Noor") that opens a short form in place. The host sees wishes as rows with "Auf 20:00 Uhr verlegen" and "Antworten"; answers sit on tint. Open wishes carry yolk under "Meine Dinner", like open requests.
- **Plates** (`Seats`): one plate per seat, up to twelve. Filled blue is taken, an empty rim is free, yolk is yours. The count is always written beside them.
- **Evening** (`Evening`): the signature scene. The laid table opens to full width, then scrolling runs the clock from 19:30 to 22:50 while the eaten table wipes across.
- **Recipe card** (Stöbern): dish on the left, words on the right, the next card slightly turned beneath. A right swipe asks before it takes the seat.
- **Buttons**: solid blue, or a 1px blue outline; 46px high, 56px for the page's main action; 3px corners.

## The film and the companion

The owner asked on 2026-12-22 for an explainer as the first thing one sees, and for the logo to jump out and explain whatever the mouse is over.

- **Film** (`Film.jsx`) opens the homepage at full height: one evening in four chapters (Aussuchen, Platz nehmen, Hingehen, Zusammen essen). Words, chapter bar and the example dinner card are page content in both languages; only the picture behind them changes. Each chapter takes a silent clip on top of its photo through `clip` in `CHAPTERS`. It plays once and rests on the full table, stops when scrolled away or when a chapter is chosen, has a pause button, stays clear of the cookie notice, and does not start by itself with reduced motion.
- **Companion** (`Guide.jsx`): with a mouse the logo leaves the navigation on a spring, follows the pointer and names the purpose of what is under it (`TOPICS`, texts under `guide.*`). It never takes clicks. Without a mouse, or with reduced motion, it waits bottom right and explains what is in the middle of the screen when tapped. Things whose meaning depends on state carry their own `data-guide`. Escape sends it home until the logo is touched again; the switch (`role="switch"`, An/Aus) sits in the header next to the language, and in the menu and the companion's own bar on phones. The choice is remembered in the browser. It hides behind dialogs and steps aside while scrolling down or typing.

## Motion

Ease-out `cubic-bezier(0.16, 1, 0.3, 1)`. Motion belongs to the food and the table: the dish changes, the evening passes, plates fill. The homepage words arrive once. On phones each dish settles as it scrolls in, and the cooking photo drifts, where scroll timelines are supported. With reduced motion the evening becomes two still photographs with both captions, and nothing wipes or drifts.

## Layout

Page margin 48px (32px below 1180px, 20px below 900px). The first dinner and its action stay inside the first desktop viewport; on phones the join button of a dinner page and of Stöbern does too. Navigation links fold into "Menü" below 1180px. Shadows only on things that lie on the page: the Stöbern card, dialogs, menus, toasts, map marks.

## Without dinners

The usual state today. It gets its own words, not a gap: "Wer kocht als Erstes?", seven cuisines that lead to the form with the cuisine chosen, a closing sentence for hosts, and the blue block turns to people who would rather join (Running Dinner).

## Files

`src/styles/kochbuch.css` holds the world and loads last. `src/styles/world.css` carries the inherited structure of inner pages, `src/index.css` the tokens (legacy names aliased) and older rules. Legal pages are plain text columns of 40em.
