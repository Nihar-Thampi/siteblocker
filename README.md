# SiteBlocker (Chrome extension)

A Chrome extension that blocks specific sites - including specific *paths*
like `youtube.com/shorts/...` while leaving the rest of the site alone - to
help with productivity.

This replaces an earlier system-proxy-based approach (see git history if
curious) which required installing a local CA certificate and rerouting all
Windows traffic - overkill and fragile compared to just doing this inside
the browser.

## How it works

- **Full page loads** (typing/pasting a URL, opening a bookmark, a fresh
  navigation) are blocked before they load, using Chrome's
  `declarativeNetRequest` API - fast, no proxy, no certificates.
- **In-app navigation** (e.g. scrolling from YouTube's home feed into a
  Short, which changes the URL via `history.pushState` without a full page
  reload) is caught separately via `chrome.webNavigation.onHistoryStateUpdated`,
  which detects the URL change and redirects the tab to the block page.
- Both paths compare the request/navigation URL's host + path against rules
  you manage in the extension's options page, stored in
  `chrome.storage.local`.
- It runs automatically whenever Chrome is running - no Windows-level
  autostart, proxy, or certificate involved. It only affects **Chrome**, not
  Firefox/Edge/other apps (a real tradeoff of moving this into the browser -
  see Limitations below).

## Installing (load unpacked)

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `chrome-extension` folder in this project:
   `C:\Users\Nihar\OneDrive\Nihar\Projects\Autoban sites\chrome-extension`
5. The SiteBlocker icon (red circle) should appear in your toolbar

Test it: paste `https://www.youtube.com/shorts/anything` into the address
bar - it should redirect to the "Blocked for productivity" page. Regular
`https://www.youtube.com/` should load normally. Then try scrolling into a
Short from the YouTube home feed without a full reload - it should also
redirect.

Since this is unpacked (not from the Web Store), Chrome will keep it enabled
across restarts as long as you don't remove the folder or disable it, and
it'll be there every time Chrome starts - no separate action needed for it
to "run in the background."

## Managing the blocklist

Click the toolbar icon for a quick pause/resume toggle, or **Manage
blocklist** (also reachable via `chrome://extensions` → SiteBlocker →
Details → Extension options) to add/edit/delete rules:

- **Host**: e.g. `youtube.com` (matches it and all subdomains, e.g.
  `www.youtube.com`, `music.youtube.com`)
- **Path contains** (optional): e.g. `/shorts/` - leave empty to block the
  entire site instead of just a path
- **Mode**: `Block` always blocks. `Password protected` blocks until you
  enter the rule's password, at which point it's allowed for that rule's
  "Unlock minutes" - after that it automatically re-locks.
- Changes apply immediately, no reload needed

### Password-protected rules

Switch a rule's mode to **Password protected**, then set a password and an
unlock duration (in minutes). Once set, visiting a blocked URL for that rule
shows a password prompt instead of an outright block; entering the correct
password unlocks it for the configured duration (it takes you to the site's
homepage rather than the exact URL you were on), after which it locks again
automatically.

This is a self-control friction mechanism, not real security - the password
is hashed (SHA-256) before being stored so it isn't sitting in plain text,
but anyone with access to `chrome://extensions` could disable or edit the
extension outright to bypass it. It's meant to add a deliberate pause before
you can access something, not to stop a determined bypass.

## Limitations

- **Chrome only.** This does not affect Firefox, Edge, or non-browser apps.
  If you need OS-wide blocking, that requires a different approach (e.g. a
  hosts-file edit for whole-domain blocks, which works across all browsers
  but can't do path-specific blocking like `/shorts/` only).
- **In-app Shorts navigation** relies on YouTube using `history.pushState`
  for client-side navigation, which is what it does today - but YouTube
  could change this in the future, which would require revisiting the
  `webNavigation` logic in `background.js`.
- Rules match on host + path substring, anchored to real domain boundaries
  (a `youtube.com` rule won't match `notyoutube.com` or
  `youtube.com.evil.com`), but it's still a simple substring match, not a
  full URL-pattern language - fine for the common case of blocking a known
  path prefix.
