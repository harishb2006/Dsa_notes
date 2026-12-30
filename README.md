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

## Hosted Google sign-in

1. Link your hosted Supabase project with `npx supabase link --project-ref YOUR_PROJECT_REF` and apply migrations with `npx supabase db push --remote`.
2. Import the GitHub branch into Vercel. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the hosted Supabase project. Set `NEXT_PUBLIC_SITE_URL` to the HTTPS origin people will open, such as `https://your-app.vercel.app`. Use that same origin when testing sign-in so the callback can read the session cookie.
3. In Google Auth Platform, create a **Web application** OAuth client. Add the Vercel origin under **Authorized JavaScript origins**. Under **Authorized redirect URIs**, enter the callback URL shown by the Supabase Google provider, usually `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`. If the Google app is in Testing, add the Google accounts allowed to sign in as test users.
4. In Supabase **Authentication → Providers → Google**, enable Google and enter the Google client ID and secret. In **Authentication → URL Configuration**, set the Site URL to the Vercel origin and allow `https://your-app.vercel.app/auth/confirm`.
5. Deploy and open `/login`. **Continue with Google** opens the sheet after sign-in.

The Google client secret belongs in the Supabase provider settings. Keep `.env.local` and `DSA_LOCAL_*` on your machine. The hosted database starts with its own records. Local notes and screenshots need a separate transfer. [Supabase Google setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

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
