import { expect, it } from 'vitest';
import review from '../../docs/content-review/chenggong113-g4-math.json';
import { challengeCandidates, enableAdaptive, mappedQuestion, observeAdaptive, progressiveQuestionReady, reportSchoolExposure } from '../adaptive-learning';
import { TOPIC_BY_ID, topicForQuestion } from '../adaptive-catalog';
import { EXAM_SOURCES } from '../exam-sources';
import { allocateAdventureQuestions, freshLearning } from '../learning-engine';
import { questionById } from '../learning';

it('offers the verified Chenggong problem only after matching division practice', () => {
  const item = review.questions[0];
  const question = questionById(item.id)!;
  const learning = { ...freshLearning(), school: 'dunhua' as const };
  const topic = TOPIC_BY_ID['4:math:div-3'];
  const day = '2026-12-23';

  expect(question.options[question.answer].text).toBe(`${item.answer} ${item.answerUnit}`);
  expect(EXAM_SOURCES.g4mChenggong113).toMatchObject({ publisher: '南一', book: '第7冊', phase: 'midterm' });
  expect(question.examSources?.[0]).toMatchObject({ id: 'g4mChenggong113', page: item.questionPage, locator: item.locator });
  expect(topicForQuestion(question)).toBe(topic);
  expect(mappedQuestion({ ...learning, school: 'nantun' }, question, 4, 'math')).toBe(false);
  expect(allocateAdventureQuestions(learning, 4, 'math', 6).map(candidate => candidate.id)).not.toContain(item.id);

  enableAdaptive(learning);
  expect(progressiveQuestionReady(learning, question)).toBe(false);
  for (let key: string | undefined = topic.id; key; key = TOPIC_BY_ID[key].prerequisite) {
    const foundation = TOPIC_BY_ID[key].questions.map(questionById).filter(candidate => candidate && !candidate.examSources?.length);
    for (const practice of foundation.slice(0, 2)) observeAdaptive(learning, practice!, true, false, day);
  }
  expect(progressiveQuestionReady(learning, question)).toBe(true);
  observeAdaptive(learning, question, true, false, day);
  const skip = challengeCandidates(learning, 4, 'math').filter(candidate => candidate.id !== item.id).map(candidate => candidate.id);
  expect(allocateAdventureQuestions(learning, 4, 'math', 1, undefined, skip).map(candidate => candidate.id)).toEqual([item.id]);

  reportSchoolExposure(learning, 4, topic.id, 'not-yet', day);
  expect(progressiveQuestionReady(learning, question)).toBe(false);
});
