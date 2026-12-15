export function Privacy() {
  return (
    <article lang="en" className="space-y-4 text-base leading-relaxed [&_h2]:font-bold">
      <p>Draft for developer review before publication — 2026-12-15.</p>
      <h2>English</h2>
      <p>
        FlowStep processes routine names, step text, durations, timer and session state, language
        and recent completion/cancellation history to provide its features. The production app is
        designed to store these in Even Hub SDK local storage on your device. No account,
        independent server, advertising, custom analytics, AI processing or cloud sync is
        implemented. Do not enter secrets or sensitive personal information. Even Realities may
        process data under its own policies.
      </p>
      <p>
        FlowStep stores up to 100 history entries and displays the latest 10. Deleting a routine
        leaves its name, start and end times, and outcome in history. To clear all saved data,
        including history, choose Settings → Delete all local data and confirm. Host storage
        encryption, backup behavior and physical secure erasure are not guaranteed by FlowStep. For
        questions, use the project's GitHub Issues; issues are public, so do not disclose personal
        data.
      </p>
      <h2 lang="ja">日本語</h2>
      <p lang="ja">
        FlowStepはルーティン名・手順・タイマー・実行状態・言語・最近の履歴を機能提供のために処理し、製品版ではEven
        Hub SDK
        Storageを利用して端末内に保存する設計です。独自サーバー、アカウント、広告、独自アクセス解析、AI処理、クラウド同期はありません。秘密情報や機微な個人情報を入力しないでください。Even
        Realities側の処理は同社のポリシーに従います。
      </p>
      <p lang="ja">
        履歴は最新100件まで保存し、直近10件を表示します。ルーティンを削除しても、名前、開始・終了時刻、完了またはキャンセルの記録は履歴に残ります。履歴も含めて消すには、「設定」で「端末内データを全削除」を選び、削除を確定してください。端末やホストによる暗号化・バックアップ・物理的消去はFlowStepが保証するものではありません。問い合わせはGitHub
        Issuesへ（公開のため個人情報は記載しないでください）。
      </p>
    </article>
  );
}
