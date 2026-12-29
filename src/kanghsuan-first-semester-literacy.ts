import type { LearningQuestion } from './learning';
import type { LearningTopic } from './adaptive-catalog';

type Row = readonly [prompt: string, options: readonly string[], answer: number, explanation: string];
type Lesson = {
  number: number;
  name: string;
  lesson: string;
  example: Row;
  foundation: readonly [character: Row, word: Row];
  application: readonly [sentence: Row, transfer: Row];
  exam: { page: number; locator: string; row: Row };
};

const lessons: Lesson[] = [
  {
    number: 1, name: '拍拍手',
    lesson: '動手比一比左和右，再讀「左手」和「右手」。讀短句時，先找誰在做，再找他做了什麼。',
    example: ['「我用左手拿杯子。」我用哪一隻手？', ['右手','左手','雙手'],1,'「左手」就是左邊那隻手。先找到「左」，就知道是哪一隻手。'],
    foundation: [
      ['和「左」相反的方向，要寫哪個字？', ['石','左','右'],2,'「右」的下面是「口」，「左」的下面是「工」。'],
      ['左邊的那隻手，可以叫什麼？', ['左手','右手','拍手'],0,'「左」說明方向，和「手」合起來就是「左手」。'],
    ],
    application: [
      ['「弟弟在拍手。」誰在拍手？', ['我','妹妹','弟弟'],2,'「弟弟」是做動作的人。「拍手」告訴我們他做了什麼。'],
      ['「我用右手拿筆。」哪一隻手拿著筆？', ['左手','右手','雙手'],1,'讀到「右手拿筆」，就知道用的是右手。'],
    ],
    exam: {page:2, locator:'四-4', row:['小明的「（　）腳」受傷了。填哪個字才是方向？',['佐','左','作'],1,'「左」表示方向。「左腳」就是左邊的腳。']},
  },
  {
    number: 2, name: '這是誰的',
    lesson: '「我」是說話的人，「你」是聽話的人。「誰的」是在問東西屬於誰。回答時，可以說「這是我的……」。',
    example: ['小文指著自己的書，說「這是（　）的書。」',['你','我','誰'],1,'小文在說自己的書，所以用「我」。'],
    foundation: [
      ['拿不定是什麼人時，可以用哪個字來問？',['我','是','誰'],2,'「誰」是在問哪一個人。'],
      ['小禾對小安說「這是你的。」這個「你」指誰？',['小安','小禾','兩個人'],0,'小安是在聽話的人，所以「你」指小安。'],
    ],
    application: [
      ['「這是誰的筆？」小安說「是我的。」筆是誰的？',['小文的','小安的','還不知道'],1,'小安在說話。這裡的「我的」就是小安的。'],
      ['阿樂對小美說「這是我的水壺。」水壺是誰的？',['小美的','兩個人的','阿樂的'],2,'說話的人是阿樂，所以「我的」是阿樂的。'],
    ],
    exam: {page:2, locator:'七-3', row:['我對哥哥說「我喜歡吃冰，（　）呢？」',['你','誰','我'],0,'這句話接著問哥哥，所以用「你」。']},
  },
  {
    number: 3, name: '秋千',
    lesson: '「和」可以把一起做事的人連起來。讀到「和……一起……」，先找有哪些人，再找他們做了什麼。',
    example: ['「我和姐姐一起跑。」誰跟我一起跑？',['媽媽','姐姐','弟弟'],1,'「和」後面說的是姐姐。「一起跑」表示我們都在跑。'],
    foundation: [
      ['「秋千」的第一個字是哪一個？',['秋','千','玩'],0,'「秋千」先寫「秋」，再寫「千」。'],
      ['哪個詞表示兩個人做同一件事？',['自己','右邊','一起'],2,'「一起」表示和別人共同做一件事。'],
    ],
    application: [
      ['「小禾和哥哥一起玩秋千。」誰跟小禾一起玩？',['姐姐','哥哥','爸爸'],1,'「和哥哥」指出跟小禾一起玩的人。'],
      ['「我和朋友一起看書。」我們在做什麼？',['拍手','跑步','看書'],2,'「一起」後面的「看書」就是兩人做的事。'],
    ],
    exam: {page:2, locator:'四-3（第一空）', row:['他想去「（　）邊」拍照，那裡看得到大海。填哪個字？',['莓','海','每'],1,'「海邊」是靠近大海的地方，所以用「海」。']},
  },
  {
    number: 4, name: '大個子，小個子',
    lesson: '「兩」可以拿來數人或東西，例如「兩個人」。「我」是說自己，「找」是想知道人或東西在哪裡。',
    example: ['「我在（　）書包。」要說想知道書包在哪裡，該填哪個字？',['我','找','兩'],1,'想知道東西在哪裡時，可以用「找」。'],
    foundation: [
      ['「（　）個小朋友」是指兩個人。該填哪個字？',['兩','人','小'],0,'「兩」可以放在「個」前面，說出有幾個人。'],
      ['「小個子」是在說哪一種人？',['正在找東西的人','個子很高的人','個子比較小的人'],2,'「小個子」形容個子比較小的人。'],
    ],
    application: [
      ['「我和小文找鉛筆。」他們在找什麼？',['書包','鉛筆','水壺'],1,'「找」後面的「鉛筆」是他們要找的東西。'],
      ['「兩個人一起看書。」有幾個人在看書？',['一個','三個','兩個'],2,'「兩個人」指出有兩個人在一起看書。'],
    ],
    exam: {page:1, locator:'一（「兩側」的空格）', row:['把手放在身體「（　）側」，是指左側和右側。填哪個字？',['手','兩','小'],1,'左側和右側合起來是「兩側」。']},
  },
  {
    number: 5, name: '比一比',
    lesson: '「比」是把兩樣東西放在一起看差在哪裡。「裡」是內側，「外」是外側。讀句子時，先看正在比較什麼。',
    example: ['「球放在箱子裡。」球在哪裡？',['箱子外面','箱子裡面','箱子上面'],1,'「裡」表示在箱子內部。'],
    foundation: [
      ['「門（　）」要表示門的外面，填哪個字？',['外','裡','有'],0,'「門外」就是門的外面。'],
      ['哪個字可以組成「（　）一（　）」？意思是看看兩樣東西有什麼不同。',['門','外','比'],2,'「比一比」是把兩樣東西放在一起，比較有什麼不同。'],
    ],
    application: [
      ['紅筆長、藍筆短。哪一支筆比較長？',['紅筆','藍筆','一樣長'],0,'紅筆長、藍筆短，所以紅筆比較長。'],
      ['我在門裡，朋友在門外。誰在門外？',['我','朋友','兩人都在外面'],1,'後半句說「朋友在門外」。'],
    ],
    exam: {page:2, locator:'四-5', row:['你「（　）較」喜歡哪一種花？哪個字能組成正確的詞？',['北','比','門'],1,'「比較」可以用來說兩個選擇中更喜歡哪一個。']},
  },
  {
    number: 6, name: '小路',
    lesson: '「長長的」可以形容一條路。「也」可以把兩個相似的動作或情況連起來。例：他會唱歌，她也會唱歌。',
    example: ['「我喜歡看書，姐姐（　）喜歡看書。」兩個人都喜歡，要填哪個字？',['路','也','長'],1,'姐姐和我都喜歡看書，填「也」可以連起兩件相同的事。'],
    foundation: [
      ['「走在小（　）上。」要寫表示可以走的地方，填哪個字？',['白','長','路'],2,'「路」是讓人走的地方，「小路」是比較小的路。'],
      ['「長長的小路」裡，「長長的」是在說小路的什麼？',['長短','顏色','聲音'],0,'「長長的」是在形容這條小路很長。'],
    ],
    application: [
      ['「哥哥走小路，妹妹也走小路。」誰走小路？',['只有哥哥','兩個人都走','只有妹妹'],1,'「也」表示妹妹跟哥哥做同樣的事，所以兩人都走小路。'],
      ['「小路上有白花，也有紅花。」路上有哪些花？',['只有白花','只有紅花','白花和紅花'],2,'「也有」加上了紅花，路上兩種花都有。'],
    ],
    exam: {page:2, locator:'九-2', row:['「你在看書，他在看書。」哪一句用「也」合起來，意思相同？',['你在看書，他也在看書。','你在看書，他在寫字。','你在看書，他沒有看書。'],0,'兩個人都在看書，所以可以說「他也在看書」。']},
  },
];

function question(id: string, row: Row, lesson: string, level: 1 | 2 | 3): LearningQuestion {
  const [prompt, options, answer, explanation] = row;
  return { id, grade:1, subject:'chinese', course:'medials', skill:'chinese', level, prompt,
    options:options.map(text=>({text})), answer, hint:lesson, explanation };
}

const sections = lessons.map(({number,name,lesson,example,foundation,application,exam}) => {
  const prefix = `kx1b1-l${number}`;
  const demo = question(`${prefix}-example`,example,lesson,1);
  const basics = foundation.map((row,index)=>question(`${prefix}-foundation-${index+1}`,row,lesson,1));
  const sentences = application.map((row,index)=>question(`${prefix}-sentence-${index+1}`,row,lesson,2));
  const examQuestion: LearningQuestion = {
    ...question(`g1c-tcool-20003305-l${number}`,exam.row,lesson,3), publisher:'康軒',
    sourceFamily:`tcool-20003305-l${number}`,
    examSources:[{id:'g1chHeshun114',page:exam.page,locator:exam.locator,kind:`第${number}課單一概念改編`}],
  };
  const questions = [...basics,...sentences,examQuestion];
  const topic: LearningTopic = {
    id:`1:medials:${prefix}`,grade:1,course:'medials',title:`康軒一上・第 ${number} 課 ${name}`,lesson,
    questions:questions.map(q=>q.id),
    guided:{example:demo.id,publisher:'康軒',requiresTaught:true,foundations:basics.map(q=>q.id),application:sentences.map(q=>q.id)},
  };
  return {demo,questions,topic};
});

export const KANGHSUAN_FIRST_LITERACY_TOPICS = sections.map(section=>section.topic);
export const KANGHSUAN_FIRST_LITERACY_QUESTIONS = sections.flatMap(section=>[section.demo,...section.questions]);
