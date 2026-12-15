# FlowStep — store submission

- Name: FlowStep
- Package ID: uk.lalalasyun.flowstep
- Category: Routines (challenge)
- Languages: English, Japanese
- Permissions: none
- Privacy URL: https://github.com/lalalasyun/flow-step/blob/main/PRIVACY.md
- Support: https://github.com/lalalasyun/flow-step/issues
- Developer display name: lalalasyun (owner to confirm in portal)

## English

- Tagline: One step at a time.
- Description: Create everyday routines on your phone and follow one action at a time on your glasses. Start a routine, complete steps, use optional countdowns, pause and resume. Choose a morning, work-start or evening template, or create your own. Routine data stays in local app storage. No account or cloud sync required.
- Release notes: Create and run personalized routines with optional step timers, pause and resume, and recent activity. Available in English and Japanese.
- Challenge fit: FlowStep reduces the need to take out a phone during repeated everyday tasks. The glasses show the current action and progress, with ring or glasses input for completion.

## 日本語

- キャッチコピー：次の行動に、集中する。
- 説明：スマートフォンで日常の手順を作成し、メガネで一つずつ確認できます。ステップごとのタイマー、中断・再開、実行履歴に対応。朝の準備、仕事開始、就寝前のテンプレートから始めることもできます。アカウント登録やクラウド同期は不要です。
- リリースノート：ルーティンの作成・実行、タイマー、中断・再開、履歴に対応。日本語と英語で利用できます。
- 応募理由：繰り返す日常作業でスマートフォンを取り出す回数を減らし、次の行動に集中できるようにします。

## Reviewer instructions

No login or permissions are required. On the phone, choose the Start work template and save it. On G2, scroll to Start work and tap to start. Tap twice, once per step, to reach the 25-minute timer. Scroll down to pause and tap to resume. Tap to finish early and check Recent activity on the phone. Double-tap on the root page for the system exit prompt. Cancel to keep using the app or confirm to close it.

## Submission notes

The timer uses a deadline. Background execution and notifications are not guaranteed. The device checklist passed in the reported test environment. Keep the [simulator differences](simulator-7c2801b.md) available for review.

Use the [three store captures and two icon layers](README.md#store-materials). The app uses SDK local storage for routines, timer state, language and history. No developer backend, cloud sync, custom analytics, widgets or notifications. Check the developer identity and the final privacy URL in the portal.
