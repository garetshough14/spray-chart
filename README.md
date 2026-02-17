# Spray Chart App

This repo now includes the first auth milestone for your baseball spray chart application:

- User registration
- User login
- HttpOnly cookie-based session using JWT
- Prisma user model for Neon Postgres

## Tech Stack

- Next.js (App Router)
- Prisma
- Neon Postgres
- Vercel-ready environment setup

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create env file:

```bash
cp .env.example .env
```

3. Fill in `.env` values:

- `DATABASE_URL`: pooled Neon connection string
- `DIRECT_URL`: direct Neon connection string
- `JWT_SECRET`: long random secret string

4. Generate Prisma client:

```bash
npm run prisma:generate
```

5. Run initial migration:

```bash
npm run prisma:migrate:dev -- --name init_auth
```

6. Start dev server:

```bash
npm run dev
```

Open `http://localhost:3000`.

## Auth Endpoints

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/session`

## Next Build Step

Once auth is stable, we can add:

- Protected dashboard route
- Team/player data models
- Spray chart event ingestion and plotting UI
