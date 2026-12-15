# FlowStep のリリース手順

リリース担当者が Release Please の PR を `main` にマージすると、CI が検証と GHCR への配布を終えた後、[GitHub Releases](https://github.com/lalalasyun/flow-step/releases) にタグ、変更履歴、EHPK、チェックサム、ビルド情報を公開します。Even Hub への登録と Beta への切り替えは、担当者が手元の PC で別々に実行します。審査申請と一般公開には開発者ポータルを使います。

## 初期設定

- リポジトリの Settings → Actions → General → Workflow permissions で **Allow GitHub Actions to create and approve pull requests** を有効にします。既定の権限は読み取りのままです。ワークフローは組み込みの `GITHUB_TOKEN` を使い、PR の承認とマージは人が行います。
- [設定ファイル](../release-please-config.json) の `bootstrap-sha` は 0.1.4 のコミット `87791dd` です。[マニフェスト](../.release-please-manifest.json) の初期値も `0.1.4` です。過去のタグは作らず、このコミットより後の変更を初回のリリースに含めます。

## 1. 変更をマージする

開発者は `main` に残るコミットの件名を [Conventional Commits](https://www.conventionalcommits.org/ja/v1.0.0/) に合わせます。Squash and merge を使う場合は、確定前に件名を確認してください。通常の変更ではバージョンを手で書き換えません。

| 件名の例                                     | 0.1.4 からの更新例                                |
| -------------------------------------------- | ------------------------------------------------- |
| `fix: タイマー再開時の残り時間を修正`        | 0.1.5                                             |
| `feat: 手順の並べ替えを追加`                 | 0.2.0                                             |
| `feat!: 保存形式の互換性を変更`              | 0.2.0（1.0.0 未満では破壊的変更もマイナーを更新） |
| `docs: 操作手順を更新`、`ci: 検証手順を更新` | これらの変更だけでは PR を作成しません            |

## 2. リリース PR を確認する

1. [FlowStep CI](https://github.com/lalalasyun/flow-step/actions/workflows/ci.yml) で `main` への push に対応する実行を開きます。`verify` と GHCR への配布が成功すると、Release Please がリリース対象の変更をまとめて PR を作成または更新します。手動実行ではリリース処理は動きません。
2. PR の `CHANGELOG.md` と差分を読み、`package.json`、`app.json`、`.release-please-manifest.json` のバージョンが一致することを確認します。パッケージ ID は `uk.lalalasyun.flowstep` のままです。
3. **Approve workflows to run** が表示されたら、差分を確認して実行を許可します。自動生成ファイルの書式に問題があれば、リリース PR のブランチで `vp fmt app.json CHANGELOG.md` を実行し、整形差分をコミットして同じ PR に push します。
4. 最新の PR で CI が成功し、公開の準備が整ったら、Release Please が作成した件名、本文、ラベルを保ってマージします。公開を確認するまで、ほかの変更を `main` にマージしないでください。

## 3. 手元の PC で配布の準備をする

リポジトリのルートで Node 24、Vite+、[GitHub CLI](https://cli.github.com/)、[ORAS](distribution.md) を使います。`vp install --frozen-lockfile` でプロジェクトの Even Hub CLI をインストールしてください。GitHub CLI でリポジトリと Actions を読み取れること、ORAS で GHCR から取得できることを確認します。Even Hub に未ログインの場合は、所有者の許可を得て `vp exec evenhub login` で対話ログインします。認証情報は Git や Actions に登録しません。

```powershell
vp run release:status
```

直近の GitHub Releases、リリース PR、Even Hub の審査状況と配布先が表示されます。`status` は審査状況、`channels` は配布先です。対象の Release が公開され、マージ後の CI が成功してから次へ進みます。

以下は `v0.2.0` の例です。各コマンドには対象のバージョンを `v` なしで指定します。

```powershell
vp run release:prepare 0.2.0
```

- `flowstep-build.json` に記録したコミット、CI 実行番号、GHCR のダイジェストを使い、タグ、`app.json`、`main` の CI 結果、GHCR のビルド情報を照合します。
- GitHub Releases と GHCR からそれぞれ `flowstep.ehpk` と `flowstep.ehpk.sha256` を取得し、両方のファイルとチェックサムを照合します。ローカルで再ビルドする必要はありません。
- `release/verified/v0.2.0/` に検証記録 `verified.json` と変更説明の下書き `changelog.txt` ができます。このフォルダーは Git の管理対象外です。再実行しても編集済みの説明は残ります。

## 4. 所有者の承認を得て Even Hub に登録する

対象バージョンと `verified.json` を確認します。`changelog.txt` を利用者向けに 1〜500 文字で整え、UTF-8 で保存します。[QA 手順](../release/qa.md) のシミュレーターとローカルでの確認を終え、所有者が対象と説明を承認したら実行します。

```powershell
vp run release:upload 0.2.0 --approve-upload
```

コマンドは配布物を再検証し、準備時の記録と一致した GHCR の EHPK を登録します。登録済みなら再送しません。どちらの場合も Even Hub から同じバージョンをダウンロードし、SHA-256 と登録状況を確認します。`uploaded: false` は既存の登録を照合したことを示します。

## 5. 実機で確認してから Beta に切り替える

Even App の **Me → Apps → Private builds** から対象バージョンをインストールし、G2 と R1 で動作を確認します。結果を記録し、所有者が Beta 配布を承認したら、次のコマンドを実行します。フラグは実機確認と承認を済ませたことを表します。

```powershell
vp run release:beta 0.2.0 --private-qa-passed --approve-beta
vp run release:status
```

対象は `Private` のビルドです。配布物と Even Hub のファイルを再照合し、Beta の配布先を切り替えます。すでに対象が Beta なら再設定しません。対象だけに `beta` が付いていることを確認します。

## 6. 審査を申請し、承認後に公開する

1. **Me → Beta tester** からインストールし、[Beta の実機テスト](../release/qa.md) を行います。[検証記録](../release/README.md) にタグ、コミット、CI の URL、GHCR のダイジェスト、EHPK の SHA-256 と実機の結果を残します。
2. [申請チェックリスト](release.md) を確認し、[開発者ポータル](https://hub.evenrealities.com/hub/uk.lalalasyun.flowstep/store-listing) で対象ビルドを選び、**Submit for review** で審査を申請します。コンテストに参加する場合は、申請前に [登録手順](../release/qa.md#execution-order) を確認します。
3. `vp run release:status` で審査状況を確認します。承認後、所有者がポータルで **Publish to Even Hub** を選び、公開ページと `public` のバージョンを確認します。

## 公開が進まないとき

- `Review in progress` の場合は審査結果を待ちます。FlowStep では審査中のビルドが一つでもあれば、新規登録と Beta の切り替えを止めます。
- アカウントは `lalalasyun`、権限は現在の `role: 1`、対象は `uk.lalalasyun.flowstep` に限定しています。アカウントや権限が一致しない場合は、所有者に確認してください。
- 通信が途切れた場合は、まず `release:status` で反映状況を確認します。検証記録、ハッシュ、登録内容が一致しない場合は作業を止め、実行ごとの保存先と CI の記録を調べます。検証記録の書き換えや別ファイルの再送は行いません。

- PR が出ない場合は、対象コミットの件名、CI の結果、Actions の権限、未処理の `autorelease: pending` ラベルを確認します。[Release Please のトラブルシューティング](https://github.com/googleapis/release-please#step-2-ensure-no-autorelease-pending-or-autorelease-triggered-label-in-an-old-pr) も参照してください。
- タグも Release も作成される前に処理が失敗した場合は、原因を解消し、対象の SHA が引き続き `main` の先頭なら、元の push の実行画面から失敗したジョブを再実行します。
- タグだけがある場合、添付が欠けている場合、SHA やバージョンが一致しない場合は配布と申請を止めます。作成済みの Release では再実行しても添付処理が走らないため、対象のタグ、CI ログ、ダイジェストを記録して管理者に復旧を依頼してください。タグの付け替えや別ビルドへの差し替えは行いません。
