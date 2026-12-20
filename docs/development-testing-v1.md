# 開発・テスト環境 v0.1.0

> CIの実行内容は [ci.yml](../.github/workflows/ci.yml) と [検証スクリプト](../.codex/skills/reprokit-verify/scripts/verify.sh) を参照する。

## 開発環境

| 項目 | 採用する値 |
| --- | --- |
| 言語 | Go |
| Goの開発・CI基準 | **Go 1.27.5**（2026-12-08リリース、セキュリティ修正を含む） |
| `backend/go.mod` | `go 1.27`、`toolchain go1.27.5` |
| Node.js | 22以上（CIは24系） |
| 正式対応OS | Linux |
| CIの標準ランナー | Ubuntu 24.04 / amd64 |
| Docker Engine | **28.0.0以上** |
| Docker Compose | **v2.36.1以上**（`config --lock-image-digests`のサポートを基準） |
| Manifest対象 | `linux/amd64` / `linux/arm64`（arm64実行テストは対応ランナーで実施） |

Goはパッチレベルのセキュリティ修正に追従する。`toolchain`は開発の初期基準であり、将来の修正版へ更新する。

## GitHub Actionsで行うテスト

PR、`main` へのpush、Actions画面からの手動実行に対応する。同じPRに追加のpushがあれば、前の実行をキャンセルする。

| ジョブ | 検査内容 |
| --- | --- |
| Dependency review（PRのみ） | GitHubの[依存関係レビュー](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/manage-your-dependency-security/configure-dependency-review-action)を使い、開発用を含め、PRで新たに取り込む依存関係に既知のHigh・Criticalの問題がある場合は失敗とする。 |
| Supply chain and SBOM | 既存分を含む依存関係の取得元と固定方法を検査し、2形式のSBOMを生成・照合する。成功後に下の4ジョブを並列実行する。 |
| govulncheck | `backend/` 全体とテストが使うパッケージを[Goの公開アドバイザリ](https://pkg.go.dev/golang.org/x/vuln/cmd/govulncheck)と照合する。標準ライブラリを含め、該当するパッケージがある場合は失敗とする。 |
| npm audit | ルート、`web/`、`lessons/` のロックファイルを開発用依存も含めて検査する。[High以上で失敗](https://docs.npmjs.com/cli/v11/commands/npm-audit/#audit-level)とし、Moderate以下もログに残す。 |
| Go, Web and Lessons | Goモジュールの整合性、`go.mod`・`go.sum` の過不足、ルート・Web・教材のnpmパッケージの署名、教材のスキーマと内容を確認する。`npm run verify:full` で整形、Goのvet・テスト・競合検査、Webの型検査・テスト・ビルドを行う。 |
| Chromium E2E | Playwrightで受講画面、Runner接続画面、管理画面を操作する。Labの応答はテスト用データを使う。 |

Goテストには、危険なCompose設定の拒否、loopbackへの公開制限、固定リビジョンやファイルの整合性の検査、準備時にコンテナを起動しないことの確認が含まれる。
GitHubトークンの権限は `contents: read` に限定し、チェックアウト後のGit認証情報は残さない。追加のSecretは不要。
実LabのE2EとDocker統合テストはCIで無効にする。実Labの検証は専用VMで別途行う。

### 公開済みのアドバイザリとの照合

両ジョブはPRの差分に加えて既存の依存関係も対象にする。Goは `-scan=package` を使用し、該当する関数が実際に呼ばれるかまでは判定しない。
npmは署名検証とは別に3つのロックファイルを最後まで検査する。CIで依存関係の自動修正は行わない。
照合先への接続エラーもジョブの失敗として扱う。

### SBOMの範囲と取得方法

Actionsの実行結果で **Artifacts** から `reprokit-sbom-<コミットSHA>` をダウンロードする。保存期間は30日。PRではGitHubが検査したマージコミットのSHAを使う。
展開後に `sha256sum --check SHA256SUMS` で `reprokit.cdx.json`（CycloneDX 1.7）と `reprokit.spdx.json`（SPDX 2.3）の整合性を確認できる。

[生成スクリプト](../.github/scripts/sbom.sh) は[Syft](https://github.com/anchore/syft/releases/tag/v1.58.0)のバージョンと配布物のSHA-256を固定する。
[検査スクリプト](../.github/scripts/check-sbom.mjs) は次の依存関係が両方のSBOMに記録されたことを確認する。

- ルート、`web/`、`lessons/` の `package-lock.json` に記録された開発用・OS別を含むnpmパッケージ。取得元は認証情報を含まない `https://registry.npmjs.org` に限定し、SHA-512の整合性情報を必須とする。
- `backend/go.mod` の `require` にある各モジュール。`go.sum` に同じバージョンのモジュール本体のハッシュが必要。
- `.github/workflows/` でSyftが識別した外部Action。実際の `uses` に40桁のコミットSHAを要求する。

このSBOMはソース管理された依存関係を対象とする。配布バイナリ、OS、実Labのコンテナイメージ内のパッケージは含めない。
Ubuntu 24.04 / amd64では、リポジトリ直下から `bash .github/scripts/sbom.sh "$(mktemp -d)"` で同じ検査を実行できる。

### ローカルでの再実行

リポジトリ直下で次を実行する。署名検証にはnpmレジストリへの接続が必要。
PRの依存関係レビューはGitHub上でのみ実行する。

```bash
go -C backend mod download
go -C backend mod verify
go -C backend mod tidy -diff
git diff --exit-code -- backend/go.mod backend/go.sum
go -C backend run golang.org/x/vuln/cmd/govulncheck@v1.11.0 -show=version -scan=package -test ./...
for dir in . web lessons; do
  npm --prefix "$dir" audit --package-lock-only --include=dev --ignore-scripts --audit-level=high
  npm --prefix "$dir" ci --ignore-scripts --no-audit
  npm --prefix "$dir" audit signatures
done
npm --prefix lessons test
REPROKIT_RUN_DOCKER_TESTS=0 npm run verify:full
npm run web:browser:install -- --only-shell
REPROKIT_RUN_FILEBROWSER_E2E=0 npm run web:test:e2e
```

## Lab関連のテスト設計

今後の実装分を含む。無害な専用環境を使うDocker統合テストは明示的に選択した場合だけ実行する。

1. YAML厳格パース、Manifest JSON Schema、CVE ID・Lab ID・固定Git SHAの検証。
2. ManifestからRegistryを決定的に生成し、`registry/index.json`と一致することを確認。
3. Registry/Lockfile JSON Schema、参照ファイル一覧・digest/ハッシュ不一致・不正パスの否定テスト。
4. `gofmt`、`go -C backend vet ./...`、`go -C backend test ./...`、必要に応じ`go -C backend test -race ./...`。
5. CLIの候補0/1/複数、非対話エラー、`--offline`、同名インスタンス、失敗時ロールバックの統合テスト。
6. **無害な専用イメージと環境**によるDocker Compose起動・TCPチェック・停止・Volume保持・削除の検証。
7. 危険なCompose設定（`build`、privileged、Hostネットワーク、Bind Mount、未固定変数、外部ポート公開等）を拒否するテスト。

## 受け入れ条件

- `create`がコンテナを起動しないこと。
- イメージdigest、元Compose、解決済みCompose、参照ファイルの改変を検知して`start`を拒否できること。
- 同じLabから複数インスタンスを作成でき、他インスタンスのコンテナとVolumeを誤操作しないこと。
- ホスト公開が`127.0.0.1`限定で、未公開ポートの内部サービスにもTCPチェック可能であること。
- Volumeをデフォルト保持し、削除記録から所有関係を追えること。
- Registryのスナップショットが取得途中で更新されても別コミットのManifestと混ざらないこと。

参考：[Go公式リリース履歴](https://go.dev/doc/devel/release)、[Compose設定リファレンス](https://docs.docker.com/reference/cli/docker/compose/config)、[Dockerポート公開](https://docs.docker.com/engine/network/port-publishing)。
