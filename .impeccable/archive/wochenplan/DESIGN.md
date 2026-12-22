---
name: Never Eat Alone
description: The weekly meal plan pinned up in a shared kitchen; every dinner a line, every seat a box you tick.
colors:
  paper: "#f4d93d"
  ink: "#17150f"
  ink-soft: "#514b1f"
  slip: "#fffdf0"
  marker: "#ff5fa2"
  pen: "#1b3fc4"
  red-pen: "#b3261e"
typography:
  display:
    fontFamily: "Archivo, 'Arial Narrow', Arial, sans-serif"
    fontSize: "clamp(3.4rem, 17.5vw, 10rem)"
    fontWeight: 900
    lineHeight: 0.8
    letterSpacing: "-0.01em"
    fontVariation: "'wdth' 62"
  headline:
    fontFamily: "Archivo, 'Arial Narrow', Arial, sans-serif"
    fontSize: "clamp(2.5rem, 7vw, 4.25rem)"
    fontWeight: 900
    lineHeight: 0.9
    letterSpacing: "0"
    fontVariation: "'wdth' 66"
  weekday:
    fontFamily: "Archivo, 'Arial Narrow', Arial, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 900
    lineHeight: 1
    fontVariation: "'wdth' 66"
  title:
    fontFamily: "Archivo, Arial, Helvetica, sans-serif"
    fontSize: "1.28rem"
    fontWeight: 800
    lineHeight: 1.2
  lead:
    fontFamily: "Archivo, Arial, Helvetica, sans-serif"
    fontSize: "clamp(1.15rem, 2vw, 1.55rem)"
    fontWeight: 620
    lineHeight: 1.35
  body:
    fontFamily: "Archivo, Arial, Helvetica, sans-serif"
    fontSize: "1rem"
    fontWeight: 450
    fontFeature: "'tnum'"
  label:
    fontFamily: "Archivo, Arial, Helvetica, sans-serif"
    fontSize: "0.78rem"
    fontWeight: 800
    letterSpacing: "0.08em"
  pen:
    fontFamily: "Kalam, 'Bradley Hand', cursive"
    fontSize: "1.3rem"
    fontWeight: 700
    lineHeight: 1.2
rounded:
  none: "0"
spacing:
  seat-gap: "6px"
  row-pad: "12px"
  col-gap: "16px"
  gutter: "24px"
  page-bottom: "72px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "9px 18px"
  button-primary-hover:
    backgroundColor: "{colors.marker}"
    textColor: "{colors.ink}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "9px 18px"
  button-outline-hover:
    backgroundColor: "{colors.marker}"
    textColor: "{colors.ink}"
  form-input:
    backgroundColor: "{colors.slip}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    height: "48px"
  plan-field:
    backgroundColor: "transparent"
    textColor: "{colors.pen}"
    typography: "{typography.pen}"
    rounded: "{rounded.none}"
    height: "44px"
  nav-link:
    textColor: "{colors.ink}"
    padding: "2px 5px"
  nav-link-active:
    backgroundColor: "{colors.marker}"
    textColor: "{colors.ink}"
  slip:
    backgroundColor: "{colors.slip}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
  seat-box:
    backgroundColor: "transparent"
    rounded: "{rounded.none}"
    size: "26px"
  tick-box:
    backgroundColor: "{colors.slip}"
    rounded: "{rounded.none}"
    size: "26px"
  button-login:
    backgroundColor: "{colors.slip}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "14px"
  page-status:
    textColor: "{colors.ink}"
    padding: "28px 24px"
  page-status-error:
    textColor: "{colors.red-pen}"
---

# Design System: Never Eat Alone

## Overview

**Creative North Star: "The Kitchen Speiseplan"**

The app is the weekly meal plan pinned up in a shared kitchen: one sheet of canary-yellow copy paper, printed in near-black ink, then marked by hand. Every day is a line, every dinner an entry, every seat a box you tick. Nothing floats; there are no cards over a hero, no photographs, no rounded corners and no shadows. The sheet runs edge to edge and carries a faint photocopy grain (a 1px ink dot at 4.5% on a 5px grid).

Two hands made the page. The printer set everything in Archivo: compressed and black for the title and the weekdays, normal width for reading. A person then went over it with two tools: a pink highlighter for what is actionable or current, and a blue ballpoint for crosses in taken seats and ticked boxes, the ring around the free one, a margin note, the word "Voll" on a full dinner, and whatever the visitor types into the plan's own search line. The system rejects cool and corporate, playful and childish, and upscale and elitist; it should read as ordinary people's kitchens.

The homepage, the dinner page, Stöbern, Running Dinner's list and Meine Dinner are composed in this world: each is the plan seen from a different distance (the whole sheet, one line read up close, one slip at a time, the visitor's own lines). Hosten, the Running Dinner detail, the profile and the legal pages are still re-skinned rather than recomposed: their legacy rules in `src/index.css` resolve through aliased tokens, and `src/styles/world.css` overrides the shell, forms, slips and empty states. Every page hangs from the same left sheet margin, and its title or back link starts the same distance under the header rule (28px; 18px below 1020px).

**Key Characteristics:**
- One drenched yellow sheet; ink rules (3px and 1.5px) do all the dividing.
- Square corners and zero shadows everywhere surfaces are concerned.
- Colour is rationed: pink means "act here" or "now", blue means "a hand wrote this".
- State is a mark (a cross, a ring, a stroke of marker), never a change of hue alone.
- Compressed black Archivo for titles and weekdays; Kalam only where a pen touched the page.
- Motion is the tool in use: the marker sweeps, the pen draws.

## Colors

A printed sheet plus two writing tools: one paper, one ink, one highlighter, one ballpoint.

### Primary
- **Copy-Paper Yellow** (`paper`): the page itself, edge to edge, including the navbar and footer. Also the text colour on solid ink buttons.
- **Printer's Ink** (`ink`): all type, all rules, all borders, solid buttons. `--color-primary` now points here.

### Secondary
- **Highlighter Pink** (`marker`): a stroke behind words, never a filled panel. Marks the active nav item, the emphasised half of the hook line, today's weekday, hover and focus sweeps on links, hovered buttons and menu rows, and text selection.

### Tertiary
- **Ballpoint Blue** (`pen`): seat crosses, the cross in a ticked box, the ring and drawn arrow at the first free seat, handwritten notes ("dein Platz", "noch 7 frei", "Voll", the blank-week note), text typed into the plan's search and cuisine fields, and the focus outline.
- **Correction Red** (`red-pen`): required-field asterisks, error toasts, the failed-load line, the hover of destructive buttons (log out, delete avatar), and the text of destructive links at rest ("Löschen", "Entfernen" on Meine Dinner, underlined). Kept apart from pink so joining and removing never share a colour.

### Neutral
- **Note-Slip White** (`slip`): the fill of form fields, tick boxes, menus, modals, toasts, the cookie notice and legacy cards; paper laid on paper.
- **Faded Ink** (`ink-soft`): secondary text (dates, hints, empty-day lines, placeholders) and the weekday of a day with no entry.

### Named Rules
**The Two Tools Rule.** Pink is the highlighter and blue is the ballpoint; neither is a brand colour. Pink appears only where something can be done or is current. Blue appears only where a hand marked the sheet or the visitor is writing on it.

**The Alias Rule.** The legacy names (`--color-primary`, `--color-primary-bg`, `--color-text`, `--color-text-light`, `--color-bg`, `--color-white`, `--color-border`, `--radius-*`, `--shadow-*`) survive only as aliases onto `--paper`, `--ink`, `--ink-soft`, `--slip` and `--marker`, with every radius `0` and every shadow `none`. New rules use the world tokens directly; the aliases exist so old rules inherit the world, not as a second palette.

## Typography

**Display Font:** Archivo (self-hosted variable, weight 100 to 900, width 62% to 125%), with Arial Narrow and Arial as fallbacks.
**Body Font:** Archivo at normal width, with Arial and Helvetica as fallbacks.
**Pen Font:** Kalam 400 and 700 (self-hosted), with Bradley Hand as fallback.

**Character:** One grotesque doing two jobs through its width axis: squeezed to a poster shout for the plan title and weekdays, relaxed to an ordinary reading face for everything else. Kalam is the only other voice and it is a person's, not the printer's.

### Hierarchy
- **Display** (900, width 62%, clamp(3.4rem, 17.5vw, 10rem), line-height 0.8, uppercase): the plan title on the homepage only.
- **Headline** (900, width 66%, clamp(2.5rem, 7vw, 4.25rem), line-height 0.9, uppercase): page titles on inner pages. Secondary headings use the same voice at clamp(1.35rem, 3vw, 1.8rem); the calendar-week figure sits at width 70%, the wordmark at 78%.
- **Weekday** (900, width 66%, 2.75rem desktop, clamp(3.2rem, 16vw, 5rem) below 1020px, uppercase): the day names down the plan; one giant weekday per phone screenful.
- **Title** (800, normal width, 1.28rem, line-height 1.2): a dinner's name on its row. `h3` and `h4` share this voice.
- **Lead** (620, clamp(1.15rem, 2vw, 1.55rem), line-height 1.35, max 80ch): the hook line under the plan title.
- **Body** (450, 1rem, tabular figures): reading text; times set at 800 and 1.15rem, the host line at 1.05rem with the name at 750, meta at 0.95rem and weight 500, clamped to two lines (three below 1020px).
- **Label** (800, 0.78rem, 0.08em tracking, uppercase): the plan's column heads and the labels over its two fields. Inner-page form labels are 800 at 0.95rem in sentence case.
- **Pen** (Kalam, 1.3rem for the visitor's own input on the plan; 700 for notes): "dein Platz" at 1.6rem rotated -3 degrees, "Voll" at 1.7rem rotated -4 degrees, the free-seat count at 1.2rem, the blank-week note at clamp(1.3rem, 2.4vw, 1.6rem) rotated -1.2 degrees.

### Named Rules
**The Pen Is a Person Rule.** Kalam is set only where a hand would have written: a margin note, "dein Platz", a count of free seats, "Voll", the text a visitor types on the plan. It is never used for headings, buttons, navigation or body copy.

**The Width Axis Rule.** Hierarchy comes from Archivo's width and weight, not from a second display family. Uppercase belongs to the compressed cuts and the small tracked label; reading text stays sentence case at normal width.

## Layout

A single column on the sheet, 1368px at most including 24px side gutters (1320px of content on a 1440px screen). The navbar is fixed at 72px with a 3px ink rule inset to the gutters; the footer opens with the same rule.

The plan is a ruled table, not a grid of cards. On desktop each day is a row of `112px | 1fr`, and each entry inside it is `76px | 1.6fr | 1fr | 210px | 160px` (time, what, host and place, seats, action) with a 16px column gap. The host cell is two lines, name over place; below 1020px they run on one line with a middle dot. Days are divided by a 1.5px ink rule, entries within a day by a 1.5px dashed rule, the column heads by a 2px rule, the sheet top by a 3px rule.

Below 1020px the column heads disappear and each day stacks: giant weekday with its date on one baseline, then entries as `72px | 1fr` (time beside name and host), seats on their own line, a full-width action below. The filter tools collapse behind one underlined toggle. A blank week drops the search, filter and view band altogether at every width. Between 641px and 1020px an entry keeps a 210px right-hand column for its seats and its action, as on the full sheet. Below 1180px the nav links move into a bordered "Menü" button and the wordmark drops to the mark alone (signed in, the user's name gives way first, below 1340px); below 480px the login button moves into the menu.

Inner pages keep their legacy internals and breakpoints (768px, 640px, 600px, 480px) but every page container is the sheet's width with the same 24px gutters, so titles, forms, status lines and empty states all start at the plan's left margin. Their content is held to a reading column from that margin: 720px for forms, detail, profile and legal pages, 560px for empty states, 480px for the Stöbern stack. Interactive targets hold a 44px minimum height (48px for form fields).

## Elevation & Depth

Flat. There are no shadows anywhere: `--shadow-sm`, `--shadow-md` and `--shadow-lg` all resolve to `none`, and menus, modals, toasts and the cookie notice state `box-shadow: none` explicitly. Hover never lifts.

Depth is paper on paper: a white slip with a 3px ink border laid on the yellow sheet. Overlays dim the sheet with ink (25% behind the mobile menu, 55% behind modals).

### Named Rules
**The Flat Sheet Rule.** Nothing casts a shadow and nothing rises on hover. A surface is separated by an ink border and the slip fill, or it is not a separate surface.

## Shapes

Square. Every radius token is `0`; buttons, fields, menus, modals, cards, the logo box and the seat boxes all have hard corners. Ink borders come in three weights: 3px for structure and controls, 2.5px for seat boxes, form fields and avatars, 1.5px for dividing rows (dashed between entries of the same day).

The only curves in the world are drawn by hand (the pen crosses, the ring and the arrow, as SVG strokes with round caps) or belong to a person (avatar images, which stay circular through legacy rules).

## Components

### Buttons
Square ink-bordered blocks; the highlighter goes over them when touched. Solid ink is rationed to the one primary action on the sheet.
- **Shape:** square, 3px ink border, 9px 18px padding, weight 800 at 1rem. Form submits are 14px tall padding at 1.1rem and full width.
- **Primary:** ink fill, paper text. Hover: marker fill, ink text (0.15s). Used for "Platz nehmen" on a row, "Dinner hosten" beside the blank-week note, and form submits.
- **Outline:** transparent with ink border and text. Hover: marker fill. Used for the header "Anmelden", both cookie-notice choices (equal weight), and "Neu laden" on a failed load.
- **Login:** slip fill with the 3px ink border and 14px padding, full width inside the login slip, carrying the provider's mark.
- **Focus:** 3px pen-blue outline, 2px offset (shared by every interactive element).
- **Disabled:** 45% opacity, not-allowed cursor.
- **Destructive hover** (log out, delete avatar): red-pen fill, paper text.

### Highlighter (signature)
A stroke of marker behind words: a gradient band from 14% to 90% of the line height, cloned across line breaks. Static on `mark` and `.hl`; on `.sweep` it grows from 0 to 100% width in 0.28s on hover, focus and for the active item. Used on nav and footer links, dinner names and the plan/map switch.

### Seats (signature)
A dinner's capacity as a row of tick boxes (26px, 2.5px ink border, 6px gap), at most six shown. Taken seats carry a ballpoint cross that draws itself, stroke by stroke and box by box; there are four hand-drawn variants in rotation, each overshooting the box, so no two neighbours match. When a dinner has more seats than boxes, one box is kept free while any seat is free and the number is written after the boxes in pen ("noch 7 frei"). Exactly one free seat on the page, the first a visitor could take, is circled in pen with "dein Platz" written beneath (1.6rem; 1.35rem below 1020px so it stays inside the sheet margin) and a drawn arrow pointing up at the box; from the fourth box on, the note is set right-aligned under the ring with the arrow after the words. On desktop the note is pulled 18px down into the row's padding, toward the rule. The whole group is one image with a text label for assistive technology.

### Plan Row
A day line with a compressed weekday and small date at the left and its entries to the right. Today is marked at every breakpoint by one opaque stroke of marker over the weekday word (20% to 88% of its height); the row itself is not tinted, and today's weekday stays ink even when the day is empty. An entry is time, name with up to two lines of description, the host's name over the place, the seats, and the action. A day without entries greys its weekday to faded ink and asks, with an underlined link (3px underline), whether the visitor will cook. A full dinner shows "Voll" written in pen in place of the button. The calendar-week figure above the plan names both weeks ("KW 52/1") when the seven days cross a week boundary.

### Dinner Page ("Zettel")
One line of the plan, taken down and read up close (`.zettel` in `src/pages/DinnerDetail.jsx`). The day stands first in the weekday voice (long form, with the highlighter stroke when it is today), date and time beside it; the title follows as the page headline, up to clamp(2.6rem, 6.6vw, 6rem). Under a 3px rule sits the seats line: the label, the boxes at 34px (plan-sized 26px and at most eight when a dinner has more than six seats), the count in words, and the single action at the right edge. State is written, not coloured: a free seat is circled ("dein Platz"), the visitor's own cross is circled ("das bist du"), a request is circled ("angefragt") with a sentence saying whose answer it waits for, a full dinner gets "Voll" in pen, a host reads "Du kochst.", a past dinner "Schon gewesen.". Facts follow as ruled rows under the plan's own column labels (148px label column). The street address is shown only to the host and confirmed guests; everyone else reads that fact in a hint. Requests, guests and ratings are ruled lists without boxes; the group chat is a slip.

### Sheet Row
Running Dinner events and the visitor's own dinners are lines on a sheet too (`.rd-row`, `.my-row`): `148px | 1fr | auto`, weekday in the weekday voice with the full date under it, a title link swept by the marker, then status or seats at the right. What is over is written in pen and its weekday steps back to soft ink. On Meine Dinner, open requests on a hosted dinner are marked with the highlighter ("2 Anfragen offen"); tabs are words, and the chosen one carries the marker stroke.

### Stöbern Deck
One slip at a time: a plan entry torn off the sheet, not a photo card. Weekday in the weekday voice (with the highlighter stroke when it is today), date and time under it, then the title as a link to the dinner page, "bei Lena · Berlin Kreuzberg", cuisine in words, and the seat boxes with the ring on the first free one. A host photo appears only when one exists (72px, ink border); there is no placeholder panel, no corner badge and no icon row. The next slip lies underneath as blank paper, turned 1.4° about its bottom-left corner so its edge peeks unevenly to the right and below; it is a second sheet, not a shadow. The three choices are worded buttons under the slip ("Weiter", "Merken", "Platz nehmen" or "Platz anfragen"); swiping left or up does the same as "Weiter" or "Merken". A swipe to the right never joins on its own: the buttons give way to one question ("Platz bei Lena nehmen?" with day and time under it) and two answers, "Ja, Platz nehmen" (or "Ja, anfragen") and "Doch nicht". The button "Platz nehmen" is deliberate and joins directly, as on the dinner page. Long descriptions open with a worded "Mehr lesen" button. Full dinners are not dealt.

### Ratings
A rating someone gave is written in pen ("4 von 5", "4,5 von 5"). Only the input uses five marks, outlined in ink and filled with ink when chosen. The highlighter never touches a rating.

### Map
The map is printed on the same sheet: tiles are greyscaled and multiplied onto the paper colour by an inline SVG filter (`#map-on-paper`), framed by a 3px rule, with square ink-bordered controls and the attribution in ink on paper. A dinner is marked by a seat box (36px, ink border, slip fill, no shadow) with its weekday in the weekday voice; a full dinner's box is crossed in pen instead. Marks that would overlap at the current zoom are drawn as one solid ink box with their number in paper yellow: clicking it goes closer when the dinners are in different places, and opens a slip listing them when they share one address.

### Tick Box
The plan's seat box as a checkbox: 26px, 2.5px ink border, slip fill, square. Checked, it is crossed in ballpoint (a two-stroke cross that overshoots the box). Used for the consent on the login slip and the approval option on the host form, with its label beside it. Focus is the shared pen-blue outline. A switch is never used for a yes-or-no.

### Page Status
Loading and failure are said in words on the sheet, at the sheet's left margin (1.1rem, weight 650, 28px vertical padding). Loading is one line with `role="status"`. A failed load is one line in red-pen with an outline "Neu laden" button beside it, `role="alert"`. No ring spinner.

### Inputs
- **Plan fields** (search, cuisine): no box; a 3px ink underline, a small uppercase label above, and the value written in Kalam in pen blue, 44px tall.
- **Form fields** (inner pages): slip-white box, 2.5px ink border, 48px tall, 1.05rem at weight 500; hints in faded ink at 0.88rem; required marks in red-pen.
- **Focus:** the shared 3px pen-blue outline; the border stays ink.

### Navigation
Text links at weight 650 on the paper, above the 3px rule. The active and hovered item is highlighted, not underlined or recoloured. The logo is the crossed-utensils symbol in a 38px square ink box beside the compressed uppercase wordmark. Language switch and mobile menu are bordered ink buttons that turn marker on hover; their dropdowns are slips whose rows fill with marker on hover and when active.

### Slips
Anything that used to be a floating card (dinner cards, managed-dinner cards, Running Dinner cards, the Stöbern card, modals, toasts, the cookie notice): slip-white fill, 3px ink border, square, no shadow. Hover brightens the fill to pure white and does not move.

### Empty States
Left-aligned at the sheet margin, content max 560px: a 60px square ink-bordered icon box, a compressed uppercase heading, then body text. On the homepage the empty week is the plan itself: the search, filter and view band is gone, one pen note with a "Dinner hosten" button sits above the sheet, and each day keeps only its "Kochst du?" link.

## Do's and Don'ts

### Do:
- **Do** drench the page in `paper` edge to edge and divide with ink rules (3px structural, 1.5px between rows, dashed within a day).
- **Do** use `marker` only for what is actionable or current, and always as a stroke behind words or a hover fill on a control.
- **Do** use `pen` only for hand marks, the visitor's writing on the plan, and the focus outline.
- **Do** show state with a mark or a word (a cross, a ring, "Voll"), so it survives without colour.
- **Do** mark today with one stroke of `marker` over the weekday word, the same at every breakpoint.
- **Do** say loading and failure in words at the sheet margin, and give a failed load a way to try again.
- **Do** start every page from the same left sheet margin (24px gutter inside the 1368px sheet).
- **Do** keep solid ink for the primary action on the sheet; header, notice and retry buttons are outline.
- **Do** write new rules against `--paper`, `--ink`, `--ink-soft`, `--slip`, `--marker`, `--pen`, `--red-pen`, `--rule` and `--rule-thin`.
- **Do** keep interactive targets at 44px or taller and the focus outline at 3px pen blue with 2px offset.
- **Do** give every new animation a `prefers-reduced-motion` branch that shows the finished mark.
- **Do** keep the crossed-utensils symbol and the name.

### Don't:
- **Don't** add rounded corners or shadows to any surface; every radius token is `0` and every shadow token is `none`.
- **Don't** lift, scale or translate on hover; touched things get highlighted.
- **Don't** set headings, buttons, navigation or body copy in Kalam.
- **Don't** use pink for decoration, large filled panels, tinted rows or disabled states, or blue for links and buttons.
- **Don't** use a ring spinner or a round toggle switch; status is a sentence and a choice is a tick box.
- **Don't** stand in for a drawn mark with a typed glyph; arrows and crosses are pen strokes.
- **Don't** put joining and removing in the same colour; destructive hovers and destructive text links are `red-pen`.
- **Don't** introduce a second display family, gradient text, photo-card grids over a hero, or invented photos, testimonials and numbers.
- **Don't** treat the legacy `--color-*` aliases as tokens for new work.
- **Don't** make it cool and corporate, playful and childish, or upscale and elitist.
