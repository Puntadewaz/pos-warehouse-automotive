import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { getAiMode, DEMO_EXAMPLE_QUERIES } from "@/lib/ai-mode";
import { formatDateIdShort } from "@/lib/time";
import { formatRupiah } from "@/lib/money";
import { parseDemoQuery, rankCandidates, scoreItem, demoSearch, type VehicleRef } from "@/services/ai-demo-search";
import { buildDunningMessage, dunningDrafts, reorderSuggestions, stockAlerts, type DunningInvoice } from "@/services/paket-pintar";
import { reorderQty } from "@/services/dashboard";
import { describeInterpretation } from "@/services/ai-search";
import { VEHICLES } from "../scripts/seed-data";

const VEHICLE_REFS: VehicleRef[] = VEHICLES.map((v) => ({ brand: v.brand, model: v.model }));

describe("mode AI", () => {
  test("default is demo; only the exact value live (any case, trimmed) enables live", () => {
    assert.equal(getAiMode(undefined), "demo");
    assert.equal(getAiMode(""), "demo");
    assert.equal(getAiMode("demo"), "demo");
    assert.equal(getAiMode("garbage"), "demo");
    assert.equal(getAiMode("LIVE"), "live");
    assert.equal(getAiMode(" live "), "live");
  });

  test("example queries all parse to at least one recognised filter", () => {
    for (const query of DEMO_EXAMPLE_QUERIES) {
      const { parsed } = parseDemoQuery(query, VEHICLE_REFS);
      const recognised = Boolean(parsed.brand || parsed.model || parsed.year || parsed.category);
      assert.ok(recognised, `no filter recognised for "${query}"`);
    }
  });
});

describe("pembacaan kalimat (tanpa database)", () => {
  test("kampas rem depan Avanza 2015 -> rem, depan, Toyota Avanza, 2015", () => {
    const { parsed, position, keywords } = parseDemoQuery("kampas rem depan Avanza 2015", VEHICLE_REFS);
    assert.equal(parsed.brand, "Toyota");
    assert.equal(parsed.model, "Avanza");
    assert.equal(parsed.year, 2015);
    assert.equal(parsed.category, "REM");
    assert.equal(position, "depan");
    assert.deepEqual(keywords, ["kampas", "rem", "depan"]);
  });

  test("is deterministic: the same input gives the same reading", () => {
    const first = parseDemoQuery("busi Innova", VEHICLE_REFS);
    const second = parseDemoQuery("busi Innova", VEHICLE_REFS);
    assert.deepEqual(first, second);
  });

  test("brand alone is read without a model", () => {
    const { parsed } = parseDemoQuery("toyota kampas rem", VEHICLE_REFS);
    assert.equal(parsed.brand, "Toyota");
    assert.equal(parsed.model, null);
  });

  test("unknown text yields no filters but never throws", () => {
    const { parsed, keywords } = parseDemoQuery("xyzzy", VEHICLE_REFS);
    assert.equal(parsed.brand, null);
    assert.equal(parsed.model, null);
    assert.equal(parsed.year, null);
    assert.equal(parsed.category, null);
    assert.deepEqual(keywords, ["xyzzy"]);
  });

  test("prototype keys such as constructor are not mistaken for category hints", () => {
    const { parsed } = parseDemoQuery("constructor", VEHICLE_REFS);
    assert.equal(parsed.category, null);
  });

  test("year outside 1980-2100 is ignored", () => {
    const { parsed } = parseDemoQuery("rem Avanza 1975", VEHICLE_REFS);
    assert.equal(parsed.year, null);
  });
});

describe("peringkat hasil (tanpa database)", () => {
  const items = [
    { id: "3", name: "Kampas rem belakang", oemNumber: "SP-R002", aftermarketNumber: null },
    { id: "2", name: "Kampas rem depan premium", oemNumber: "SP-R021", aftermarketNumber: null },
    { id: "1", name: "Kampas rem depan", oemNumber: "SP-R001", aftermarketNumber: null },
    { id: "4", name: "Aki 45Ah", oemNumber: "SP-L001", aftermarketNumber: null },
  ];

  test("the part matching every keyword ranks first; unrelated parts are dropped", () => {
    const ranked = rankCandidates(items, ["kampas", "rem", "depan"]).map((i) => i.name);
    assert.equal(ranked[0], "Kampas rem depan");
    assert.ok(!ranked.includes("Aki 45Ah"));
  });

  test("with no keywords the original order is kept", () => {
    assert.deepEqual(rankCandidates(items, []).map((i) => i.id), ["3", "2", "1", "4"]);
  });

  test("a numeric keyword can match the part number", () => {
    assert.equal(scoreItem({ name: "Kampas", oemNumber: "SP-REM001", aftermarketNumber: null }, ["rem001"]), 2);
  });

  test("prefix matching does not match inside another word (rem vs premium)", () => {
    assert.equal(scoreItem({ name: "Kampas rem depan premium", oemNumber: "X", aftermarketNumber: null }, ["prem"]), 1);
    assert.equal(scoreItem({ name: "Kampas premium", oemNumber: "X", aftermarketNumber: null }, ["rem"]), 0);
  });
});

describe("penjelasan dan pesan (tanpa database)", () => {
  test("reorder suggestion is two times the minimum minus the current stock", () => {
    assert.equal(reorderQty(10, 30), 50);
    assert.equal(reorderQty(0, 5), 10);
  });

  test("interpretation lists category, position, vehicle and year", () => {
    const { parsed, position } = parseDemoQuery("kampas rem depan Avanza 2015", VEHICLE_REFS);
    assert.equal(
      describeInterpretation(parsed, { position }),
      "kategori rem, posisi depan, Toyota Avanza, tahun 2015",
    );
  });

  test("formats dates in Indonesian and in UTC, regardless of server zone", () => {
    assert.equal(formatDateIdShort(new Date("2027-01-02T00:00:00.000Z")), "2 Jan 2027");
    assert.equal(formatDateIdShort(new Date("2026-12-19T00:00:00.000Z")), "19 Des 2026");
  });

  test("the message says 'lewat jatuh tempo' only for overdue invoices", () => {
    const invoices: DunningInvoice[] = [
      { number: "INV-1", outstanding: 100_000, dueDate: "2026-11-01", overdue: true },
      { number: "INV-2", outstanding: 50_000, dueDate: "2027-01-02", overdue: false },
    ];
    const message = buildDunningMessage("Bengkel Uji", invoices, 150_000);
    const lineOf = (number: string) => message.split("\n").find((line) => line.includes(`Nota ${number}:`)) ?? "";
    assert.ok(lineOf("INV-1").includes("sudah lewat jatuh tempo 1 Nov 2026"));
    assert.ok(lineOf("INV-2").includes("jatuh tempo 2 Jan 2027"));
    assert.ok(!lineOf("INV-2").includes("lewat"));
    assert.ok(message.includes(`Total sisa tagihan: ${formatRupiah(150_000)}.`));
  });
});

describe("contoh dari data seed (perlu database)", () => {
  // Setiap contoh di DEMO_EXAMPLE_QUERIES harus memberi hasil teratas yang masuk akal.
  const expectedTop: Record<string, (name: string) => boolean> = {
    "kampas rem depan Avanza 2015": (name) => name === "Kampas rem depan",
    "busi Innova": (name) => name === "Busi iridium",
    "shockbreaker depan Avanza": (name) => name.startsWith("Shockbreaker depan"),
    "filter oli Xpander": (name) => name === "Filter oli",
  };

  for (const query of DEMO_EXAMPLE_QUERIES) {
    test(`"${query}" returns a sensible top result labelled as demo`, async () => {
      const result = await demoSearch(query);
      assert.equal(result.source, "demo");
      assert.ok(result.items.length >= 1, "expected at least one result");
      assert.ok(expectedTop[query](result.items[0].name), `unexpected top result: ${result.items[0].name}`);
    });
  }

  test("demo search is deterministic across runs", async () => {
    const a = await demoSearch("kampas rem depan Avanza 2015");
    const b = await demoSearch("kampas rem depan Avanza 2015");
    assert.deepEqual(a.items.map((i) => i.id), b.items.map((i) => i.id));
  });

  test("demo search with an unmatched word returns an empty list, not an error", async () => {
    const result = await demoSearch("sambal terasi");
    assert.equal(result.source, "demo");
    assert.equal(result.items.length, 0);
  });

  test("Paket Pintar data loads without throwing and has the expected shape", async () => {
    const drafts = await dunningDrafts();
    for (const draft of drafts) {
      assert.ok(draft.message.startsWith(`Halo ${draft.customerName},`));
      assert.ok(draft.totalOutstanding > 0);
    }

    const alerts = await stockAlerts();
    for (const alert of alerts) assert.notEqual(alert.diffQty, 0);

    const suggestions = await reorderSuggestions();
    for (const s of suggestions) {
      assert.ok(s.suggestQty > 0);
      assert.ok(s.stock <= s.minStock);
    }
  });
});
