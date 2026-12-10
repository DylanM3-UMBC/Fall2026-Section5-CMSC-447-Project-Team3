# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Prerequisites
 This repository uses **Git Large File Storage (Git LFS)** for required runtime assets (such as `.gif` files), you must have Git LFS installed before cloning so the media files download properly.

* [Download and install Git LFS](https://git-lfs.com)
* Or install via package manager:
  * **Windows:** `winget install GitHub.GitLFS`
  * **macOS:** `brew install git-lfs`
  * **Linux (Ubuntu/Debian):** `sudo apt install git-lfs`


## Installation & Setup

1. **Initialize Git LFS** (only needed once per machine):
   ```bash
   git lfs install
   ```

2. **Clone the repository:**
   ```bash
   git clone https://github.com/DylanM3-UMBC/Fall2026-Section5-CMSC-447-Project-Team3.git
   cd Fall2026-Section5-CMSC-447-Project-Team3
   ```

3. **Verify large assets downloaded** (optional, if you already cloned without LFS):
   ```bash
   git lfs pull
   ```

## To start the frontend

From the repository root, use Node.js 24 or newer:

```bash
npm install                     # First run, or after dependencies change
npm run web -- --port 8081
```

Open http://localhost:8081 in your browser, or http://localhost:8081/signup to test signup. Frontend screens live in `src/app/`.

## To start the backend

#### first-time setup
In a second terminal, start from the repository root. Use **Python 3.12 or newer** for Django 6.1, and set up Python dependencies **once**:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
```

Create a `.env` file in the **repository root** (beside `package.json`, not inside `backend/`) with your Supabase project values:

```dotenv
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY=YOUR_BACKEND_SECRET_KEY
SUPABASE_PDF_BUCKET=YOUR_PUBLIC_PDF_BUCKET_NAME
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

#### Start Django on port **8000**, matching `API_URL` in `src/lib/supabase.ts`:

```bash
source .venv/bin/activate
python backend/manage.py migrate       # First run, or after Django migrations change
python backend/manage.py runserver 127.0.0.1:8000
```

Keep both terminals running while testing; press `Ctrl+C` in each to stop. These instructions target browser testing on the same computer. CORS is configured for frontend port **8081**.

For signup testing, the Supabase profile-creation trigger must be installed. Under **Supabase Authentication → URL Configuration → Redirect URLs**, allow `http://localhost:8081/login` for email confirmation and `http://localhost:8081/reset_password` for password recovery. The reset email is requested through Django; after opening its link, the app sets the new password through Supabase Auth. If the frontend uses another origin, set `FRONTEND_RESET_URL` in `.env` to the matching `/reset_password` URL and allow that URL in Supabase. A native development build can use the `team3project://reset_password` redirect; allow it in Supabase too. Django migrations initialize local SQLite tables, not Supabase Auth.

Authentication and the project/floor/task API are connected to Django and Supabase. Sheet markups that are not tasks are still local to the current app session.

## Additional information

### Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
