# 受講UI

## Web事例の教材

受講画面の「教材を選ぶ」で「Web事例」を選ぶと、5教材（計80分）に絞り込める。File Browserと共通の6章構成で、「学習を開始する」から順に読み進める。各事例にCVEレコードと出典を掲載する。表示する版は当時の修正を学ぶためのもので、現在の導入推奨版は各製品の最新の案内で確認する。

| 事例 | テーマ | 確認すること |
| --- | --- | --- |
| Apache Struts 2（CVE-2017-5638） | 更新漏れ | 2台の窓口への反映と添付受付の両立 |
| Log4Shell（CVE-2021-44228） | 推移的な依存関係 | 同梱されたCoreと後続のCVE-2021-45046への対応 |
| MOVEit Transfer（CVE-2023-34362） | 復旧判断 | 更新記録と事故対応の完了記録の確認 |
| HTTP/2 Rapid Reset（CVE-2023-44487） | 可用性 | 終端の異なる経路ごとの対策状況 |
| Next.js（CVE-2025-29927） | 認可 | 修正適用とデータ取得時の所有者確認 |

修正前の確認、架空の記録での再現、処理の見直し、コード修正、公式の修正方針との照合、修正前後の比較の順に進む。コード修正では教材用の判定式を文字列として照合する。入力コードは実行しない。最後の章の確認課題3問は教材別で、完了後は共通の4問で[まとめノート](../docs/training/learning-summary-notes-v1.md)を作成できる。

### ローカル演習環境

統合起動（`npm run web:start` または `npm run web:dev`）では、教材上部に「演習環境　Docker」と表示する。「DEPLOY」で説明を読み、確認して起動すると、Go Runnerが教材ごとにDocker Composeで静的な教材配信サーバーとプロキシを作成する。起動するのはApache HTTP ServerとCaddy。各CVEの対象製品は起動せず、架空の配備記録を使って対策の判断を練習する。

初回は固定したイメージの取得に時間がかかることがある。「RUNNING」の横に配信元の `127.0.0.1` とポートが表示される。Web単体起動時は「プレビュー」と表示し、Dockerを使わない。統合起動で接続に失敗してもプレビューへは切り替わらない。演習APIが見つからない場合、Webのビルド後に古いWebプロセスを終了して統合版を起動し、ページを再読み込みする。

- 「RUNNING」ではStep 2の観察とStep 6の修正比較をそれぞれ別タブで開ける。設定を変えて「変更を検証する」を押し、元の教材の該当する章で「演習結果を取り込む」を選ぶ。教材内の検証も接続中はサーバーで行う。
- 「STOP」で検証を停止し、「DEPLOY」で記録を保持して再開する。再開前の別タブは無効になるため、教材から開き直す。
- 「DESTROY」でこの教材の演習セッションと専用コンテナを削除する。統合版では停止中を含め同時に5件まで保持する。最初の起動から60分経過するか、Webサーバーが終了した場合もセッションを破棄する。タブを閉じるだけでは停止しない。
- 起動前の「READY」では従来の単独練習ができる。停止中や接続エラーのときは検証を無効化する。

[演習セッション](practice.mjs) はWebサーバー内で教材・ブラウザごとに分け、Step 2とStep 6の直近の設定と結果をメモリで保持する。[演習データと判定処理](src/learner/web-cve-labs.ts) は単独練習と共通。受講者が操作するデータは3項目の選択番号だけを送り、予想・観察メモ・判定式・回答を送信しない。画面から実行コマンド、ファイルパス、接続先を指定する機能はない。

[Runner](../backend/internal/runtime/practice.go) は教材ごとの全選択肢を含むJSONをSHA-256で照合し、専用コンテナに静的ファイルとして配置する。検証ごとに選択した設定の記録をHTTPで取得し、内容の一致を確認する。教材データを変更した場合は固定値と内容を併せてレビューする。専用のDocker統合テストは `REPROKIT_RUN_DOCKER_TESTS=1 npm run verify:full` で実行できる。

予想・設定・検証結果の表示状態・観察メモ・判定式・回答はこのブラウザの `reprokit:web-lessons:<教材ID>@<版>` に保存する。進捗は同じキーの末尾に `:steps` を付けて記録する。Step 2とStep 6は設定を別々に保存する。以前の演習記録があれば設定・検証結果の表示状態・メモを引き継ぐ。実際の機密情報を入力しない。「初期値に戻す」は表示中の章の設定と検証結果だけを初期化する。演習セッションを削除してもブラウザに保存した記録は残る。Registryの実行用Labや研修管理の提出・完了判定からは独立している。

[教材原稿](../lessons/web-cases/) と [講師用の進行ガイド](../docs/training/web-case-facilitator-guide.md) を参照。[配信用データの生成処理](scripts/web-lessons.mjs) は対象の5件を明示し、回答例と評価基準を除いてビルドする。定期取得したCVE情報の草稿は自動で配信しない。

## Reactサンプル画面

教材一覧、分野フィルター、6つの学習フェーズ、Lab操作ダイアログ、進捗、表示切替を再現する。
教材詳細は縦のナビゲーションと、上から読み進める構成にする。
初めて教材を開くと概要を表示し、「学習を開始する」でStep 1を下に表示する。
「次へ」で次の章を下へ追加し、滑らかにスクロールして移動する。
移動先は直前の章の下端を本文領域の上端へそろえ、次章の導入と余白が見える位置とする。
PCではナビゲーションの上端と教材タイトルをそろえ、教材一覧への戻るボタンをナビゲーションの上に置く。
表示済みの章と操作結果を残し、スクロールやナビゲーションから読み返せる。
スクロール中の現在位置をナビゲーションへ反映し、未表示の章は「次へ」で順番に開く。
OSで動きを減らす設定が有効な場合は、アニメーションを省いて移動する。
幅1,000px以下では学習ナビゲーションをヘッダーのハンバーガーメニューに収める。
ヘッダーはスクロール中も上部に固定し、章の選択後はメニューを閉じて見出しへ移動する。
メニューはEscapeキーと閉じるボタンでも閉じられる。
Labの説明・観察結果は教材用の表示データを使うが、DEPLOY・STOP・DESTROYは固定済みのRunner APIを操作する。
Runnerの接続先がない場合、Lab操作は成功表示に切り替わらない。従来の詳細な受講画面は `/runner`、管理画面は `/admin` に残している。

RunnerなしでReact画面を確認する場合は `npm --prefix web run dev:external` を実行する。
開発配信では初回アクセス時にReactと全画面のTailwind CSSをビルドする。ソース変更後はサーバーを再起動する。
`npm run web:build` は全画面のJavaScript、CSS、フォントを `web/dist/generated/` に同梱する。
フォントはサンプルと同じNoto Sans JP / IBM Plex Monoを使用し、Google Fontsへの通信は不要。

`src/learner/main.tsx` が状態管理、`lesson-views.tsx` が一覧と各学習フェーズ、
`lab-modal.tsx` が確認ダイアログ、`lesson-data.ts` がサンプルの固定データを担当する。
「影響を受けるデータ」は各教材の `affectedData` に `{ type, content }` の配列で設定する。
空配列または未設定なら「-」と表示する。
`src/learner/learner.css`、`src/shared/base.css`、`src/admin/admin.css` はTailwind CSSの `@apply` で各画面のスタイルを定義する。
共通の読み込みと色の対応は `src/shared/tailwind.css` に置き、既存のライト・ダークテーマのCSS変数を参照する。
既存のブラウザ標準スタイルを維持するためPreflightは読み込まない。
フォント、テーマ値、独自アニメーションなどは通常のCSSで定義する。
`scripts/frontend.mjs` がPostCSSとTailwindをesbuildへ組み込み、
`generated/app.css`、`generated/runner.css`、`generated/admin.css` を生成する。
画面へユーティリティクラスを直接追加することもできる。HTMLと `src/` 内のコードが検出対象になる。
HTMLの直接挿入は使わず、JSXで描画する。

## ディレクトリ構成

```text
web/
├── src/
│   ├── learner/              # React受講画面（/）
│   │   ├── main.tsx          # 入口と状態管理
│   │   ├── lesson-views.tsx  # 教材一覧・詳細・Lab表示
│   │   ├── lab-modal.tsx     # Lab操作の確認ダイアログ
│   │   ├── lesson-data.ts    # サンプル教材データ
│   │   └── learner.css
│   ├── runner/              # Runner接続画面（/runner）
│   │   └── main.ts
│   ├── admin/               # 研修管理画面（/admin）
│   │   ├── main.ts
│   │   ├── assignment-model.ts
│   │   └── admin.css
│   └── shared/              # 画面間で使うAPI・保存処理・スタイル
│       ├── study-api.ts
│       ├── storage.ts
│       ├── base.css         # Runner・管理画面の共通スタイル
│       └── tailwind.css
├── assets/                  # ロゴなどの静的素材
├── scripts/                 # ビルド・構文検査
├── tests/                   # Node.jsテスト（対象モジュールと同じ名前）
│   └── e2e/                 # Playwrightテストと補助処理
├── index.html               # React受講画面のHTML
├── runner.html
├── admin.html
├── server.mjs               # 静的配信とRunnerへの転送
├── practice.mjs             # Web事例のローカル演習セッション
└── launch.mjs               # Go RunnerとWebの起動
```

画面ごとの入口は `main.ts` / `main.tsx`、その他のファイル名は役割を表すkebab-caseにそろえる。
`generated/` と `dist/` はビルド生成物で、直接編集しない。

## TypeScriptの型検査と配信

`src/` のブラウザコードはTypeScriptとTSXで記述する。
`tsconfig.json` の `strict` を有効にし、`npm --prefix web run typecheck` で型を検査する。
型検査は `lint` にも含まれ、ルートの `npm run verify` と `npm run verify:full` から実行される。
esbuildは型を検査しないため、バンドル成功だけを型検査の代わりにしない。
型設定は[TypeScript公式のBundler向け設定](https://www.typescriptlang.org/docs/handbook/modules/guides/choosing-compiler-options)に合わせる。

`src/shared/types.ts` は既存Go APIに対応するブラウザ用の型であり、API契約や実行時検証を変更しない。
ReactのProps、画面状態、DOM操作にも型を付ける。
画面は `/generated/app.js`、`/generated/runner.js`、`/generated/admin.js` へバンドルし、開発配信でも同じ成果物を使う。
配布先へTSソースをコピーせず、ブラウザはJavaScriptだけを実行する。
Nodeの起動スクリプトとテストはJavaScriptのまま維持し、Nodeテストは `tsx` ローダーでTSモジュールを読み込む。

## Runner接続画面

File Browserの認証フック教材を、背景、予想、手動再現、観察メモ、原因と修正、確認課題、後片付けまで進めるローカルWeb UI。
受講UIと、実Go Runnerへ接続するローカル起動処理を含む。
HTTP契約と教材本文は変更しない。

## 開発と組み込み

Node.js 22以上、`backend/go.mod`で指定したGo toolchain、Gitが必要。
Labを起動する場合はDocker Engine 28以上とDocker Compose v2.36.1以上も必要になる。

リポジトリ直下から、依存関係の導入、ビルド、起動をまとめて行う場合は次を実行する。

```sh
npm run start
```

個別に実行する場合は、`npm ci`、`npm run web:install`、`npm run web:build`、`npm run web:start`の順に実行する。

開発時は `npm run web:dev` でソースを直接配信する。
`start`と`dev`は `backend/cmd/reprokit` を一時領域へビルドし、Go Runnerと教材APIを起動してからWebを起動する。
Runnerは `127.0.0.1` の空きポートへ待ち受け、接続先とトークンを親Webシェルだけが読む専用パイプへ渡す。
URLやトークンの手入力は不要。
トークンは端末やファイルへ出力しない。

同じ起動処理で研修管理APIも接続し、`/admin` に管理画面を公開する。
管理ユーザー名は `REPROKIT_ADMIN_USERNAME`（既定 `admin`）、パスワードは `REPROKIT_ADMIN_PASSWORD` で指定する。
パスワード未指定時は起動ごとに一時パスワードを生成して端末へ表示し、再起動時に失効する。
ログイン後はHttpOnly Cookieを使い、Runnerの管理トークン自体はHTML、JavaScript、Cookieへ渡さない。

OIDCを使う場合は、IdPへ `http://127.0.0.1:4173/api/admin/oidc/callback` をRedirect URIとして登録し、次の値をすべて指定する。

```sh
REPROKIT_OIDC_ISSUER=https://idp.example.com
REPROKIT_OIDC_CLIENT_ID=reprokit
REPROKIT_OIDC_CLIENT_SECRET=...
REPROKIT_OIDC_REDIRECT_URL=http://127.0.0.1:4173/api/admin/oidc/callback
REPROKIT_ADMIN_SUBJECT=<初期組織管理者のOIDC sub>
npm run web:start
```

認可コード、PKCE、state、nonceを使い、ID Tokenの署名、issuer、audience、有効期限をRunnerで検証する。
Client SecretとPKCE verifierはRunner外へ出さず、認証後のWebセッションには組織IDとユーザーIDだけを保持する。
OIDCから返る `sub` は、あらかじめ組織ユーザーへ登録されたSubjectと完全一致する必要がある。
新しい状態保存先では `REPROKIT_ADMIN_SUBJECT` を初期組織管理者へ設定する。
既存の状態保存先では、パスワードでログインして `POST /api/identity/users` からIdPのSubjectを持つ組織管理者を追加してからOIDCを有効にする。

起動時にはコミット済みのRegistryとFile Browser教材を同じHEADのスナップショットから検証する。
作業ツリーの未コミット教材や設定変更は公開対象へ混ぜない。
固定ソースの取得は最初の「Labを準備する」まで遅らせ、共通のResolver、Materializer、Core検査を通す。
起動時は前回のRunnerが残したリソースを回収する。教材を開くだけでは新たなコンテナは作られない。
準備もコンテナを起動しない。

保存先は `REPROKIT_STATE_DIR`、未指定なら `$XDG_STATE_HOME/reprokit`、XDG未指定なら `~/.local/state/reprokit`。
保存先とその `study/`、`labs/`、`practice/`、`training/`、`identity/` は実ディレクトリかつ権限0700に限定する。
受講状態、研修の割り当て・提出、Labの検証情報を保存し、プロセスを再起動しても復元する。
Ctrl+CでWebとRunnerを終了する。
親Webシェルのパイプが切れた場合もRunnerを終了する。
File BrowserのLabは演習後に画面で停止と削除を行う。Web事例のコンテナはアプリ終了時にも回収する。

既存Runnerへ接続する組み込み用途では、`REPROKIT_RUNNER_ORIGIN`と`REPROKIT_RUNNER_TOKEN`を起動元で設定し、`npm run web:start:external`を使う。
接続先は `http://127.0.0.1:<Runnerのport>`、トークンはRunnerが発行した値を指定する。
ソース配信には `dev:external` を使う。

Webシェルは既定で `http://127.0.0.1:4173` にだけ待ち受ける。
portを変える場合は起動元で `REPROKIT_WEB_PORT` を設定する。
ブラウザからは同じoriginの `/api/` を使い、シェルが起動時に固定したRunnerだけへ転送する。
Host、同一Origin、ローカルセッショントークンを検証し、転送先OriginもRunner自身のoriginへ固定する。
転送先のredirectはたどらず、CORSは許可しない。
接続設定がない場合、APIは503となり、`/runner` は再接続を案内する。
架空の教材やLab成功結果には切り替えない。

`dist/` は認証トークンや講師用回答を含まない静的成果物。
React画面には元HTMLのサンプル教材本文とデモ表示データを含む。
既存のWebシェルへ直接組み込む場合は、同じoriginで学習APIとRunner APIを提供し、信頼済みの初期化経路でHTMLの `meta[name="reprokit-session"]` にSessionTokenを設定する。
トークンを配布ファイルやlocalStorageへ保存しない。

## APIと保存

- 教材一覧、詳細、受講状態、段階的ヒント、回答保存は #10 の契約に従う。
  講師用の回答例や評価基準を要求しない。
- 初期対象は `command-injection/filebrowser-auth-hook`。
  カタログで公開されたVersionと、受講セッションが返す `vulnerable` / `fixed` 参照だけを使う。
- Prepareは取得、検査だけ。
  Startは検査済み、外部公開なしを確認し、確認ダイアログ後に `{confirmed:true}` を送る。
- StopとDeleteは別操作。
  削除は対象SessionとVolume方針を再表示し、既定は `retain`。
  削除後も状態取得と残存確認ができる。
- 回答は受講APIに保存する。
  全問保存後、ブラウザはStudy Session IDだけを研修APIへ渡し、Runnerが保存済み回答を提出物へ変換する。
  受講開始も固定されたローカル割り当てへ反映する。
  予想、観察、振り返りはブラウザの下書きに保存する。
  自由記述はLab操作へ転送しない。
- 受講IDとLab IDの対応をブラウザへ保存し、再読み込み後にAPIで状態を取得し直す。
  API一時障害で受講IDを捨てない。
- 自動更新は5秒間隔の状態取得のみ。
  準備、起動、停止、削除は明示操作で行う。
  学習記録を理解度の合格判定として表示しない。
- 管理画面は、公開済み教材、組織内の割り当て、割り当てごとの提出回答を取得する。
  認証済みの組織IDと管理者IDはRunner側で固定し、ブラウザ入力による別組織への切り替えを拒否する。
- 組織管理APIは `GET/POST /api/identity/users`、`PUT /api/identity/users/{id}/roles`、`POST /api/identity/users/{id}/disable`、`GET /api/identity/audit-events` を提供する。
  組織IDは認証セッションから確定し、別組織のIDを受け取らない。ユーザー作成・権限変更・無効化は組織管理者だけに許可し、認証成功・失敗とともに監査ログへ記録する。

## 検証

```sh
npm run web:lint
npm run web:test
npm run web:build
# Chromiumを初回だけ用意する場合
npm run web:browser:install
npm run web:test:e2e
# インストール済みChromeを使う場合
REPROKIT_TEST_BROWSER=chrome npm run web:test:e2e
# 専用環境でのみ、実LabをWeb UIから起動して比較する
npm run web:test:e2e:filebrowser
npm run verify:full
```

lintはTypeScriptのstrict型検査、NodeスクリプトのJavaScript構文検査、全画面のバンドル検査を実行する。
整形検査はルートの固定Prettierを使う `npm run format:check` が担当する。
全体検証スクリプトは `mapfile` を使うためBash 4以上が必要。
macOS標準Bash 3の場合は、Bash 4以上の `bin/` をPATHの先頭に指定して実行する。

HTTPテストはloopbackの一時サーバーだけを使う。
通常のブラウザテストは #9/#10 と同じ形式の受講者向けレスポンスをテスト内で返し、実際のDockerや脆弱Labを起動しない。
キーボードでの通し操作、明示起動のキャンセル、状態復元、失敗理由、Volume方針、小画面、非同期更新中のメモ保持を検証する。
スクリーンショットはシステム一時ディレクトリ内の `reprokit-web-<worktreeのhash>/learner-desktop.png` と `learner-mobile.png` に生成する。
生成JSONをルートのPrettier検査対象へ混ぜないため、テスト出力をソースツリー外に置く。

2026-10-17の確認結果（全体検証はBash 5.3で実行）：

```text
verify: full checks passed
Web tests: pass 14 / fail 0
Playwright (Chrome): 8 passed
Real Go Runner bootstrap and browser Prepare: PASS
```

Go APIの接続確認では、実際の学習APIとRunner HTTPハンドラーへWebシェル経由で接続した。
固定Lab参照、段階的ヒント、進捗8段階、回答3件の保存、明示操作と再読み込み後の復元を確認した。
実プロセスの起動テストでは本物のRunnerを使い、回答を保存してプロセス再起動後に復元した。
実ブラウザでも固定ソースを取得し、両版の接続先を持つ一つのSessionが安全性検査済みのpreparedになることを確認した。
起動リクエストは送っていない。
起動、停止、削除のHTTPテストでは実Coreと永続ストアを使い、Docker Providerだけを無害なテスト実装へ置き換えた。
Docker統合テストは明示的なオプトインをしていないためスキップした。

検証を追加するときの判断基準：

- 非同期のLab更新では学習本文を再描画しない。
  メモの入力ノードを保持し、遅延した状態取得で新しい操作結果を上書きしないことを確認する。
- Runnerの復元テストは保存ファイルの読み書きだけで済ませず、復元後の明示Startまで検証する。
  Lockfileに加え、Manifestと実行ファイルの参照が保存されていなければ起動時検証に失敗する。
- Host拒否は生のHTTP要求で検証する。
  fetchがHostを正規化する環境では、不正Hostを送ったつもりでも実際には正常な要求になる。

## 依存機能と未検証の範囲

- #10の学習APIと #13の固定Lab定義を含むmainをベースにしている。
  Web起動スクリプトがGoの起動口を呼び、実Runnerと学習APIを接続する。
- #13の比較Labは同じLab ID内に `vulnerable` / `fixed` の両serviceを持つ。
  Runnerが両方の安全な接続先を返した場合だけ両カードを同じSessionへ対応付け、表示する接続先を版ごとに分ける。
  起動、停止、削除が両版に適用されることを画面に明記する。
  一つの固定参照を使う現行 #9 でも準備リクエストを重複させない。
- 比較用の接続先がなければ修正版として推定しない。
  別Sessionの準備がRunnerで許可されない場合は失敗理由を表示する。
- `GET /api/labs/{id}/markers/{vulnerable|fixed}` は実行中のFile Browser比較Labに限定して
  `/tmp/success` を最大512 byte読む。service、パス、コマンドは固定であり、受講者入力をDocker操作へ渡さない。
  UIはこの承認済みの読取りだけで、脆弱版のマーカー作成と修正版での不在を表示する。
- 固定HTTP例はLessonの手順として表示する。
  送信先、コマンドを入力する画面やPoCの自動送信機能はない。
- `test:e2e:filebrowser` は `REPROKIT_RUN_FILEBROWSER_E2E=1` が必要な専用環境用テストである。
  Web UIからのPrepare/Start/Stop/Delete、固定ログイン入力、固定マーカーの脆弱版・修正版比較を行う。
  通常の`test:e2e`や`npm run verify:full`では起動しない。

このため、ブラウザテストの成功は実LabでCVEを再現、修正確認できたという意味ではない。
