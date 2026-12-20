import assert from "node:assert/strict";
import test from "node:test";
import { liveLessons } from "../scripts/frontend.mjs";

test("対象製品5件の受講用データは固定Labだけを参照し、講師用回答を含まない", async () => {
  const lessons = await liveLessons();
  assert.equal(lessons.length, 5);
  for (const { metadata, spec } of lessons) {
    const slug = metadata.id.slice("web-live/".length);
    assert.equal(metadata.id, "web-live/" + slug);
    assert.deepEqual(spec.labs, [
      { ref: "vulnerable", labId: "reprokit/" + slug, purpose: "reproduce" },
    ]);
    assert.equal(spec.steps.length, 6);
    assert.ok(spec.steps.every((step) => "hintCount" in step && !("hints" in step)));
    assert.ok(
      spec.assessment.every((question) => Object.keys(question).sort().join(",") === "id,question"),
    );
  }
  assert.doesNotMatch(JSON.stringify(lessons), /"(answerExample|criteria|hints)":/);
});
