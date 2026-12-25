# Login And Registration (0.204.0)

One widget (`refraction-login-register`, module `modules/login-register`) for signing in, creating an account, a
forgotten password and choosing a new one. It is free, always on, and works without the User Profile widgets. The older
Login widget (`refraction-login`) stays for pages that use it.

## What the visitor sees

- **Screens**: `login`, `register`, `lost`, `reset` (only with a link from the email), `finish` (only after Google or
  Facebook, for what is missing) and `signed` (who is signed in).
- **Layouts**: `card`, `tabs`, `split`, `sliding`, `sides`, `fold`, `steps`, `cover`. With registration closed, tabs,
  sides and fold become `card`, and sliding becomes `split`.
- **Shown**: on the page, in a popup or in a drawer (a real `<dialog>`). A link to `#rf-login`, `#rf-register` or
  `#rf-lost-password` anywhere on the page opens it; the first widget in a popup answers, else the first on the page.
- **Transitions**: slide, rise, fade, zoom, flip, blur, deck, wipe, circle, none (animejs; at once with reduced motion).
  The end of a change goes by the clock, so it also ends in a tab nobody looks at, and a new press ends the old change.
- Without a script the forms post normally, and `?rfla=register` or `?rfla=lost` opens a screen.

## What the site does

Each form posts to its own page (`rfla_op`, `rfla_id`, `rfla_post`, `rfla_nonce`), handled on `wp_loaded` by
`Classes\Account`. With the header `X-Refraction-Account` the answer is JSON `{ ok, message, errors, go, screen, nonce }`.
A request names a page and a widget; fields, role and addresses come from the saved widget (`Form_Loader`).

- **Registration needs "Anyone can register"** (Settings > General); Edit Mode says so when it is off. Not on multisite.
- **Roles**: only ones without a right in `Account::STAFF_RIGHTS`; anything else becomes the site's default or Subscriber.
- **Answers are kept** by `Classes\Fields`: the account itself, `rfb_phone` / `rfb_address` / `rfb_city` / `rfb_state` /
  `rfb_zip_code`, and `_rfp_<name>` for the rest. User Detail and Profile Details read the same places.
- **Confirm by email first**: user meta `_rf_account_confirm` (hash, until, sent, page). `authenticate` holds the account
  after the password was right. Opening the link confirms and does not sign in. A new password confirms too.
- **Limits per address**: sign in 10 in 15 minutes (shared with the Login widget), register 20 an hour, lost 6 and reset
  10 in 15 minutes. A hidden box catches robots. The captcha uses the keys from Submissions > Settings.
- **One answer** for an unknown person and a wrong password, and for a lost password whoever asked.
- **Passwords** are hashed with quotes escaped, as WordPress's own screens do, so they work there too.
- **Addresses** go through `wp_validate_redirect()`; another site is never opened.
- An old key (cached page) answers with a new one and the script tries once more. An answer that is not JSON (a second
  step of another plugin) sends the form the ordinary way.
- Hook: `do_action( 'refraction/account/created', $user_id, $values, $settings )`.
- "Boxes and buttons of other plugins" runs `login_form`, `register_form` and `registration_errors`.

## Google and Facebook (0.205.0)

An outside call the owner asked for. `Classes\Social` does the work, `Classes\Keys_Screen` is Refraction > Social Sign-In.

- **Keys**: option `refraction_social_login` (`google` and `facebook`, each `id` and `secret`), for the whole site. A saved
  secret is never printed; an empty box keeps it; an empty ID removes both. Without keys visitors see no button, and Edit
  Mode shows it with a note.
- **There and back**: the button posts `rfla_social` to its own page (never cached, no key to go stale; a form on another
  site is refused). The site sends the browser to Google or Facebook, which sends it back to `/?refraction_signin=google`,
  the address given to them. No script of theirs is loaded. Google gets PKCE and a nonce, Facebook `appsecret_proof`.
- **The ticket**: what has to be remembered is in a signed cookie `refraction_signin` (HttpOnly, SameSite=Lax, 20 minutes)
  in the person's own browser, so nothing is written to the database for a press, and an answer only counts in the browser
  that asked. Kinds: `go` (on its way, used once), `finish` (boxes are missing), `link` (a password first).
- **Who gets in**: first who is connected (user meta `_rf_social_google` / `_rf_social_facebook`, their number there, so a
  changed address does not matter). Then an account with the same address, at once only when Google speaks for it (gmail.com
  or a Google workplace, checked) and the account's own address is proven. Everybody else, everybody from Facebook, and staff
  sign in with their password once and are connected by it. They get an email about it.
- **Not proven**: an account made with the widget keeps `_rf_account_unproven` until its owner confirms by email, resets the
  password by email, or came with a checked Google address. A reset then also takes away what was connected before: a
  stranger may have made the account with somebody's address and wait for them.
- **New people**: only where the widget and WordPress allow new accounts. When a required box has no answer the `finish`
  screen asks for it (never for a password); name and address come from the ticket, not from what is sent. Google's checked
  address needs no "confirm by email", Facebook's does.
- **Other plugins** keep their say: `wp_authenticate_user`, `authenticate` and `wp_login` run as at WordPress's own screen.
- What went wrong is `?rfla_said=<widget>.<code>.<provider>`: only our own words, by code (`Social::words()`).
- Filters: `refraction/social_login/providers` (addresses and versions), `refraction/social_login/limit` (30 presses in 15
  minutes for one address).
- Google and Facebook send people only to https (or localhost), so it can not be tried on another http address.

### From another widget (0.206.0)

Another widget can have these buttons. Its small form posts `rfla_social`, `rfla_id`, `rfla_post` and `rfla_back` to the page itself, and the filter `refraction/social_login/settings` ( null, page, widget id ) answers with settings in the shape of this widget, plus `needs( person )`: `''` make the account, `'finish'` ask for the rest there (`Social::unfinished()`, then `Social::adopt( user )` once the account is made), `'noemail'` nothing can be done without an address. `Social::result( widget id )` is what it shows afterwards, and `Social::after_password( user )` connects after a right password. The Form Builder of Refraction Pro 0.3.0 does this.

## Checks

`node scripts/check-social-login.mjs --site DIR --port N [--part server|browser|editor]` (a pretend Google and Facebook on
this machine),
`node scripts/check-login-register.mjs --site DIR --port N [--part server|browser|editor]` and
`node scripts/check-edit-and-site.mjs --preset login-register --site DIR --port N`.
