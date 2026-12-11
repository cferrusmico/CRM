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

Connecting Supabase, authentication, and Vercel belong to later roadmap phases. Do not add them until that phase is approved. The table definitions in [sql/schema.sql](sql/schema.sql) are the approved database step.

## Phase gate

Build one feature at a time. Do not start the next roadmap phase in [PRD.md](PRD.md) without the owner's approval.

Current status: the frontend works with fictional data. [js/store.js](js/store.js) saves records in `localStorage` under `pah-crm-v1`. [sql/schema.sql](sql/schema.sql) defines the Postgres tables. The app does not call them.

Next phase, only after approval: connect the frontend to Supabase. Do not add authentication in that same step unless the owner asks for it too.

Do not implement the European padel business database, imports, automatic discovery, or daily updates until that phase is approved.

## Security

- Do not put private API keys in the repo, in frontend code, or in documentation.
- Do not commit `.env` files. `.gitignore` already excludes them.
- The Supabase anon key is public by design and may live in frontend code later. That still waits for the connection phase, and for authentication plus Row Level Security before real data or a public deploy.
- Never put the Supabase service role key in frontend code or in git. It bypasses Row Level Security.
- Do not load real business data, and do not deploy publicly, before authentication and Row Level Security exist.

## How data access should work

Screens must not read or write records on their own. They call a store module (`js/store.js` once the frontend phase starts). The store is the only module that knows where the records live.

- Now: the store keeps records in memory and mirrors them to `localStorage`.
- Later phase: the same function names call Supabase. The browser sends the anon key. Postgres stores the rows. Row Level Security is the authorization layer. There is no custom server in the current plan.

When that swap happens, explain it as a change inside the store, not a rewrite of the screens.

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
