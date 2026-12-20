const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");
const { validateLesson } = require("./validate");

test("File Browser Lesson matches the schema and only references its designated Lab ID", () => {
  const lesson = JSON.parse(
    fs.readFileSync(path.join(__dirname, "filebrowser-auth-hook.json"), "utf8"),
  );
  assert.deepEqual(validateLesson(lesson), []);
  assert.deepEqual(
    lesson.spec.labs.map(({ ref, labId, purpose }) => ({ ref, labId, purpose })),
    [
      { ref: "vulnerable", labId: "vulhub/filebrowser-cve-2026-54088", purpose: "reproduce" },
      { ref: "fixed", labId: "vulhub/filebrowser-cve-2026-54088", purpose: "compare-fix" },
    ],
  );
});

const webCases = {
  "struts-rollout": "CVE-2017-5638",
  "log4j-packaging": "CVE-2021-44228",
  "moveit-recovery": "CVE-2023-34362",
  "http2-termination": "CVE-2023-44487",
  "nextjs-authorization": "CVE-2025-29927",
};

for (const [name, cve] of Object.entries(webCases)) {
  test(cve + " の教材は演習と評価基準を含み、指定されたブラウザ演習だけを参照する", () => {
    const lesson = JSON.parse(
      fs.readFileSync(path.join(__dirname, "web-cases", name + ".json"), "utf8"),
    );
    assert.deepEqual(validateLesson(lesson), []);
    const { metadata, spec } = lesson;
    assert.equal(metadata.id, "web/" + name);
    assert.equal(spec.evidence.cves[0], cve);
    assert.deepEqual(spec.labs, [
      { ref: "vulnerable", labId: "browser/" + name, purpose: "reproduce" },
      { ref: "fixed", labId: "browser/" + name, purpose: "compare-fix" },
    ]);
    assert.deepEqual(
      spec.steps.map((step) => step.id),
      ["predict", "observe", "compare", "verify"],
    );
    assert.deepEqual(
      spec.assessment.map((q) => q.id),
      ["cause", "evidence", "transfer"],
    );
    for (const question of spec.assessment) {
      assert.ok(question.answerExample.trim());
      assert.ok(question.criteria.length >= 2);
    }
  });
}
