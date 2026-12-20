import assert from "node:assert/strict";
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";

const [work, revision] = process.argv.slice(2);
const read = (file) => readFileSync(join(work, file), "utf8");
const json = (file) => JSON.parse(read(file));
const npm = new Set();
const go = new Set();
const actions = new Set();

// CIのOSでインストールされない任意依存や開発用パッケージも照合する。
for (const file of ["package-lock.json", "web/package-lock.json", "lessons/package-lock.json"]) {
  const { packages } = json("source/" + file);
  for (const [path, pkg] of Object.entries(packages)) {
    if (!path) continue;
    const name = pkg.name ?? path.split("node_modules/").at(-1);
    const label = `${file} ${name}`;
    const url = new URL(pkg.resolved);
    assert(
      url.protocol === "https:" &&
        url.host === "registry.npmjs.org" &&
        !url.username &&
        !url.password,
      label + " の取得元を確認してください",
    );
    assert.match(pkg.integrity, /^sha512-[A-Za-z0-9+/]{86}==$/, label + " にSHA-512が必要です");
    npm.add(`pkg:npm/${name}@${pkg.version}`);
  }
}

const mod = json("module.json");
const hashes = read("source/backend/go.sum").matchAll(/^(\S+ \S+) h1:[A-Za-z0-9+/]{43}=$/gm);
const sums = new Set(Array.from(hashes, (match) => match[1]));
for (const { Path, Version } of mod.Require) {
  assert(sums.has(`${Path} ${Version}`), `${Path} のモジュールハッシュがありません`);
  go.add(`pkg:golang/${Path}@${Version}`);
}

// SBOMの表示バージョンはコメント由来の場合があるので、実際のusesを検査する。
for (const pkg of json("inventory.json").artifacts) {
  if (pkg.type !== "github-action") continue;
  assert.match(pkg.metadata.value, /@[0-9a-f]{40}$/, pkg.name + " はコミットSHAで固定してください");
  actions.add(pkg.purl);
}
assert(actions.size > 0, "GitHub Actionsの依存関係を取得できませんでした");

const cdx = json("reprokit.cdx.json");
const spdx = json("reprokit.spdx.json");
assert.equal(cdx.bomFormat, "CycloneDX");
assert.equal(cdx.metadata.component.version, revision);
assert.equal(spdx.spdxVersion, "SPDX-2.3");
assert(spdx.packages.some((pkg) => pkg.name === "Reprokit" && pkg.versionInfo === revision));

function checkPackages(format, purls) {
  const found = new Set(purls.filter(Boolean).map(decodeURIComponent));
  for (const expected of [...npm, ...go, ...actions]) {
    assert(found.has(expected), `${format} に収録されていません ${expected}`);
  }
}
checkPackages(
  "CycloneDX",
  cdx.components.map((pkg) => pkg.purl),
);
checkPackages(
  "SPDX",
  spdx.packages.flatMap((pkg) =>
    (pkg.externalRefs ?? [])
      .filter((ref) => ref.referenceType === "purl")
      .map((ref) => ref.referenceLocator),
  ),
);

const summary = `### Reprokit SBOM

CycloneDX ${cdx.specVersion} / ${spdx.spdxVersion}

| 対象 | 照合済みの依存関係 |
| --- | ---: |
| npm（開発用・OS別を含む） | ${npm.size} |
| Go（go.mod） | ${go.size} |
| GitHub Actions | ${actions.size} |
`;
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
