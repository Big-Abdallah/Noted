# Noted: UX/UI Review and Fix Brief

**Scope:** Login, Register, Verify Email, Forgot/Reset Password, Notes list, Archive, Note Detail (editor), Trash, Settings, 404, plus the global layout.
**Method:** static code review only. Verify visually after fixing.

## P0: Fix first

1. **No RTL/Arabic support in notes.** `dir="auto"` exists only in the print view. Add `dir="auto"` to the title input, content textarea, tag input and search input in `NoteDetailPage` and `NotesPage`. Also add it to the card title and excerpt in `NotesPage` and the title in `TrashPage`. Otherwise Arabic notes are left-aligned with broken punctuation. Also consider `text-start` instead of `text-left`.
2. **Fonts are never loaded.** `Manrope` is referenced in many places, but `index.html` has no font link and the built CSS has 0 `@font-face`. `Aptos` exists only on Windows. Self-host the fonts via `@fontsource` (Manrope, plus an Arabic-capable font such as IBM Plex Sans Arabic or Noto Sans Arabic) and set a proper fallback stack.
3. **Note content is rendered in the muted color.** The textarea in `NoteDetailPage` uses `text-muted`, the same color as the placeholder. Users can't tell typed text from the placeholder, and readability suffers. Use `text-text`.
4. **Tiny text and tiny tap targets.** Font sizes of 9 to 12px are used for nav, buttons, dates, tags and footer. The "text" and "delete" Button variants are `min-h-0 py-[5px]`, about 27px tall. This affects Archive, Move to Trash, Revoke, Restore, Sign out and the nav links. Set a minimum of 13 to 14px for body and control text, and a 40 to 44px touch target on mobile. Add padding to the nav links.
5. **Native `window.confirm` dialogs (6 places).** These are in NoteDetail (delete, leave page), Trash (delete one, empty), and Settings (delete account, log out others). Replace them with one accessible `<ConfirmDialog>` component (focus trap, Esc, a clear destructive button label). For recoverable actions (move to Trash, archive) use no confirmation and show an **Undo toast** instead.
6. **No global feedback system.** Add a toast/snackbar component with `aria-live` for: archived, moved to trash, restored, saved, copied, error. Currently archive removes the card silently and restore gives no feedback.
7. **Developer text shown to end users.** `LoginPage` shows "Add your Google OAuth client ID, secret, and callback URL…" for `google_not_configured`. Show "Google sign-in is unavailable right now. Please use email." and log the details server-side.
8. **Rate-limit errors are generic.** A 429 returns plain text, so the user sees "The request could not be completed." Return JSON `{error}` from `rateLimiters.js` with a message like "Too many attempts. Try again in X minutes.", and show it.

## P1: High impact

### Auth screens
- **Register asks for too much.** Age (18+) and phone are mandatory, which is heavy friction for a notes app. Google sign-ups don't have them, so the data model is inconsistent. Make them optional or remove them, or move them to Settings.
- **Name limit of 3 to 20 characters** rejects many real names. Raise the max (for example 60).
- **Password rules are invisible until you fail.** The placeholder says only "At least 10 characters" but the rules need upper, lower, digit and one of `@$!%*?&`. Add a live checklist or strength meter under the field. Accept any non-alphanumeric character as "special".
- **Validation fires on the first keystroke** (`mode: 'all'`), so "Invalid email format" shows while typing. Use `mode: 'onTouched'` with `reValidateMode: 'onChange'`.
- **Verify Email:** add a resend cooldown countdown (the server enforces 60 seconds); auto-submit when the 6th digit is entered; show the email as read-only text with a "Change email" link.
- **Reset Password:** same read-only email treatment, and add a "Back to sign in" link.
- **Mobile auth layout:** the hero block sits above the form, pushing it below the fold. On <=640px, show only the logo and a short title, then the form immediately.
- **Clear the `?error=` query** after showing the Google error.
- **Hero copy is repeated on every auth screen.** Keep it on Login and Register only.

### Global layout (`AppLayout`)
- **No active state in the nav.** Use `NavLink` with `aria-current="page"` and a visible active style.
- **Settings is hidden:** it is just the user's name as plain text. Replace it with a user menu (avatar or initials) containing Settings, Theme and Sign out.
- **Theme appears twice** (header `<select>` and Settings). Keep one compact toggle, or only the one in Settings. In Settings, use a segmented control (System / Light / Dark) instead of a `<select>`.
- **Mobile header** wraps badly with the logo, 3 links, theme select, name and sign out. Use a bottom tab bar or a hamburger menu.
- **Static `<title>`:** set `document.title` per route ("Notes · Noted") and move focus to the page `<h1>` on route change. Add a skip-to-content link.
- **Remove the decorative footer text** ("Made for the thoughts worth keeping").
- **404 page** sits outside `AppLayout`. For signed-in users show the nav, or offer a "Back to notes" link.

### Notes list (`NotesPage`)
- **Page header is bloated.** There is an h1 plus subtitle, then a second h2 plus subtitle ("Your notes / Little ideas..."), with about 70px of top padding. Cards start roughly 400px down. Remove the duplicate heading and halve the spacing.
- **Card colors are index-based** (`defaultColorClasses[index % 4]`), so a note's color changes when the list is filtered, archived or paginated. Make color stable (derive it from the note id), or use one default color.
- **"New note" creates a server note immediately** titled "Untitled note". Abandoned empty drafts pile up. Either create on first edit, or auto-delete empty untitled notes when the user leaves. Select all the title text on focus so typing replaces it.
- **Pinned notes** are only marked by a tiny diamond glyph. Add a "Pinned" section header, and a pin icon on the card.
- **Card actions:** only Archive is available. Add a "..." menu (Pin, Archive, Move to Trash, Color).
- **Tag filter as a `<select>`** is poor with many tags. Use horizontally scrollable chips.
- **Add a sort control** (updated, created, title).
- **Error state has no Retry button**, and the error is shown twice (FormError plus the empty state).
- **Empty search state:** add a "Clear filters" button.
- **Icons are text glyphs** (plus, arrow, diamond, asterisk, recycle, chevron, magnifier, x). They render differently across fonts and platforms. Use `lucide-react`, which is already installed.
- **Search input:** wrap it in `role="search"`, show the result count, and optionally highlight matches.

### Note editor (`NoteDetailPage`)
- **Autosave and a manual "Save note" button coexist**, which is confusing. Pick one: autosave with a status indicator, and remove the Save button (keep Ctrl/Cmd+S).
- **Archive and Trash buttons become disabled while dirty** with no explanation. Flush the pending save first (await it), then run the action.
- **Leave-page `confirm` is unnecessary** with autosave. Flush the save on navigation, and only warn if the save failed.
- **"Download PDF" actually opens the print dialog.** Rename it "Print / Save as PDF".
- **Toolbar is crowded** (status, Export, Archive, Trash, Save). Group secondary actions into a "..." menu and keep the status plus one primary action visible.
- **Export menu is `role="menu"` without arrow-key navigation or focus management.** Add it, or drop the role and use a simple popover.
- **Color picker** lists names only. Show swatches.
- **"Last edited"** shows the date only. Add the time.
- **Native `required` on the title** shows the browser bubble on top of the zod errors. Remove it.
- **Tag editor:** support Backspace to delete the last tag, and keep the suggestion popup from covering the text.
- **Not-found vs load-error** are the same screen. Distinguish a missing note from a network failure, and add a Retry button.
- **Future (planned markdown):** reserve space for an Edit/Preview toggle.

### Trash (`TrashPage`)
- Titles aren't clickable and there is no content preview, so users can't tell which note is which. Show an excerpt and the deleted date.
- Use a skeleton instead of plain "Loading Trash...".
- Add a toast after Restore with a link to open the note.
- Route "Empty trash" through the new confirm dialog (see P0 #5).

### Settings (`SettingsPage`)
- Six stacked sections with no navigation. Add tabs or a side nav (Profile, Appearance, Security, Danger zone).
- Name is read-only. Add an edit option.
- For Google users (`hasPassword === false`), show "Signed in with Google" and an option to set a password.
- The sessions list shows the raw device string and IP. Parse the user-agent into "Chrome on Windows" plus approximate location, and put the "Revoke" button in a consistent place.
- Delete account currently needs a confirm dialog plus a password. Use a single modal with the password or "DELETE" field.

## P2: Polish

- Replace the spinner-only `LoadingScreen` with a skeleton of the app shell.
- Add keyboard shortcuts (N = new note, / = focus search, Ctrl+S).
- Verify the card hover lift respects `prefers-reduced-motion`.
- Verify contrast for `text-muted` on tinted note cards at 10 to 12px, in both light and dark.
- Standardize the Button variants: `wide` has `justify-between` with an arrow, which looks odd for a single label. Center it.
- Add an `aria-live` region for save status and search results.
- Consider an onboarding empty state with 2 or 3 sample actions.

## Suggested implementation order
1. P0 #1 to #3 (RTL, fonts, text color), then #4 (sizes and tap targets).
2. Shared components: `ConfirmDialog`, `Toast`, `UserMenu`, and icon swap to lucide.
3. Layout/nav fixes, then Notes list and editor changes.
4. Auth form friction (register fields, password checklist, validation mode).
5. Settings restructure and Trash improvements.

## Acceptance checks
- Arabic note title and body render right-aligned with correct punctuation in the list, editor, print and export.
- All interactive elements >= 40px tall on mobile and body text >= 13px.
- No `window.confirm` left in `src/`.
- Every destructive or archive action shows a toast, with Undo where recoverable.
- Active nav item is visible and `document.title` changes per page.
- Keyboard-only flow works for the whole app, including menus and dialogs.
