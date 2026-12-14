import { newId, type Language, type Routine } from "./model";

const templates = [
  {
    en: "Morning",
    ja: "朝の準備",
    steps: [
      ["Drink water", "水を飲む", null],
      ["Get dressed", "着替える", null],
      ["Check bag and keys", "荷物と鍵を確認", null],
    ],
  },
  {
    en: "Start work",
    ja: "仕事開始",
    steps: [
      ["Clear desk", "机を片付ける", null],
      ["Review today's priorities", "今日の優先事項を確認", null],
      ["Focus for 25 minutes", "25分集中する", 1500],
    ],
  },
  {
    en: "Evening reset",
    ja: "就寝前",
    steps: [
      ["Prepare for tomorrow", "明日の準備", null],
      ["Tidy up", "片付ける", 300],
      ["Put phone away", "スマホを置く", null],
    ],
  },
] as const;

export function makeTemplates(language: Language): Routine[] {
  return templates.map((t) => ({
    id: newId(),
    name: t[language],
    steps: t.steps.map(([en, ja, seconds]) => ({
      id: newId(),
      title: language === "ja" ? ja : en,
      seconds,
    })),
  }));
}
