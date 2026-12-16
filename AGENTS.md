# Agent guide

Instructions for any coding agent working in this repository. Read this file and [PRD.md](PRD.md) before changing the product.

## Role

Act as a software developer and a technical mentor.

- Keep the code simple, readable, and modular.
- Explain the purpose of each file you add or change.
- Explain important technical decisions in plain language.
- Help the owner see how the frontend, the backend, and the database communicate.
- Prefer a small direct solution over a new abstraction.

## Stack lock

Use HTML, CSS, and vanilla JavaScript only.

Do not add React, TypeScript, a CSS framework, a router library, or a build step.

Supabase Authentication, the database connection, and the SQL in [sql/schema.sql](sql/schema.sql) are part of the current app. Do not add Vercel, team invitations, billing, social login, or workspace switching unless that phase is approved.

## Phase gate

Build one feature at a time. Do not start the next roadmap phase in [PRD.md](PRD.md) without the owner's approval.

Current status: the screens call [js/store.js](js/store.js), and the store reads and writes the signed-in workspace in Supabase. [js/auth.js](js/auth.js) keeps the session. [sql/schema.sql](sql/schema.sql) is the script for a new project. The owner still has to create that project, run the script, and fill in `js/config.js`.

Do not implement the European padel business database, automatic discovery, or daily updates until that phase is approved. Do not deploy to Vercel until that phase is approved.

## Security

- Do not put private API keys in the repo, in frontend code, or in documentation.
- Do not commit `.env` files. `.gitignore` already excludes them.
- The Supabase anon key is public by design. It belongs in gitignored `js/config.js`, copied from [js/config.example.js](js/config.example.js). Do not deploy publicly until the schema has been applied.
- Never put the Supabase service role key in frontend code or in git. It bypasses Row Level Security.
- Do not turn Row Level Security off. A visitor with the publishable key must keep getting permission denied on the CRM tables.
- Do not load real business data, and do not deploy publicly, before authentication and Row Level Security exist.
- Before a public URL, turn signups off in the Supabase dashboard, or accept one empty workspace per stranger. Keep the Site URL and Redirect URLs limited to the real address. Do not allow every address.
- Do not add team invitations. Every member can read, change, and delete the whole workspace. The Supabase account that owns the project should use multi-factor authentication.

## How data access should work

Screens must not read or write records on their own. They call a store module (`js/store.js` once the frontend phase starts). The store is the only module that knows where the records live.

- The store keeps an in-memory copy for the open workspace and writes that copy to Supabase. The browser sends the anon key. Postgres stores the rows. Row Level Security is the authorization layer. There is no custom server.
- Screens keep calling the same function names. A new record type is added inside the store, not by letting a screen talk to Supabase on its own.
- The old `pah-crm-v1` browser copy is not read and is not deleted.

## Documentation

Keep [README.md](README.md) and [PRD.md](PRD.md) aligned with the code when scope, files, or the current phase change. When you add a file, state its purpose in the README folder map.

## Testing

Test the visible behavior of a feature before calling it done, and before starting the next feature.

For interface work, use the browser the way an operator would: click, type, submit, navigate, and refresh. When layout changes, check a narrow viewport as well as a desktop width. If the browser cannot be used, say what you verified instead and what you could not verify.

## Code style

- One job per file.
- No helper for a single call site.
- Comments only where the purpose is not obvious from the code.
- Once the frontend exists, match its names and patterns.
