# FlowStep — store submission

- Name: FlowStep
- Package ID: uk.lalalasyun.flowstep
- Challenge track: Routines
- Store category: Productivity
- Tags: Routine, Checklist, Timer, Focus, Productivity
- Cover: Interior → Office, selection frame
- Languages: English, Japanese
- Manifest permissions: none. Review the separate [portal declaration](evenhub-2026-12-15.md) before submission.
- Supplemental privacy draft (the portal has its own PDF): https://github.com/lalalasyun/flow-step/blob/main/PRIVACY.md
- Support: https://github.com/lalalasyun/flow-step/issues/new?template=support.yml
- Developer display name: lalalasyun (shown in Project details)

The [bilingual description](store-description.txt) is the upload source for the [official CLI](https://hub.evenrealities.com/docs/cli/apps). Use `vp exec evenhub update --description-file release/store-description.txt` only when updating the unpublished description. The registered tagline is `次の行動に、集中する。`. The English tagline below is a proposal.

## English

- Tagline: One step at a time.
- Release notes: Create and run personalized routines with optional step timers, pause and resume, and recent activity. Available in English and Japanese.
- Challenge fit: FlowStep reduces the need to take out a phone during repeated everyday tasks. The glasses show the current action and progress, with ring or glasses input for completion.

## 日本語

- キャッチコピー：次の行動に、集中する。
- リリースノート：ルーティンの作成・実行、タイマー、中断・再開、履歴に対応。日本語と英語で利用できます。
- 応募理由：繰り返す日常作業でスマートフォンを取り出す回数を減らし、次の行動に集中できるようにします。

## Reviewer instructions

No login or permissions are required. On the phone, choose the Start work template and save it. On G2, scroll to Start work and tap to start. Tap once to finish Clear desk. Wait for the next step to appear, then tap once more to reach the 25-minute timer. Scroll down to pause and tap to resume. Tap to finish early and check Recent activity on the phone. Double-tap on the root page for the system exit prompt. Cancel to keep using the app or confirm to close it.

## Submission notes

The timer uses a deadline. Background execution and notifications are not guaranteed. The device checklist passed in the reported test environment. Keep the [simulator differences](simulator-7c2801b.md) available for review.

The [three store captures](README.md#store-materials) are registered. The existing portal icon was retained. The app uses SDK local storage for routines, timer state, language and history. No developer backend, cloud sync, custom analytics, widgets or notifications. Check the developer identity and the final privacy URL in the portal.
