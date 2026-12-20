# Web事例の対象製品Lab採用レビュー

この文書と `labs/drafts/` は起動用Registryへ登録する前の草稿です。5件とも対象製品の旧版イメージを使う構成案で、現時点では受講画面のDEPLOYから起動できません。現在の画面は教材用の架空の記録を配信します。

## 採用候補

Vulhubの固定コミット `45b1db10b7d45f20013686aa8e5cdf03893eb72d` で各Composeと説明を確認しました。草稿Composeはイメージをdigestで固定し、公開ポートをループバックに限定しました。利用時はRunnerの共通安全検査と実行上限を適用します。イメージdigestは2026年12月20日にDocker Hubのmanifestから取得しました。

| 教材案 | CVE | 対象製品と版 | 固定した上流構成 | 草稿Compose |
| --- | --- | --- | --- | --- |
| Strutsの更新と配備 | CVE-2017-5638 | Apache Struts 2.3.30 | [Vulhub s2-045](https://github.com/vulhub/vulhub/tree/45b1db10b7d45f20013686aa8e5cdf03893eb72d/struts2/s2-045) | [草稿](../../labs/drafts/struts2-s2-045/docker-compose.yml) |
| Log4Shellの依存関係 | CVE-2021-44228 | Apache Solr 8.11.0に含まれるLog4j | [Vulhub Log4j](https://github.com/vulhub/vulhub/tree/45b1db10b7d45f20013686aa8e5cdf03893eb72d/log4j/CVE-2021-44228) | [草稿](../../labs/drafts/log4j-cve-2021-44228/docker-compose.yml) |
| Next.jsの認可 | CVE-2025-29927 | Next.js 15.2.2 | [Vulhub Next.js](https://github.com/vulhub/vulhub/tree/45b1db10b7d45f20013686aa8e5cdf03893eb72d/next.js/CVE-2025-29927) | [草稿](../../labs/drafts/nextjs-cve-2025-29927/docker-compose.yml) |
| Spring MVCの更新 | CVE-2022-22965 | Spring Web MVC 5.3.17 | [Vulhub Spring4Shell](https://github.com/vulhub/vulhub/tree/45b1db10b7d45f20013686aa8e5cdf03893eb72d/spring/CVE-2022-22965) | [草稿](../../labs/drafts/spring-cve-2022-22965/docker-compose.yml) |
| Gatewayの経路管理 | CVE-2022-22947 | Spring Cloud Gateway 3.1.0 | [Vulhub Gateway](https://github.com/vulhub/vulhub/tree/45b1db10b7d45f20013686aa8e5cdf03893eb72d/spring/CVE-2022-22947) | [草稿](../../labs/drafts/spring-cve-2022-22947/docker-compose.yml) |

MOVEit TransferとHTTP/2 Rapid Resetの教材は、対象製品を起動できる構成へ差し替えることをユーザーと確認済みです。MOVEit Transferは[Progressの製品案内](https://www.progress.com/moveit)でWindows Server向けとされています。HTTP/2 Rapid Resetは複数製品に影響するため、現在の教材のままでは対象製品の版を固定できません。

## 残る確認

- @Saku0512 が各上流構成、イメージの来歴、ライセンス、ポート、起動時の通信と必要なメモリをレビューする。
- @yui-szk がStrutsの版の違い、Log4jのSolr上での動作、および差し替える2教材の出典・説明・修正比較をレビューする。教材の現在の選択式シミュレーションを実HTTP観察に合わせて更新する。
- レビュー済みComposeを固定Gitリビジョンに置き、各ManifestとRegistry indexを登録する。UIはLesson参照から共通の `/api/labs` にPrepare、明示確認後にStart、Status、Stop、Deleteを送る。起動前後のManifest、Lockfile、Compose、イメージdigestの検証を保つ。
- Docker統合テストは専用の無害なfixtureで行う。旧版の対象製品を起動する確認は隔離した検証環境で別途行う。
