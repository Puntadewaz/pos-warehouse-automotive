import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { getDraft, saveDraft } from "@/services/drafts";
import { isDraftKind, opnameDraftSchema } from "@/lib/draft-schemas";

async function makeUser() {
  return db.user.create({
    data: { email: `draft-${randomUUID()}@test.local`, name: "Uji Draf", passwordHash: "x" },
  });
}

describe("drafts", () => {
  test("a draft is private to the user who saved it", async () => {
    const owner = await makeUser();
    const other = await makeUser();
    await saveDraft(owner.id, "OPNAME", { note: "rahasia", counts: { p1: "3" }, reasons: {} });
    assert.equal(await getDraft(other.id, "OPNAME"), null);
    const mine = await getDraft(owner.id, "OPNAME");
    assert.deepEqual(mine?.payload, { note: "rahasia", counts: { p1: "3" }, reasons: {} });
  });

  test("saving again replaces the draft instead of adding a second one", async () => {
    const user = await makeUser();
    await saveDraft(user.id, "OPNAME", { note: "a", counts: {}, reasons: {} });
    await saveDraft(user.id, "OPNAME", { note: "b", counts: {}, reasons: {} });
    assert.equal(await db.draft.count({ where: { userId: user.id, kind: "OPNAME" } }), 1);
  });

  test("only known draft kinds are accepted", () => {
    assert.equal(isDraftKind("SALE"), true);
    assert.equal(isDraftKind("STOCK"), false);
  });

  test("opname draft rejects oversized counts", () => {
    const parsed = opnameDraftSchema.safeParse({ note: "", counts: { p1: "1".repeat(13) }, reasons: {} });
    assert.equal(parsed.success, false);
  });
});
