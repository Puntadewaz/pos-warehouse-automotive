# Gudang & Penjualan Sparepart (demo)

Aplikasi Next.js + Postgres untuk gudang dan penjualan sparepart.

Cara menjalankan demo dari nol (Postgres, `.env`, migrasi, seed, dev server, tes) ada di **[DEMO_NOTES.md](./DEMO_NOTES.md)**.

Ringkasnya:

```bash
docker run -d --name pos-warehouse-pg -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=pos_warehouse -p 5432:5432 postgres:16-alpine
cp .env.example .env
npm ci
npm run db:migrate
npm run db:seed -- --reset
npm run dev   # http://localhost:3000/login
npm test
```
