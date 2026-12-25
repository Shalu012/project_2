# New Year Charisma Challenge

A New Year question challenge built with React, Vite, Supabase Auth and Supabase Postgres.

## Features

- Separate Admin / Secret Santa and Participant experiences
- Supabase email/password authentication with profile-based roles
- Create, edit and delete daily written or multiple-choice tasks
- Schedule tasks from the current date through January 1, 2027
- Participant daily task unlock, answer submission, progress and answer history
- Admin response inbox and replies to participant questions
- Participant question history with admin replies
- Disclosed participant login audit notifications for admins (latest five, real-time)
- New Year countdown, falling celebratory sparkles, journey progress and a dismissible New Year message
- Responsive layout for desktop, tablet and mobile
- Tasks, answers and participant questions persist in Supabase

## Run locally

Requirements: Node.js 18+ and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

To create a production build:

```bash
npm run build
npm run preview
```

The production files are generated in `dist/`.

## Supabase setup

The database schema and row-level security policies are in `supabase/schema.sql`. Run that file in the Supabase SQL Editor if the schema has not already been applied.

For an existing database, run `supabase/add-question-replies.sql` to add reply fields to the questions table before deploying the reply feature.

Run `supabase/add-login-logs.sql` in the SQL Editor to enable Likhitha's disclosed login notifications. The app records the server timestamp and coarse browser/OS category; it does not store a full user-agent string or device fingerprint. Only admins can read the logs.

Create the participant and admin accounts manually in Supabase **Authentication → Users**, then disable public signups. New profiles are assigned the `participant` role by the database trigger. Run `supabase/promote-admin.sql` in the SQL Editor to promote the admin profile; replace its email in both places if your admin account uses a different address.

Account passwords are managed in Supabase Auth and are not stored in this repository. Change the participant password from the Auth user-management dashboard.

Set these values in `.env.local` for local development. `.env.local` is ignored by Git.

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

The frontend uses the publishable key with Supabase RLS. Never place a service-role key in the browser or commit it to Git. The admin can use **Reset all challenge data** to clear submissions and restore the three starter tasks.

The app expects UUID task IDs from Supabase. Data previously saved in this browser's localStorage is not automatically migrated.

## Deploy to Vercel

1. Create a GitHub repository and push this project.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Vercel should detect Vite automatically. Use:
   - Build command: `npm run build`
   - Output directory: `dist`
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the Vercel project environment variables, then deploy.

## Project structure

```text
christmas-charisma-challenge/
├── index.html
├── package.json
├── vite.config.js
├── README.md
├── supabase/
│   ├── schema.sql
│   ├── add-question-replies.sql
│   ├── add-login-logs.sql
│   └── promote-admin.sql
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── supabase.js
    └── styles.css
```

## Customize

- Set account display names in Supabase Auth user metadata or `public.profiles`.
- Change the New Year end date in `NEW_YEAR`.
- Edit the starter questions in `starterTasks`.
- Update the visual theme in `src/styles.css`.
