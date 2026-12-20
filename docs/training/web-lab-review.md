# Web事例の対象製品Lab採用レビュー

5件の対象製品の旧版イメージを固定した構成をレビューし、`labs/approved/` とRegistryへ登録した。受講画面の「対象製品Lab」から共通RunnerでPrepare、明示確認後に起動できる。旧 `labs/drafts/` は採用時の記録として保持する。

## 採用した構成

Vulhubの固定コミット `45b1db10b7d45f20013686aa8e5cdf03893eb72d` で各Composeと説明を確認しました。承認済みComposeはイメージをdigestで固定し、公開ポートをループバックに限定しました。利用時はRunnerの共通安全検査と実行上限を適用します。イメージdigestは2026年12月20日にDocker Hubのmanifestから取得しました。

| 教材案 | CVE | 対象製品と版 | 固定した上流構成 | 承認済みCompose |
| --- | --- | --- | --- | --- |
| Strutsの更新と配備 | CVE-2017-5638 | Apache Struts 2.3.30 | [Vulhub s2-045](https://github.com/vulhub/vulhub/tree/45b1db10b7d45f20013686aa8e5cdf03893eb72d/struts2/s2-045) | [承認済み](../../labs/approved/struts2-s2-045/docker-compose.yml) |
| Log4Shellの依存関係 | CVE-2021-44228 | Apache Solr 8.11.0に含まれるLog4j | [Vulhub Log4j](https://github.com/vulhub/vulhub/tree/45b1db10b7d45f20013686aa8e5cdf03893eb72d/log4j/CVE-2021-44228) | [承認済み](../../labs/approved/log4j-cve-2021-44228/docker-compose.yml) |
| Next.jsの認可 | CVE-2025-29927 | Next.js 15.2.2 | [Vulhub Next.js](https://github.com/vulhub/vulhub/tree/45b1db10b7d45f20013686aa8e5cdf03893eb72d/next.js/CVE-2025-29927) | [承認済み](../../labs/approved/nextjs-cve-2025-29927/docker-compose.yml) |
| Spring MVCの更新 | CVE-2022-22965 | Spring Web MVC 5.3.17 | [Vulhub Spring4Shell](https://github.com/vulhub/vulhub/tree/45b1db10b7d45f20013686aa8e5cdf03893eb72d/spring/CVE-2022-22965) | [承認済み](../../labs/approved/spring-cve-2022-22965/docker-compose.yml) |
| Gatewayの経路管理 | CVE-2022-22947 | Spring Cloud Gateway 3.1.0 | [Vulhub Gateway](https://github.com/vulhub/vulhub/tree/45b1db10b7d45f20013686aa8e5cdf03893eb72d/spring/CVE-2022-22947) | [承認済み](../../labs/approved/spring-cve-2022-22947/docker-compose.yml) |

MOVEit TransferとHTTP/2 Rapid Resetの教材は、対象製品を起動できる構成へ差し替えることをユーザーと確認済みです。MOVEit Transferは[Progressの製品案内](https://www.progress.com/moveit)でWindows Server向けとされています。HTTP/2 Rapid Resetは複数製品に影響するため、現在の教材のままでは対象製品の版を固定できません。

## 運用と残る検証

ユーザーが5件の出典・ライセンス・設定・安全性のレビュー後に起動対象への登録を承認した。`labs/approved/` を固定Gitコミット `5c99ea811aaf28ecc0ad24e2783b216dbc72151c` に置き、RegistryのManifestはそのコミットを参照する。LessonからRegistry、Resolver、Materializer、Managerへの接続とPrepare時の安全検査は無害なProviderで検証する。Prepareはコンテナを起動しない。

5件とも、同じ配布元で対応する修正版イメージを確認できていない。ユーザーの指定に従い、現在は旧版のみを共通Runnerの起動対象とし、修正版Labは次の段階で作成・レビューする。画面内の修正比較は確認計画の作成に留め、修正版の実動作を表示しない。

実際の脆弱版の起動とHTTP応答の確認は隔離した専用環境で実施する。一般の `npm run verify:full` とCIでは起動しない。学習内容と管理画面との結合はLearning / Training担当のレビュー対象とする。
