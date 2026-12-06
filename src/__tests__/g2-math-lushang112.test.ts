import { expect, it } from 'vitest';
import { enableAdaptive, mappedQuestion, observeAdaptive, progressiveQuestionReady, scopeKey } from '../adaptive-learning';
import { TOPIC_BY_ID, topicForQuestion } from '../adaptive-catalog';
import { LEARNING_BANK, questionById } from '../learning';
import { freshLearning } from '../learning-engine';

it('routes all seven reviewed questions only to matching school practice after independent preparation', () => {
  const questions = LEARNING_BANK.filter(q => q.id.startsWith('mxg2-ls112-'));
  expect(questions.map(q => q.options[q.answer].text)).toEqual(['30', '32', '20', '10', '65', '46', '26']);
  for (const question of questions) {
    const learning = freshLearning();
    const topic = topicForQuestion(question)!;
    expect(topic).toBeDefined();
    expect(mappedQuestion(learning, question, 2, 'math')).toBe(false);
    learning.school = 'nantun';
    expect(mappedQuestion(learning, question, 2, 'math')).toBe(true);
    expect(mappedQuestion(learning, question, 5, 'math')).toBe(false);
    expect(progressiveQuestionReady(learning, question)).toBe(false);
    enableAdaptive(learning);
    for (let key: string | undefined = topic.id; key; key = TOPIC_BY_ID[key].prerequisite) {
      const foundations = TOPIC_BY_ID[key].questions.map(questionById).filter(q => q && !q.examSources?.length);
      for (const foundation of foundations.slice(0, 2)) {
        observeAdaptive(learning, foundation!, true, false, '2026-12-06');
      }
    }
    expect(progressiveQuestionReady(learning, question)).toBe(true);
    enableAdaptive(learning).scope[scopeKey(learning, topic.id)] = {
      state: 'not-yet', source: 'learner', day: '2026-12-06',
    };
    expect(progressiveQuestionReady(learning, question)).toBe(false);
  }
});
