// Menjalankan test di database TERPISAH dari database demo.
// Tanpa ini, `npm test` menulis data uji ke DB demo (pelanggan "Test…", part "Uji…") yang tampil di layar demo.
//
// Alur: tentukan URL DB test -> pastikan DB ada -> migrasi -> isi ulang data contoh (--reset) -> jalankan test.
// URL DB test: TEST_DATABASE_URL bila diisi, jika tidak, nama DB demo + "_test" (mis. pos_warehouse_test).
// Script menolak jalan jika DB test sama dengan DB demo, sehingga DB demo tidak pernah di-reset di sini.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = join(fileURLToPath(import.meta.url), "..", "..");

function fail(message) {
  console.error(`[test] ${message}`);
  process.exit(1);
}

function resolveTestUrl(demoUrl) {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  if (!demoUrl) fail("DATABASE_URL belum diset (lihat .env.example).");
  const url = new URL(demoUrl);
  url.pathname = `${url.pathname.replace(/\/$/, "")}_test`;
  return url.toString();
}

function dbName(url) {
  return new URL(url).pathname.replace(/^\//, "");
}

async function ensureDatabase(testUrl) {
  const name = dbName(testUrl);
  if (!/^[A-Za-z0-9_]+$/.test(name)) fail(`Nama DB test tidak valid: ${name}`);
  const admin = new URL(testUrl);
  admin.pathname = "/postgres";
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
    if (rowCount === 0) await client.query(`CREATE DATABASE "${name}"`);
  } finally {
    await client.end();
  }
}

function run(command, args, env) {
  const result = spawnSync(command, args, { cwd: root, env, stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const demoUrl = process.env.DATABASE_URL;
const testUrl = resolveTestUrl(demoUrl);

if (demoUrl && dbName(demoUrl) === dbName(testUrl)) {
  fail(`DB test (${dbName(testUrl)}) sama dengan DB demo. Set TEST_DATABASE_URL ke database lain.`);
}

await ensureDatabase(testUrl);

const env = { ...process.env, DATABASE_URL: testUrl };
run(process.execPath, [join(root, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], env);
run(process.execPath, ["--import", "tsx", join(root, "scripts", "seed.ts"), "--reset"], env);

const testFiles = readdirSync(join(root, "tests"))
  .filter((file) => file.endsWith(".test.ts"))
  .map((file) => join(root, "tests", file));
run(process.execPath, ["--import", "tsx", "--test", ...testFiles], env);
