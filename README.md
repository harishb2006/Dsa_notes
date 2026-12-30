# DSA Vault

One practice sheet for the 250 supplied rows across 18 topics. Repeated problems share completion, notes, and revision status.

## Open the local sheet

For a fresh local setup, use Node.js 22 or later and run:

```sh
npm ci
npx supabase start
npx supabase migration up
npm run setup:local
npm run dev
```

Open [the Practice Sheet](http://localhost:3000/sheet). Local setup reuses the existing local account when there is exactly one, or creates a workspace owner on a fresh database. Personal mode binds the app to this computer. The server-only owner and Supabase secret stay in the ignored `.env.local` file. Keep this file and the existing Supabase project when restarting.

The hosted setup uses Supabase sign-in and the public settings in `.env.example`. Apply the migrations and configure the hosted Auth Site URL and allowed confirmation redirect. The local secret belongs only in the local environment.

## Saving your work

- Completion, struggle flags, notes, and screenshots are saved to local Supabase. They survive browser reloads and normal app or Supabase restarts.
- Open **Topic revision notes** or a problem’s **Notes** to see its notebook. Use **New page** for a separate note. Pages open in reading view and support edits and deletion.
- Put a LeetCode or NeetCode solution in a code block on a problem page. After saving the page, use **Preview code attempt** to check the exact code and store a separate snapshot.
- Use **New problem** to add a question to any topic, with an optional link. The pencil on a row edits its title, difficulty, or link. **Struggling** and **Revision due** filter the sheet.
- Supabase stores the database and screenshots in Docker volumes. For an ordinary shutdown, use `npx supabase stop` and later `npx supabase start`. Treat the database and storage volumes as your copy of the workspace.

## Verify

Run `npm run lint`, `npm run typecheck`, and `npm run build`. The regression scripts in [supabase/tests](supabase/tests) roll back their fixtures.

## Daily Coding Hours

Open **Daily Coding Hours** and expand **Paste daily problems**. Choose the date and paste up to four lines in the format `Problem title - https://...` or `Problem title - [link](https://...)`. Set a difficulty for any problem in the preview, or leave it unrated. Each date has one shared color, with a palette that cycles every 32 days. Notes and completion are tracked independently on the daily sheet.
