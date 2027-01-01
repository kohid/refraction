# Connecting to a site

**Refraction 0.226.0 or newer:** Refraction > Claude > Connect > press the button, and run the command it shows. The
password is shown once. The steps below do the same by hand.

For the person who owns the site (Refraction 0.216.0 or newer; 0.222.0 for store pages and `list_content`):

1. WordPress > Users > Add New: a user with the role **Claude Code builder (Refraction)**. It can make drafts and
   upload files; it cannot publish or change other people's pages.
2. That user's profile > Application Passwords > add one. It belongs to this site only: never paste it in a chat or
   commit it.
3. In a terminal, with the site's address, the user name and that password filled in:

```bash
claude mcp add --transport http refraction https://SITE/wp-json/refraction/v1/mcp --header "Authorization: Basic $(printf '%s' 'USER:APPLICATION PASSWORD' | base64 -w0)"
```

On a Mac leave out `-w0`. Start Claude Code again, then `/refraction-design`.

In a cloud session, save the password as a network secret of the environment for that host. The proxy then signs the
requests in, and no password is in the session.

An older site: say which version it has and what is missing (`list_content`, store pages, `edit_draft`), and work
with what `tools` lists.
