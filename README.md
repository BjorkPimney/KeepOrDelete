# KeepOrDelete

Swipe through your iPhone photos: **right to keep, left to delete**. Nothing is deleted while you swipe. Photos you swipe left go into a trash queue, and when you're ready you review the queue and delete the whole batch with a single iOS confirmation.

Built with Expo SDK 58, React Native, TypeScript, Expo Router and Reanimated. It runs in the free **Expo Go** app on your iPhone, so you don't need a Mac or an Apple Developer account.

## Run it (Windows)

You need **Node.js 22.13 or newer** (LTS), and the **Expo Go** app on your iPhone (it must list SDK 58 under Settings).

```powershell
cd keep-or-delete
npm run setup      # installs Expo and the matching version of every library (needs internet)
npm run check      # typecheck + 34 unit tests
npm start          # prints a QR code
```

Scan the QR code with the iPhone **Camera** app, and it opens in Expo Go. If the phone can't connect, for example on campus Wi-Fi, use `npm run start:tunnel` instead.

`npm run setup` runs `expo install`, which picks the library versions that match SDK 58. If Expo ever warns about mismatched versions, run `npm run align`.

### Testing safely

Deleted photos go to **Recently Deleted** for 30 days, so mistakes can be undone. For your first test of **Delete**, use **Clean → By month** and pick an old month with a few throwaway photos.

## How to use it

| Action | How |
| --- | --- |
| Keep | Swipe right (green **KEEP** stamp) |
| Mark for deletion | Swipe left (red **DELETE** stamp) |
| Undo | ↶ at top left (walks back up to 50 swipes) |
| Clean a smaller slice | Tap the title: Everything, Screenshots, Videos, or a month |
| Review and delete | Trash count at top right. Tap a photo to rescue it, then **Delete N photos** |
| Stats | Clean → More → Stats (storage freed, kept vs deleted) |
| See kept photos again | Clean → More → Show kept photos again |

Your progress (keeps, the trash and stats) is saved on the phone and survives closing the app.

## How it's built

```
app/                      Screens (Expo Router: one file = one screen)
  _layout.tsx             Root: gestures, session state, dark stack navigator
  index.tsx               Swipe deck + header (undo, filter, trash)
  review.tsx              Trash grid, restore, batch delete
  filters.tsx             What to clean, stats link, reset
  stats.tsx               Lifetime totals
src/core/                 Pure TypeScript, no React/Expo: all the rules
  types.ts                Photo, Decision, Filter, SessionState
  session.ts              Reducer: paging, decide, undo, restore, delete, filters
  persistence.ts          Versioned save format with validation
  filters.ts              Filter -> library query, month math, labels
  format.ts               Bytes, dates, durations
  __tests__/              node:test unit tests (34)
src/media/library.ts      The only file that touches the photo library
src/state/SessionProvider Side effects: load/save, paging, delete flow
src/ui/                   Theme tokens, SwipeDeck, PhotoCard, Button, Message
assets/                   Icon and splash (SVG sources + PNGs)
```

Key ideas, each explained in comments in the code:

- **Reducer pattern.** Every state change is a pure function `(state, action) => newState` in `session.ts`. Screens only dispatch actions, so every rule can be tested without a phone.
- **Derived queue.** The swipe queue is the loaded photos minus the ones already decided. Undo simply removes a decision, and the photo reappears at the front.
- **Undo is a stack** capped at 50 entries: push on each swipe, pop on undo.
- **UI-thread animation.** The card follows your finger through Reanimated shared values, and the swipe is only recorded *after* the fly-off animation finishes.
- **Batch delete.** One `deleteAssetsAsync` call means one iOS prompt for the whole batch. Sizes are measured first, so the app can report the storage it freed.
- **Defensive persistence.** Saved data carries a version number, and each field is checked when it loads. Corrupt entries are dropped, and the app never crashes on bad saved data.

## Commit messages

Each commit follows the template in `.gitmessage`. To use it yourself:

```powershell
git config commit.template .gitmessage
```

```
<type>(<scope>): <imperative summary, ≤ 50 chars>

Why: <the problem or goal>
What:
- <key change>
Test: <how it was verified>

Milestone #<n>: <item>
Assisted-by: Claude Opus 5.5
```

Types: `feat`, `fix`, `test`, `refactor`, `style`, `docs`, `chore`. Scopes: `core`, `swipe`, `review`, `stats`, `filters`, `media`, `ui`, `app`.

## Known limitations

- **Expo Go shows its own icon.** The custom icon and splash only appear in a standalone or development build.
- **Limited photo access.** If you allowed only *some* photos, a banner lets you pick more. Switch the filter once afterwards to reload the deck.
- **Photos deleted outside the app.** If a photo in your trash was already deleted in the Photos app, iOS may refuse the batch. Tap that photo in Review to remove it from the trash, then try again.
- **iCloud-only photos** aren't downloaded just to measure their size, so "storage freed" can undercount. The result screen tells you how many photos it couldn't measure.
- **Large batches.** Deleting hundreds of photos at once can take several seconds while sizes are measured.

## First on-device check

The core logic is unit-tested. The screens were written against the SDK 58 APIs, but they haven't been run on a phone yet. On your first run, check:

- [ ] Permission prompt appears; "Allow photo access" works
- [ ] Cards load newest first; dragging tilts the card and shows the stamps
- [ ] A short drag springs back; a long drag or flick commits
- [ ] Undo brings the last photo back to the front
- [ ] Review shows trashed photos; tapping one rescues it
- [ ] Delete shows one iOS prompt; "Don't Allow" leaves the trash intact
- [ ] Stats show storage freed after a delete
- [ ] Close and reopen the app; progress and trash are still there
- [ ] Each filter (Screenshots, Videos, a month) loads the right photos
