import type { LearningQuestion } from './learning';

const lesson = '平分或裝袋時，商是分完的份數，餘數是剩下的數量。餘數要比除數小，否則還能再分一份。用「除數 × 商 ＋ 餘數」驗算。';

type Practice = [prompt: string, options: string[], answer: number, explanation: string];
const practice: Practice[] = [
  ['把 17 顆珠子每 5 顆裝一袋，可以裝滿幾袋、剩幾顆？', ['3 袋，剩 2 顆', '2 袋，剩 3 顆', '3 袋，剩 5 顆'], 0, '5 × 3 ＋ 2＝17。2 比 5 小，已不能再裝一整袋。'],
  ['除數是 6，餘數最大可以是多少？', ['4', '5', '6'], 1, '餘數要小於 6，所以最大是 5。'],
  ['29 ÷ 4 的商和餘數是多少？', ['商 6、餘數 5', '商 8、餘數 1', '商 7、餘數 1'], 2, '4 × 7 ＋ 1＝29，餘數 1 小於除數 4。'],
  ['算出 46 ÷ 8 的商是 5、餘數是 6。哪個算式能驗算？', ['8 × 5 ＋ 6＝46', '8 × 6 ＋ 5＝46', '8 ＋ 5 × 6＝46'], 0, '用除數 8 乘商 5，再加上餘數 6，得到 46。'],
  ['有 53 張圖卡，每 9 張裝滿一盒。可以裝滿幾盒、剩幾張？', ['6 盒，剩 1 張', '5 盒，剩 8 張', '4 盒，剩 7 張'], 1, '53＝9 × 5 ＋ 8。可以裝滿 5 盒，剩下 8 張。'],
  ['一袋裝 8 個球。有人算出 95 個球可裝 10 袋，還剩 15 個。怎麼修正？', ['12 袋，剩 1 個', '10 袋，剩 7 個', '11 袋，剩 7 個'], 2, '剩下的 15 個還能再裝 1 袋，拿走 8 個後剩 7 個。8 × 11 ＋ 7＝95。'],
];

const base = { grade: 4, subject: 'math', course: 'math', skill: 'div', hint: lesson } as const;
const toOptions = (options: string[]) => options.map(text => ({ text }));

export const HANLIN_FOUR_DIVISION_PRACTICE: LearningQuestion[] = practice.map(([prompt, options, answer, explanation], index) => ({
  ...base, id: `hl4-division-remainder-${index}`, level: index >= 4 ? 2 : 1,
  prompt, options: toOptions(options), answer, explanation,
}));

export const HANLIN_FOUR_DIVISION_EXAMS: LearningQuestion[] = [
  {
    ...base, id: 'g4m-tcool-16755-i7', level: 2, publisher: '翰林',
    prompt: '在有餘數的除法裡，餘數一定要比哪個數小？',
    options: toOptions(['被除數', '除數', '商', '以上皆是']), answer: 1,
    explanation: '餘數一定小於除數。餘數如果和除數一樣大或更大，就還能再分一份。',
    sourceFamily: 'tcool-16755-p1-i7',
    examSources: [{ id: 'g4mDunhua112', page: 1, locator: '一-7', kind: '第4單元；選擇題' }],
  },
  {
    ...base, id: 'g4m-tcool-16755-ii6', level: 3, publisher: '翰林',
    prompt: '把 6,503 片月餅每 8 片裝一盒，最多可以裝滿幾盒？還剩幾片？',
    options: toOptions(['812 盒，剩 7 片', '812 盒，剩 3 片', '813 盒，剩 1 片', '81 盒，剩 7 片']), answer: 0,
    explanation: '8 × 812 ＋ 7＝6,503。剩下的 7 片不夠再裝一盒，所以能裝滿 812 盒。',
    sourceFamily: 'tcool-16755-p1-ii6',
    examSources: [{ id: 'g4mDunhua112', page: 1, locator: '二-6', kind: '第4單元；填答改為選擇' }],
  },
];

export const HANLIN_FOUR_DIVISION_TOPIC = {
  id: '4:math:hanlin-division-remainder',
  grade: 4,
  course: 'math',
  title: '翰林四上・除法的商與餘數',
  lesson,
  questions: [...HANLIN_FOUR_DIVISION_PRACTICE.slice(1), ...HANLIN_FOUR_DIVISION_EXAMS].map(q => q.id),
  guided: {
    example: HANLIN_FOUR_DIVISION_PRACTICE[0].id,
    publisher: '翰林',
    application: HANLIN_FOUR_DIVISION_PRACTICE.slice(4).map(q => q.id),
    requiresTaught: true,
  },
} as const;
