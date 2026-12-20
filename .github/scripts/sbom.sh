#!/usr/bin/env bash
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
output="${1:?usage: bash .github/scripts/sbom.sh OUTPUT_DIRECTORY}"
mkdir -p "$output"
output="$(realpath "$output")"
revision="$(git rev-parse HEAD)"
work="$(mktemp -d)"
trap 'rm -r -- "$work"' EXIT

# 配布元のチェックサムと同じ値を固定し、検証後にだけ実行する。
version=1.58.0
digest=8bf6b1b9f1cd0b9eaca595f8f4b45f5d2815850a5b0f78d31fac0023772d24e8
curl --fail --silent --show-error --location --proto '=https' --retry 3 \
  "https://github.com/anchore/syft/releases/download/v$version/syft_${version}_linux_amd64.tar.gz" \
  --output "$work/syft.tar.gz"
echo "$digest  $work/syft.tar.gz" | sha256sum --check
tar -xzf "$work/syft.tar.gz" -C "$work" syft

# 教材本文、実Lab、ローカルのインストール結果を対象に含めない。
mkdir "$work/source"
shopt -s nullglob
cp --parents backend/go.mod backend/go.sum package-lock.json web/package-lock.json \
  lessons/package-lock.json .github/workflows/*.yml .github/workflows/*.yaml "$work/source"
go -C backend mod edit -json > "$work/module.json"
(
  cd "$work"
  export SYFT_CHECK_FOR_APP_UPDATE=false SYFT_JAVASCRIPT_INCLUDE_DEV_DEPENDENCIES=true
  ./syft scan dir:source --source-name Reprokit --source-version "$revision" \
    --override-default-catalogers go-module-file-cataloger,javascript-lock-cataloger,github-actions,file \
    -o syft-json=inventory.json -o cyclonedx-json=reprokit.cdx.json -o spdx-json=reprokit.spdx.json
)
node .github/scripts/check-sbom.mjs "$work" "$revision"
(
  cd "$work"
  sha256sum reprokit.cdx.json reprokit.spdx.json > SHA256SUMS
  cp reprokit.cdx.json reprokit.spdx.json SHA256SUMS "$output/"
)
echo "SBOMを $output に出力しました"
