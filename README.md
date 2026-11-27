# Noted

A private notes app with email OTP verification, sign-in, and user-owned notes.

## Run locally with MongoDB Atlas

1. Install Node.js 20.19+ or 22.12+.
2. In MongoDB Atlas, create a cluster and a database user. In **Network Access**, allow the IP address of the machine running this app.
3. Install dependencies:

   ```sh
   npm install
   ```

4. Create local configuration:

   ```sh
   cp .env.example .env
   ```

5. Set `APP_SECRET` to a unique random value of at least 32 characters. For example:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
   ```

6. In Atlas, choose **Connect → Drivers** and copy the connection string. Replace the sample `MONGODB_URI` in `.env` with that URI, filling in the database user's username and password. If the password contains reserved URI characters, percent-encode them. Keep `MONGODB_DB=noted`; MongoDB creates the database and collections when the app first saves data.
7. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM` in `.env` using your email provider's SMTP settings. Email verification requires working SMTP settings.
8. To enable Google sign-in, create an OAuth 2.0 Web application client in Google Cloud, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env`, and add `http://localhost:5173/api/auth/google/callback` as an authorized redirect URI. Set `GOOGLE_REDIRECT_URI` to that exact URI. For another host or port, update both Google Cloud and `.env` to match.
9. Start the frontend and API:

   ```sh
   npm run dev
   ```

Open the Vite URL shown in the terminal. The Vite development server proxies `/api` requests to the API on port 3000.

## Production

Set `NODE_ENV=production`, use a strong `APP_SECRET`, configure SMTP, then run:

```sh
npm run build
npm start
```

Serve the app over HTTPS in production so the session cookie is secure. Set `MONGODB_URI` to your Atlas connection string and `MONGODB_DB` to the database name. Keep the URI private and do not commit `.env`.

## Features

- Register with a name, age (18–120), and 10–15 digit phone number, then verify an email address with a six-digit, expiring OTP.
- Sign in with an HTTP-only session cookie.
- Review signed-in devices, revoke individual sessions, or sign out everywhere else from Settings.
- Create, edit, and delete notes; search the notebook and archive on the server, with cursor-based pagination.
- Add up to 10 normalized tags to a note and filter the notebook by tag.
- Archive notes to keep them out of the main notebook; archived notes have their own searchable, tag-filtered view.
- Export notes as UTF-8 Markdown or use the browser's print-to-PDF flow.
- Choose light, dark, or system appearance; theme changes apply immediately and are saved in the browser.
- Move deleted notes to Trash, restore them, or permanently delete them; trashed notes are purged after 30 days.
- Notes are restricted to their owner on every API request.
- Passwords are stored as salted scrypt hashes; OTPs are stored as keyed hashes.
- MongoDB stores users, verification codes, sessions, and notes in separate collections.

## Checks

Run the linter and production build with:

```sh
npm run lint
npm run build
```
