import { expect, it } from 'vitest';
import { availableLearningTopics, captureEligible, enableAdaptive, observeAdaptive, progressiveQuestionReady } from '../adaptive-learning';
import { newFamily, validateFamily } from '../adventure';
import { reserveCaptureTrial } from '../capture-trial';
import { KANGHSUAN_FIRST_LITERACY_TOPICS } from '../kanghsuan-first-semester-literacy';
import { questionById } from '../learning';
import { answerStudy, nextStudy, publicLearningLesson, startLearning, updateLearningProgress } from '../study-review';

const day = '2026-12-29';
const [first,second,third] = KANGHSUAN_FIRST_LITERACY_TOPICS;

it.each(['yongchun','nantun','xingan'] as const)('starts the confirmed lesson for %s with direct attempts before the matching paper', school => {
  const family=newFamily(), profile=family.profiles.qingqing, state=profile.learning;
  state.school=school;
  const baseline=structuredClone(profile);
  const exam=questionById(first.questions.at(-1)!)!;
  const otherExam=questionById(second.questions.at(-1)!)!;
  expect(availableLearningTopics(state,1,'medials').some(t=>t.id===first.id)).toBe(false);
  updateLearningProgress(state,1,first.id,'taught',day);
  updateLearningProgress(state,1,third.id,'not-yet',day);
  expect(startLearning(state,1,day,'kx-progress','medials')).toBe(true);
  const session=state.study!.session!;
  expect(session).toMatchObject({topic:first.id,phase:'answer',assisted:false});
  expect(publicLearningLesson(state)?.example).toBeUndefined();
  expect(session.questions).not.toContain(first.guided!.example);
  expect(session.questions).not.toContain(exam.id);

  expect(state.adaptive!.examples).toEqual({});
  const initial=questionById(session.questions[0])!;
  expect(initial.level).toBe(1);
  answerStudy(state,1,session.id,0,initial.answer,day);
  expect(progressiveQuestionReady(state,exam)).toBe(false);
  expect(captureEligible(state,initial,1,'medials')).toBe(false);
  nextStudy(state,session.id,0,day);
  const word=questionById(session.questions[1])!;
  expect(first.guided!.foundations).toContain(word.id);
  answerStudy(state,1,session.id,1,word.answer,day);
  expect(progressiveQuestionReady(state,exam)).toBe(false);
  nextStudy(state,session.id,1,day);
  const application=questionById(session.questions[2])!;
  expect(first.guided!.application).toContain(application.id);
  answerStudy(state,1,session.id,2,application.answer,day);
  expect(progressiveQuestionReady(state,exam)).toBe(true);
  expect(progressiveQuestionReady(state,otherExam)).toBe(false);
  expect(captureEligible(state,exam,1,'medials')).toBe(false);
  nextStudy(state,session.id,2,day);
  expect(session.questions[3]).toBe(exam.id);
  answerStudy(state,1,session.id,3,exam.answer,day);
  expect(captureEligible(state,exam,1,'medials')).toBe(true);
  for(const id of [...second.questions,...third.questions]){
    const q=questionById(id)!;
    observeAdaptive(state,q,true,false,day);
    expect(captureEligible(state,q,1,'medials')).toBe(false);
  }
  const trial=reserveCaptureTrial(profile,1,'medials',[]);
  expect(trial.questions).toHaveLength(3);
  expect(trial.questions.every(id=>[initial.id,word.id,application.id,exam.id].includes(id))).toBe(true);
  updateLearningProgress(state,1,first.id,'not-yet',day);
  expect(captureEligible(state,exam,1,'medials')).toBe(false);
  expect(reserveCaptureTrial(profile,1,'medials',[])).toMatchObject({deferred:true,questions:[]});
  const restored=validateFamily(JSON.parse(JSON.stringify(family))).profiles.qingqing;
  expect(restored.learning.study?.entries[exam.id]).toEqual(state.study?.entries[exam.id]);
  expect(restored.coins).toBe(baseline.coins);
  expect(restored.tickets).toBe(baseline.tickets);
  expect(restored.owned).toEqual(baseline.owned);
});

it('does not infer prior lessons or copy exposure to another school', () => {
  const family=newFamily(), state=family.profiles.qingqing.learning;
  state.school='xingan';
  enableAdaptive(state);
  updateLearningProgress(state,1,third.id,'taught',day);
  expect(availableLearningTopics(state,1,'medials').filter(t=>t.id.includes('kx1b1')).map(t=>t.id)).toEqual([third.id]);
  state.school='yongchun';
  expect(availableLearningTopics(state,1,'medials').some(t=>t.id.includes('kx1b1'))).toBe(false);
});
