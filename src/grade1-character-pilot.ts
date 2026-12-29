import type { LearningQuestion } from './learning';

const lesson = '先把國字放進常用的詞裡讀一遍。看到「山」，可以想「山上」。再讀整句，想一想字放進去後，意思通不通。';

type Row = [id: string, prompt: string, options: string[], answer: number, explanation: string];

const rows: Row[] = [
  ['example', '哪個字可以放在「高（　）」裡，表示很高的山？', ['山','水','月'], 0, '「高山」是很高的山。先認出「山」，再把整個詞讀一次。'],
  ['sun', '哪個字放進「（　）出」會變成太陽升起？', ['水','日','山'], 1, '「日」可以指太陽。「日出」是太陽升起。'],
  ['water', '口渴了，想喝什麼？請找出正確的字。', ['木','月','水'], 2, '「水」是喝的水，也可以說「喝水」。'],
  ['wood', '「（　）頭」是做桌椅常用的材料。空格填哪個字？', ['木','山','日'], 0, '填「木」會變成「木頭」。'],
  ['mountain', '下列哪個詞和「高山」有同一個「山」字？', ['海水','山路','日出'], 1, '「高山」和「山路」都有「山」這個字。'],
  ['moon', '晚上，天空出現彎彎的一輪。下列哪個詞合適？', ['山路','日出','月亮'], 2, '晚上可以看見月亮。「月亮」的「月」在這裡指月球。'],
  ['sentence', '下雨了，地上有一灘（　）。哪個字放進句子裡最合適？', ['水','木','日'], 0, '下雨時地上可能積水，所以「一灘水」最符合句意。'],
];

export const GRADE1_CHARACTER_PRACTICE: LearningQuestion[] = rows.map(([key,prompt,options,answer,explanation],index) => ({
  id: `g1-character-context-${key}`, grade:1, course:'medials', subject:'chinese',
  skill:'chinese', level:index>=5?2:1, prompt, options:options.map(text=>({text})), answer, hint:lesson, explanation,
}));

export const GRADE1_CHARACTER_TOPIC = {
  id:'1:medials:character-context',
  grade:1,
  course:'medials',
  title:'國字入門・從字到詞',
  lesson,
  questions:GRADE1_CHARACTER_PRACTICE.slice(1).map(q=>q.id),
  guided:{
    example:GRADE1_CHARACTER_PRACTICE[0].id,
    application:GRADE1_CHARACTER_PRACTICE.slice(5).map(q=>q.id),
  },
} as const;
