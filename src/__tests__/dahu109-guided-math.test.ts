import { describe, expect, it } from 'vitest';
import { newFamily, validateFamily } from '../adventure';
import { DAHU_SECOND_TOPICS } from '../dahu-second-guided';
import { TOPIC_BY_ID, isGuidedQuestion } from '../adaptive-catalog';
import {
  availableLearningTopics, challengeEligible, enableAdaptive, observeAdaptive, progressiveQuestionReady,
} from '../adaptive-learning';
import { pilotQuestions } from '../adaptive-pilot';
import { createCaptureTrial } from '../capture-trial';
import rows from '../data/g2-math-dahu109.json';
import { LEARNING_BANK, questionById } from '../learning';
import { allocateQuestions, freshLearning } from '../learning-engine';
import { markMastered } from '../mastered-questions';
import { GENERATED_POOLS, generatedId } from '../question-generator';
import {
  answerStudy, learningLesson, nextStudy, publicLearningLesson, startLearning, updateLearningProgress,
} from '../study-review';

const day = '2026-12-05';
const place = DAHU_SECOND_TOPICS[0];
const topicId = `2:math:${place.key}`;
const matchingTopics = (s: ReturnType<typeof freshLearning>) =>
  availableLearningTopics(s, 2, 'math').map(t => t.id).filter(id => id.startsWith('2:math:dahu-'));

describe('大湖國小二上南一數學補充練習', () => {
  it('只對已核對版本開放，並依已掌握的運算安排後續單元', () => {
    const s = freshLearning();
    enableAdaptive(s);
    expect(matchingTopics(s)).toEqual([]);
    for (const school of ['dunhua', 'jianan', 'dongmen', 'xingan'] as const) {
      s.school = school;
      expect(matchingTopics(s)).toEqual([]);
    }
    for (const school of ['yongchun', 'nantun'] as const) {
      s.school = school;
      expect(matchingTopics(s)).toEqual([topicId]);
    }
    const mark = (topic: string, n: number) => {
      for (const id of TOPIC_BY_ID[topic].questions.slice(0, n))
        observeAdaptive(s, questionById(id)!, true, false, day);
    };
    mark('2:math:add-1', 2);
    mark('2:math:add-2', 1);
    expect(matchingTopics(s)).toEqual([topicId]);
    mark('2:math:add-2', 2);
    expect(matchingTopics(s)).toEqual([topicId, '2:math:dahu-add-compare', '2:math:dahu-add-over-100']);
    mark('2:math:sub-1', 2);
    mark('2:math:sub-2', 2);
    const mapped = matchingTopics(s).flatMap(id => TOPIC_BY_ID[id].questions)
      .filter(id => questionById(id)?.examSources?.some(source => source.id === 'g2mndahu109'));
    expect(mapped.sort()).toEqual(rows.map(row => row.id).sort());
  });

  it('需要基礎、應用與已教確認才出考題，降服只用曾獨立答對的題', () => {
    const s = freshLearning();
    s.school = 'yongchun';
    enableAdaptive(s);
    const foundation = questionById(place.practice[0])!;
    const application = questionById(place.application[0])!;
    const exam = questionById(place.exam[0])!;
    expect(progressiveQuestionReady(s, foundation)).toBe(true);
    expect(progressiveQuestionReady(s, application)).toBe(false);
    updateLearningProgress(s, 2, topicId, 'taught', day);
    observeAdaptive(s, exam, true, false, day);
    expect(challengeEligible(s, exam, 2)).toBe(false);
    observeAdaptive(s, foundation, true, true, day);
    expect(progressiveQuestionReady(s, application)).toBe(false);
    observeAdaptive(s, foundation, true, false, '2026-12-06');
    expect(progressiveQuestionReady(s, application)).toBe(true);
    expect(progressiveQuestionReady(s, exam)).toBe(false);
    observeAdaptive(s, application, true, false, '2026-12-06');
    expect(progressiveQuestionReady(s, exam)).toBe(true);
    expect(place.exam).toContain(pilotQuestions(s, 2, 'math', '2026-12-06', 1, [], topicId)[0]);
    expect(challengeEligible(s, exam, 2)).toBe(true);
    expect(challengeEligible(s, questionById(place.exam[1]), 2)).toBe(false);
    const before = structuredClone(s.adaptive!.evidence);
    updateLearningProgress(s, 2, topicId, 'not-yet', '2026-12-06');
    expect(challengeEligible(s, exam, 2)).toBe(false);
    expect(s.adaptive!.evidence).toEqual(before);
  });

  it('既有的航程與降服備援抽題均排除未學習的題目', () => {
    const player = newFamily().profiles.feifei;
    const s = player.learning;
    s.school = 'yongchun';
    const excluded = LEARNING_BANK.filter(q => q.grade === 2 && q.course === 'math' && !isGuidedQuestion(q.id)).map(q => q.id);
    const legacy = allocateQuestions(s, 2, 'math', 6, undefined, excluded);
    expect(legacy).toHaveLength(6);
    expect(legacy.every(q => !isGuidedQuestion(q.id))).toBe(true);
    const generated = GENERATED_POOLS.filter(p => p.grade === 2 && (p.course ?? 'math') === 'math')
      .flatMap(p => p.params.map((_, i) => generatedId(p, i)));
    expect(() => createCaptureTrial(player, 2, 'math', [...excluded, ...generated])).toThrow('降服題正在準備中');
  });

  it('用專用例題示範，再用不同題目練習，保留舊精熟與獎勵', () => {
    const f = newFamily();
    const p = f.profiles.feifei;
    p.learning.school = 'yongchun';
    p.coins = 432;
    p.tickets = 7;
    markMastered(p.learning, 'mxg2-bfd6eed9dc1c1911');
    const { learning, ...game } = p;
    const ledger = structuredClone(game);
    startLearning(learning, 2, day, 'dahu', 'math');
    const session = learning.study!.session!;
    const first = questionById(session.questions[0])!;
    expect(session.topic).toBe(topicId);
    expect(session.phase).toBe('lesson');
    expect(publicLearningLesson(learning)?.example?.id).toBe(place.example);
    expect(session.questions).not.toContain(place.example);
    expect(session.questions.some(id => place.exam.includes(id))).toBe(false);
    learningLesson(learning, 'dahu', 0, day, true);
    answerStudy(learning, 2, 'dahu', 0, (first.answer + 1) % first.options.length, day);
    nextStudy(learning, 'dahu', 0, day);
    expect(session.phase).toBe('lesson');
    expect(session.questions[1]).not.toBe(first.id);
    expect(publicLearningLesson(learning)?.example?.id).toBe(place.example);
    expect(game).toEqual(ledger);
    expect(learning.mastered!.ids).toContain('mxg2-bfd6eed9dc1c1911');
    expect(() => validateFamily(f)).not.toThrow();
  });
});
