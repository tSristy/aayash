# Putting Aayash E-Mart live on Hostinger (Node.js Web App)

The repo has a launcher (`start-all.js`) that runs the backend and the website together as ONE app, so Hostinger only needs one Web App.

## 1. Before you start (10 minutes)
1. **Database:** hPanel → Databases → MySQL Databases → create a database + user. Write down: database name, user, password, host (usually `localhost`).
2. **Image storage (choose one):**
   - **Server folder (confirmed OK by Hostinger support for your plan):** in File Manager create a folder OUTSIDE the app and the public_html folders, for example `aayash-uploads`, and note its full path (File Manager shows it, like `/home/u123456789/aayash-uploads`). Hostinger keeps it across redeploys and backs it up (49 days). Do NOT put it inside the app folder.
   - **Cloudinary (safest, survives a server move):** free account at cloudinary.com; note Cloud name, API key, API secret.
3. **Secret key:** on your PC run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and keep the 64 characters. Never lose it (saved courier keys can't be read without it).
4. **Git:** in your project folder run `git rm --cached frontend/.env` once (stops committing that file), then commit these new root files: `package.json`, `start-all.js`, `.gitignore`, `HOSTING.md`, and push.

## 2. Create the app
hPanel → Websites → your domain → **Web App** → **Import your Git repository** (choose the `aayash` repo, branch `main`). Field names may look slightly different; use:

| Field | Value |
|---|---|
| Root / project directory | `./` (the repo root, NOT backend or frontend) |
| Framework | Express.js / "Other Node.js" (not the Next.js preset: the launcher starts Next itself) |
| Node version | 20 or 22 |
| Package manager | npm |
| Build command | `npm run build` |
| Start command | `npm start` |
| Output directory | leave empty |

## 3. Environment variables (Settings → Environment)
| Name | Value |
|---|---|
| `NODE_ENV` | `production` |
| `CORS_ORIGIN` | `https://aayashemart.com` (add `,https://www.aayashemart.com` if you use www) |
| `DB_HOST` / `DB_PORT` | `localhost` / `3306` (use the host from hPanel) |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | from step 1 |
| `SETTINGS_ENCRYPTION_KEY` | the 64 characters from step 1 |
| `TRUST_PROXY` | `1` |
| Images, server folder: `MEDIA_STORAGE` / `MEDIA_ALLOW_LOCAL` / `MEDIA_UPLOAD_DIR` | `local` / `true` / the full folder path from step 1 |
| OR images, Cloudinary: `MEDIA_STORAGE` + `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | `cloudinary` + the three values |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | your NEW admin login (12+ characters). First deploy only. |

Do not set `PORT` (Hostinger sets it) or `BACKEND_PORT` (it must stay 4000).

## 4. Deploy and first login
1. Press **Deploy**. The first build takes several minutes. The log must show "Migrations complete" and "Shop on port …".
2. Open `https://aayashemart.com/login` and sign in with the admin you set.
3. **Then delete `ADMIN_USERNAME` and `ADMIN_PASSWORD`** from the environment and redeploy. (If an admin already exists they are ignored anyway.)
4. In Admin → Website → Theme, upload your logo, then fill shop name, phone, delivery charge and the privacy/refund pages. Add real products with images.

## 5. Things to know
- Do not run the demo seed on the live site. Add products in the admin.
- Images you uploaded while testing on your PC are local files and will not exist on the live site. Upload them again there.
- Your plan has 2 GB RAM shared by everything and 3 website slots. This shop uses one slot (one app, two processes), so keep other heavy sites off this plan.
- Every `git push` redeploys; new migrations run automatically at start-up.
- Build fails with "out of memory"? Ask Hostinger support for this plan's memory limit; Next.js needs about 1 GB to build.
- Add the domain to your courier webhook settings as `https://aayashemart.com/api/courier/webhook/<courier-code>`.
