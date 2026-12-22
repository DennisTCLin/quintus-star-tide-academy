import type { LearningQuestion } from './learning';

export const CHENGGONG_113_MIDTERM_MATH: LearningQuestion = {
  id: 'g4m-tcool-18793-ix5',
  grade: 4,
  course: 'math',
  subject: 'math',
  publisher: '南一',
  skill: 'div',
  prompt: '夏日樂學營共有 1,680 人，每 8 人編成 1 組，可以編成幾組？',
  options: [{ text: '21 組' }, { text: '201 組' }, { text: '210 組' }, { text: '280 組' }],
  answer: 2,
  level: 3,
  hint: '把總人數除以每組的人數。可以先把 1,680 拆成 1,600 和 80。',
  explanation: '1,600 ÷ 8＝200，80 ÷ 8＝10，所以可以編成 210 組。驗算：210 × 8＝1,680。',
  sourceFamily: 'tcool-18793-p2-ix5',
  examSources: [{ id: 'g4mChenggong113', page: 2, locator: '九-5', kind: '第4單元；開放作答改為單選' }],
};
