# FlowStep のリリース手順

リリース担当者が Release Please の PR を `main` にマージすると、CI が検証と GHCR への配布を終えた後、[GitHub Releases](https://github.com/lalalasyun/flow-step/releases) にタグ、変更履歴、EHPK、チェックサムを公開します。Even Hub への申請とストア公開は別途行います。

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

## 3. 公開したファイルを確認する

1. マージ後の CI で Release Please ジョブが成功したことを確認します。GitHub Releases で `vX.Y.Z` のタグがマージ後のコミットを指し、変更履歴と `flowstep.ehpk`、`flowstep.ehpk.sha256` がそろっていることを確認します。
2. 両ファイルを同じフォルダーにダウンロードします。PowerShell では次のコマンドで照合します。Linux では `sha256sum --check flowstep.ehpk.sha256` を実行します。

   ```powershell
   $actual = (Get-FileHash .\flowstep.ehpk -Algorithm SHA256).Hash
   $expected = (Get-Content .\flowstep.ehpk.sha256 -Raw).Split(' ')[0]
   if ($actual -ne $expected) { throw 'SHA-256 mismatch' }
   ```

3. [検証記録](../release/README.md) にタグ、コミット、CI の URL、実行の Summary にある [GHCR のダイジェスト](distribution.md)、EHPK の SHA-256 を残します。Even Hub に申請するときは、このファイルで [実機と Beta の確認](../release/qa.md) を行い、[申請チェックリスト](release.md) に従います。

## 公開が進まないとき

- PR が出ない場合は、対象コミットの件名、CI の結果、Actions の権限、未処理の `autorelease: pending` ラベルを確認します。[Release Please のトラブルシューティング](https://github.com/googleapis/release-please#step-2-ensure-no-autorelease-pending-or-autorelease-triggered-label-in-an-old-pr) も参照してください。
- タグも Release も作成される前に処理が失敗した場合は、原因を解消し、対象の SHA が引き続き `main` の先頭なら、元の push の実行画面から失敗したジョブを再実行します。
- タグだけがある場合、添付が欠けている場合、SHA やバージョンが一致しない場合は配布と申請を止めます。作成済みの Release では再実行しても添付処理が走らないため、対象のタグ、CI ログ、ダイジェストを記録して管理者に復旧を依頼してください。タグの付け替えや別ビルドへの差し替えは行いません。
