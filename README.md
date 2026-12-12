# Aayash E-Mart

`backend/` Express + MySQL/MariaDB · `frontend/` Next.js 14 + Tailwind. Full explanation: **Aayash-EMart-Guide.docx**.

## Run (Windows PowerShell)

```powershell
# 1. backend
cd backend
npm install
copy .env.example .env        # set DB_PASSWORD; set SETTINGS_ENCRYPTION_KEY (see file)
npm run db:migrate
npm run seed:catalog -- SEED_AYASHMART_CATALOG   # needs NODE_ENV=development in .env
npm run dev

# 2. first admin (new window, backend folder) – set in .env: ADMIN_ENABLED=true, ADMIN_USERNAME, ADMIN_PASSWORD
npm run admin:create
# then set ADMIN_ENABLED=false and delete the two credential lines

# 3. frontend (new window)
cd frontend
npm install
copy .env.example .env
npm run dev
```

Shop: http://localhost:3000 · Admin: http://localhost:3000/login → /admin

## Test

```powershell
cd backend
npm test        # needs the MySQL user in .env to create/drop aayash_t_* databases
```
