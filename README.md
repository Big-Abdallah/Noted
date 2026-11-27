# ✦ Noted — Your Private Space for Thoughts

<p align="center">
  <strong>A modern, secure, and thoughtfully designed personal notes app.</strong>
</p>

<p align="center">
  Capture your thoughts, organize ideas, and keep everything that matters in one private space.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=node.js&logoColor=white" />
  <img src="https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white" />
  <img src="https://img.shields.io/badge/MongoDB-Database-47A248?style=for-the-badge&logo=mongodb&logoColor=white" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" />
</p>

<p align="center">
  <a href="https://github.com/Big-Abdallah/Noted/stargazers">Star this project ⭐</a>
  ·
  <a href="https://github.com/Big-Abdallah/Noted/issues">Report an issue 🐛</a>
</p>

---

## ✨ Overview

**Noted** is a full-stack personal note-taking application designed to make capturing, organizing, and managing thoughts effortless.

Built with a focus on simplicity, privacy, and functionality, Noted combines a clean writing experience with secure authentication, flexible organization tools, and reliable note management.

Whether you're jotting down a quick idea, managing personal notes, or organizing information for later, Noted keeps your workspace simple and your thoughts organized.

---

## 🚀 Features

### 📝 Notes Management
- Create, edit, and delete notes.
- Automatically save notes on the server.
- Organize notes using customizable tags.
- Add up to **10 tags per note**.
- Search through your notes.
- Filter notes by tags.
- Cursor-based pagination for efficient browsing.

### 📂 Organization
- Archive notes without losing them.
- Dedicated archive view with search and tag filtering.
- Move deleted notes to Trash.
- Restore notes whenever you need them.
- Permanently delete notes.
- Automatically purge trashed notes after **30 days**.

### 🔐 Authentication & Security
- User registration and email verification.
- Six-digit, expiring email verification codes.
- Secure sign-in with HTTP-only session cookies.
- Google OAuth sign-in support.
- Passwords hashed using **scrypt**.
- Verification codes stored as keyed hashes.
- Server-side ownership checks for notes.
- Rate limiting for sensitive endpoints.

### 🖥️ Personalization
- Light mode.
- Dark mode.
- System theme.
- Theme preferences saved locally.
- Export notes to Markdown.
- Print notes or save them as PDF.

### 🛡️ Session Management
- Review active signed-in devices.
- Revoke individual sessions.
- Sign out from other devices.
- Manage account sessions from Settings.

---

## 🧰 Tech Stack

| Technology | Purpose |
|---|---|
| React 19 | Frontend UI |
| Vite | Development server and build tooling |
| Tailwind CSS 4 | Styling |
| Node.js | Backend runtime |
| Express 5 | REST API |
| MongoDB | Database |
| Mongoose | Database modeling |
| React Router | Client-side routing |
| React Hook Form | Form management |
| Zod | Validation |
| Axios | HTTP requests |
| Nodemailer | Email delivery |
| Google OAuth 2.0 | Google authentication |
| Lucide React | Icons |

---

## 🏗️ Architecture

Noted uses a full-stack architecture with a React frontend and an Express API backed by MongoDB.

```mermaid
flowchart TD
    A[User / Browser] --> B[React + Vite Frontend]
    B --> C[API Requests]
    C --> D[Express REST API]
    D --> E[Authentication & Sessions]
    D --> F[Notes & User Services]
    E --> G[(MongoDB)]
    F --> G
    D --> H[Email Service / SMTP]
    D --> I[Google OAuth 2.0]
```

---

## 📦 Getting Started

Follow these steps to run Noted locally.

### Prerequisites

Make sure you have:

- [Node.js](https://nodejs.org/) — `20.19+` or `22.12+`
- npm
- [MongoDB Atlas](https://www.mongodb.com/atlas) account or a MongoDB instance
- SMTP credentials for email verification
- Google OAuth credentials *(optional)*

### 1. Clone the repository

```bash
git clone git@github.com:Big-Abdallah/Noted.git
cd Noted
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create your local environment file:

```bash
cp .env.example .env
```

Generate a secure application secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Copy the generated secret into your `.env` file as `APP_SECRET`.

### 4. Configure MongoDB

1. Create a cluster in MongoDB Atlas.
2. Create a database user.
3. Configure Network Access to allow your development machine.
4. Copy your MongoDB connection string.
5. Update `MONGODB_URI` in `.env`.

The default database name is:

```env
MONGODB_DB=noted
```

### 5. Configure email verification

Add your SMTP provider credentials to `.env`.

Email verification and code resending require a working SMTP configuration.

### 6. Configure Google OAuth *(Optional)*

To enable Google sign-in:

1. Create an OAuth 2.0 Web Application in Google Cloud Console.
2. Add your Google Client ID and Client Secret to `.env`.
3. Configure the authorized redirect URI:

```text
http://localhost:5173/api/auth/google/callback
```

4. Make sure `GOOGLE_REDIRECT_URI` matches the authorized URI exactly.

### 7. Start the application

```bash
npm run dev
```

The development command starts both the backend API and frontend development server.

Open the Vite URL displayed in your terminal.

---

## ⚙️ Environment Variables

Create a `.env` file in the project root.

| Variable | Description |
|---|---|
| `PORT` | Backend server port |
| `APP_SECRET` | Secret used by the application |
| `MONGODB_URI` | MongoDB connection string |
| `MONGODB_DB` | Database name |
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP server port |
| `SMTP_SECURE` | Whether SMTP uses TLS |
| `SMTP_USER` | SMTP account username |
| `SMTP_PASS` | SMTP account password / app password |
| `MAIL_FROM` | Sender email address |
| `GOOGLE_CLIENT_ID` | Google OAuth Client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth Client Secret |
| `GOOGLE_REDIRECT_URI` | Google OAuth callback URL |

### Example

```env
PORT=3000

APP_SECRET=your-generated-secret

MONGODB_URI=mongodb+srv://username:password@cluster/
MONGODB_DB=noted

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
MAIL_FROM=your-email@gmail.com

GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=http://localhost:5173/api/auth/google/callback
```

> ⚠️ Never commit your `.env` file, database credentials, OAuth secrets, or SMTP passwords.

---

## 📜 Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start frontend and backend in development mode |
| `npm run dev:client` | Start the Vite frontend |
| `npm run dev:server` | Start the backend with Node watch mode |
| `npm run build` | Build the frontend for production |
| `npm start` | Start the production server |
| `npm run preview` | Preview the production frontend build |
| `npm run lint` | Run Oxlint |

### Production

Set the environment to production, configure your secrets and database, then build:

```bash
npm run build
npm start
```

For production deployments:

- Serve the application over HTTPS.
- Use a strong, unique `APP_SECRET`.
- Configure SMTP properly.
- Use a valid MongoDB connection string.
- Keep all credentials outside version control.

---

## 🔒 Security

Security is a core part of Noted.

- Passwords are stored using salted **scrypt hashes**.
- Email verification codes are stored as keyed hashes.
- Authentication sessions use HTTP-only cookies.
- Notes are protected by server-side ownership validation.
- Sensitive endpoints use rate limiting.
- Security headers are handled through Helmet.
- Expired trashed notes are automatically cleaned up.

Noted is designed so that authenticated users can access only their own notes.

---

## 📁 Project Structure

```text
Noted/
├── public/              # Static assets
├── server/              # Express backend and API
├── src/                 # React frontend
├── .env.example        # Environment template
├── .gitignore
├── index.html
├── package.json
├── vite.config.js
└── README.md
```

---

## 🧪 Quality Checks

Before submitting changes or deploying, run:

```bash
npm run lint
npm run build
```

Both commands help catch code issues and verify that the frontend builds successfully.

---

## 🗺️ Roadmap

Ideas for future improvements:

- [ ] Rich-text editing experience
- [ ] Keyboard shortcuts
- [ ] Improved mobile workflows
- [ ] Advanced note organization
- [ ] More customization options
- [ ] Additional productivity features

---

## 🤝 Contributing

Contributions, suggestions, bug reports, and feature requests are welcome.

1. Fork the repository.
2. Create a feature branch.

   ```bash
   git checkout -b feature/your-feature
   ```

3. Commit your changes.

   ```bash
   git commit -m "feat: add your feature"
   ```

4. Push your branch.

   ```bash
   git push origin feature/your-feature
   ```

5. Open a Pull Request.

---

## 🐛 Issues & Feedback

Found a bug or have an idea?

[Open an Issue](https://github.com/Big-Abdallah/Noted/issues)

---

## 👨‍💻 Author

**Abdallah**

GitHub: [@Big-Abdallah](https://github.com/Big-Abdallah)

---

<p align="center">
  Built with care — and a lot of notes. ✦
</p>
