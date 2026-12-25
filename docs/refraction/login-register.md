# Login And Registration (0.204.0)

One widget (`refraction-login-register`, module `modules/login-register`) for signing in, creating an account, a
forgotten password and choosing a new one. It is free, always on, and works without the User Profile widgets. The older
Login widget (`refraction-login`) stays for pages that use it.

## What the visitor sees

- **Screens**: `login`, `register`, `lost`, `reset` (only with a link from the email) and `signed` (who is signed in).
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
- "Boxes and buttons of other plugins" runs `login_form`, `register_form` and `registration_errors`. There is no built-in
  Google or Facebook sign-in: Refraction makes no outside calls.

## Checks

`node scripts/check-login-register.mjs --site DIR --port N [--part server|browser|editor]` and
`node scripts/check-edit-and-site.mjs --preset login-register --site DIR --port N`.
