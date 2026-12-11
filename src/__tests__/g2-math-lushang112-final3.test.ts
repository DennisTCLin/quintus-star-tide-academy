import { expect, it } from 'vitest';
import { challengeCandidates, enableAdaptive, mappedQuestion, observeAdaptive, progressiveQuestionReady, scopeKey } from '../adaptive-learning';
import { TOPIC_BY_ID, topicForQuestion } from '../adaptive-catalog';
import { LEARNING_BANK, questionById } from '../learning';
import { freshLearning, allocateAdventureQuestions } from '../learning-engine';

it('gates the three verified Lushang final exam applications behind matching school and multiplication practice', () => {
  const questions = LEARNING_BANK.filter(question => question.id.startsWith('mxg2-ls112f3-'));
  expect(questions.map(question => question.options[question.answer].text)).toEqual(['21', '18', '63']);
  const learning = freshLearning();
  const topic = TOPIC_BY_ID['2:math:mul-3'];
  for (const question of questions) {
    expect(topicForQuestion(question)).toBe(topic);
    expect(mappedQuestion(learning, question, 2, 'math')).toBe(false);
    expect(question.examSources?.[0]).toMatchObject({ id: 'g2mnlushang112final3' });
  }
  learning.school = 'nantun';
  expect(questions.every(question => mappedQuestion(learning, question, 2, 'math'))).toBe(true);
  expect(questions.some(question => progressiveQuestionReady(learning, question))).toBe(false);
  expect(allocateAdventureQuestions(learning, 2, 'math', 6).some(question => questions.some(candidate => candidate.id === question.id))).toBe(false);
  enableAdaptive(learning);
  for (let key: string | undefined = topic.id; key; key = TOPIC_BY_ID[key].prerequisite) {
    const foundations = TOPIC_BY_ID[key].questions.map(questionById).filter(question => question && !question.examSources?.length);
    for (const foundation of foundations.slice(0, 2)) observeAdaptive(learning, foundation!, true, false, '2026-12-12');
  }
  expect(questions.every(question => progressiveQuestionReady(learning, question))).toBe(true);
  for (const question of questions) observeAdaptive(learning, question, true, false, '2026-12-12');
  const otherQuestions = challengeCandidates(learning, 2, 'math')
    .filter(question => !questions.includes(question)).map(question => question.id);
  expect(allocateAdventureQuestions(learning, 2, 'math', 3, undefined, otherQuestions).map(question => question.id))
    .toEqual(questions.map(question => question.id));
  enableAdaptive(learning).scope[scopeKey(learning, topic.id)] = { state: 'not-yet', source: 'learner', day: '2026-12-12' };
  expect(questions.some(question => progressiveQuestionReady(learning, question))).toBe(false);
});
