import { expect, it } from 'vitest';
import { availableLearningTopics, captureEligible, enableAdaptive, observeAdaptive, progressiveQuestionReady, reportSchoolExposure } from '../adaptive-learning';
import { newFamily } from '../adventure';
import { reserveCaptureTrial } from '../capture-trial';
import { HANLIN_FOUR_DIVISION_EXAMS, HANLIN_FOUR_DIVISION_PRACTICE, HANLIN_FOUR_DIVISION_TOPIC } from '../hanlin-four-division-pilot';
import { answerStudy, learningLesson, startLearning } from '../study-review';
import { questionById } from '../learning';

const day = '2026-12-29';
const topic = HANLIN_FOUR_DIVISION_TOPIC.id;

it('offers help on request and serves only the current textbook’s reviewed exam questions', () => {
  const profile = newFamily().profiles.quintus, s = profile.learning;
  s.school = 'nantun';
  const [exam, context] = HANLIN_FOUR_DIVISION_EXAMS;
  expect(exam.options[exam.answer].text).toBe('除數');
  expect(context.options[context.answer].text).toBe('812 盒，剩 7 片');
  expect(availableLearningTopics(s,4,'math').map(t=>t.id)).not.toContain(topic);
  reportSchoolExposure(s,4,topic,'taught',day);
  startLearning(s,4,day,'pilot','math',topic);
  const r = s.study!.session!;
  expect(r).toMatchObject({phase:'answer',assisted:false});
  const withHelp=structuredClone(s);
  learningLesson(withHelp,r.id,0,day);
  expect(withHelp.study!.session).toMatchObject({phase:'lesson',example:HANLIN_FOUR_DIVISION_PRACTICE[0].id});
  expect(r.questions).not.toContain(exam.id);
  expect(s.adaptive!.examples).toEqual({});
  answerStudy(s,4,r.id,0,questionById(r.questions[0])!.answer,day);
  expect(progressiveQuestionReady(s,exam)).toBe(false);
  const application = HANLIN_FOUR_DIVISION_PRACTICE[4];
  observeAdaptive(s,application,true,true,day);
  expect(progressiveQuestionReady(s,exam)).toBe(false);
  observeAdaptive(s,application,true,false,'2026-12-30');
  expect(progressiveQuestionReady(s,exam)).toBe(true);
  expect(captureEligible(s,exam,4,'math')).toBe(false);
  observeAdaptive(s,exam,true,false,'2026-12-30');
  expect(captureEligible(s,exam,4,'math')).toBe(true);
  expect(progressiveQuestionReady({...s,school:'dunhua'},exam)).toBe(false);
  reportSchoolExposure(s,4,topic,'not-yet','2026-12-30');
  expect(progressiveQuestionReady(s,exam)).toBe(false);
  expect(captureEligible(s,exam,4,'math')).toBe(false);
});

it('reserves capture without taking rewards, and requires exact independent evidence plus school exposure', () => {
  const profile = newFamily().profiles.quintus, s = profile.learning;
  s.school = 'nantun';
  const before = structuredClone(profile);
  expect(reserveCaptureTrial(profile,4,'math',[])).toMatchObject({deferred:true,questions:[],answers:[]});
  expect(profile).toEqual(before);

  enableAdaptive(s);
  const [, first, second, unseen, application] = HANLIN_FOUR_DIVISION_PRACTICE;
  for(const q of [first,second,application])observeAdaptive(s,q,true,false,day);
  expect(reserveCaptureTrial(profile,4,'math',[]).deferred).toBe(true);
  reportSchoolExposure(s,4,topic,'taught',day);
  const trial = reserveCaptureTrial(profile,4,'math',[]);
  expect(new Set(trial.questions)).toEqual(new Set([first.id,second.id,application.id]));
  expect(captureEligible(s,unseen,4,'math')).toBe(false);
  expect(profile.coins).toBe(before.coins);
  expect(profile.tickets).toBe(before.tickets);
  expect(profile.owned).toEqual(before.owned);
});
