# Accessibility report

Target: WCAG 2.2 Level AA. **Manual testing with real assistive technology has not been done yet.** Automated checks catch only part of what matters, so nothing here should be read as a claim of conformance.

## What is built

- Semantic HTML, one `h1` per page, landmarks, a skip link, descriptive button and link names (for example "Book SL Sleeper on Chennai Madurai Day Express").
- Every form field has a visible label; errors are written in plain words, tied to the field with `aria-describedby`, marked `aria-invalid`, summarised in an announcement, and focus moves to the first problem.
- A central announcer (polite and assertive live regions) for results, validation, booking, payment, refund and connection changes. Focus moves to the page heading after navigation and to the step heading in the booking steps.
- Linear booking: choose seats, passenger details, review and confirm, pay, ticket. A countdown for held seats and for Tatkal opening is hidden from screen readers; they hear only a few moments (2 minutes, 1 minute, 30 seconds / 1 hour, 10, 5, 1 minute, 30, 10 seconds).
- Station search is an ARIA combobox with arrow-key selection and a spoken result count.
- Status is always in words (confirmed, awaiting payment, valid, passed, coming up). Colour only adds emphasis.
- Tickets: every detail as text, QR code with a text description, ticket number and booking reference as a manual fallback, copy buttons, optional read-aloud.
- Tracking: a plain-language "where is the train" sentence, last and next station, delay, and a station list with states. The map and the 3D view are optional, controlled by real buttons, and say so when the device cannot draw them.
- Display settings: larger text, high contrast, reduced motion (also follows the system setting), light appearance by default with an optional darker theme, language (English, Tamil, Hindi, with the page `lang` set accordingly), optional spoken announcements and speaking speed.
- Scroll reveals animate headings and body copy line by line, but only with motion. Each line stays in normal reading order and in the accessibility tree; with reduced motion (in-app or system) or without `IntersectionObserver`, the text is shown immediately instead of staying masked.
- Large touch targets (48px and up), clear focus outline, readable fonts.
- Offline notice that says what still works and what needs a connection.
- Contrast ratios of the palette, light and dark, were calculated and are at least 4.5:1 for text and 3:1 for field borders.

## Automated checks (run on every `npm test`)

axe-core scans with no violations (colour contrast is excluded because the test browser cannot compute colours) on: home, sign in, create account, not found, train results, booking details step, booking detail, payment page, ticket, unreserved tickets, tracking, FastPass, dashboard and admin. Keyboard behaviour of the station search, focus movement and error wiring are also tested.

## Not done yet

| Test | Status |
|---|---|
| NVDA with Firefox and Chrome on Windows | Not done |
| JAWS | Not done |
| VoiceOver on macOS and iOS | Not done |
| TalkBack on Android | Not done |
| Keyboard-only run of every journey | Not done |
| Browser zoom to 200 and 400 percent | Not done |
| Windows high-contrast mode | Not done |
| Lighthouse accessibility audit | Not done |
| Review of Tamil and Hindi text by fluent speakers and railway-terminology check | Not done: the wording is a first draft |
| Spoken Tamil and Hindi quality on real devices | Not done: depends on the voices installed |
| The 2D map and 3D tracking view with real WebGL | Checked manually in Chromium on 15 Dec 2026 and 20 Dec 2026: both render, OpenFreeMap street tiles work in light and dark themes, Esri satellite and Minimal views work, "Show the whole route" re-fits the map, and there are no CSP or worker errors. Map keyboard handlers are unit-tested, but a full keyboard-only journey and screen-reader checks with the map are still not done |

## Manual test protocol

Run each journey with the keyboard only, then with a screen reader, and record what happened here.

1. Register and sign in. 2. Search for a train without a mouse. 3. Choose a class and hold seats. 4. Enter passenger details with an error, then fix it. 5. Review the fare. 6. Pay with the sandbox. 7. Read the ticket and use the manual fallback. 8. Read tracking without opening the map. 9. Change accessibility settings and language. 10. Turn off the network and open a saved ticket.

| Date | Tool and browser | Journey | Result | Problems found | Fixed? |
|---|---|---|---|---|---|
| | | | | | |

## Known gaps in the design

- Parts of the interface are still English only (booking steps, admin, FastPass, tracking). Only the main screens are translated.
- Voice commands understand English only.
- The sandbox payment page is RailNova's own; a real gateway's accessibility must be checked and any limits documented rather than hidden.
