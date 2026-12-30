import { expect, it } from 'vitest';
import { newFamily, validateFamily } from '../adventure';
import { challengeCandidates, challengeEligible, enableAdaptive, observeAdaptive, progressiveQuestionReady, reportSchoolExposure } from '../adaptive-learning';
import { TOPIC_BY_ID, topicForQuestion } from '../adaptive-catalog';
import { pilotQuestions } from '../adaptive-pilot';
import { questionById } from '../learning';
import { freshLearning } from '../learning-engine';
import { answerStudy, learningLesson, nextStudy, pauseStudy, publicLearningLesson, startLearning, startStudy, studyDay, studySummary, updateLearningProgress } from '../study-review';
import { NANYI_FOUR_TOPICS } from '../nanyi-four-pilot';

const today = '2026-11-29', tomorrow = '2026-11-30';
const topic = '4:math:nanyi-fraction-kind';
const exam = questionById('g4m-tcool-20003314-i1')!;
const current = (state: ReturnType<typeof freshLearning>) => state.study!.session!;

it('starts independently with an optional distinct example, then admits the exact exam and schedules tomorrow', () => {
  const profile = newFamily().profiles.quintus;
  const state = profile.learning;
  state.school = 'dunhua';
  reportSchoolExposure(state, 4, topic, 'taught', today);
  startStudy(state, 4, today, 'nanyi-pilot', 'learn', 'math');
  const round = current(state);
  expect(round.topic).toBe(topic);
  expect(round.phase).toBe('answer');
  expect(publicLearningLesson(state)?.example).toBeUndefined();
  const withHelp = structuredClone(state);
  learningLesson(withHelp, round.id, 0, today);
  const sample = publicLearningLesson(withHelp)?.example;
  expect(sample?.id).toBe('ny4-fraction-kind-0');
  expect(round.questions).not.toContain(sample?.id);
  expect(round.questions).not.toContain(exam.id);
  expect(challengeEligible(state, exam, 4, 'math')).toBe(false);

  expect(state.adaptive!.examples).toEqual({});
  expect(round.assisted).toBe(false);
  const practiced = [];
  for (let index = 0; index < 2; index++) {
    const q = questionById(round.questions[index])!;
    expect(topicForQuestion(q)?.id).toBe(topic);
    expect(q.id).not.toBe(exam.id);
    expect(publicLearningLesson(state)?.stage).toBe(index===0?'foundation':'application');
    practiced.push(q.id);
    answerStudy(state, 4, round.id, index, q.answer, today);
    expect(state.adaptive!.evidence[q.id]).toMatchObject({correct:true, assisted:false});
    nextStudy(state, round.id, index, today);
  }
  expect(new Set(practiced).size).toBe(2);
  expect(round.questions[round.index]).toBe(exam.id);
  expect(publicLearningLesson(state)?.stage).toBe('exam');
  expect(challengeEligible(state, exam, 4, 'math')).toBe(false);
  answerStudy(state, 4, round.id, 2, exam.answer, today);
  expect(challengeEligible(state, exam, 4, 'math')).toBe(true);
  expect(state.study!.entries[exam.id].due).toBe(studyDay(tomorrow));
  expect(studySummary(state, 4, tomorrow).due).toBe(3);
});

it('keeps school progress, publisher, and coached attempts separate', () => {
  const state = freshLearning();
  state.school = 'dunhua';
  startStudy(state, 4, today, 'unknown-progress', 'learn', 'math');
  const round=current(state);
  expect(state.adaptive!.examples).toEqual({});
  const first = questionById(round.questions[0])!;
  answerStudy(state, 4, round.id, 0, (first.answer + 1) % first.options.length, today);
  nextStudy(state, round.id, 0, today);
  expect(round).toMatchObject({phase:'answer',assisted:false});
  expect(publicLearningLesson(state)?.example).toBeUndefined();
  const second = round.questions[1];
  learningLesson(state, round.id, 1, today, false);
  expect(round.phase).toBe('lesson');
  expect(publicLearningLesson(state)?.example?.id).toBe('ny4-fraction-kind-0');
  expect(publicLearningLesson(state)?.example?.id).not.toBe(second);
  learningLesson(state, round.id, 1, today, true);
  expect(round.questions[1]).toBe(second);
  expect(round).toMatchObject({phase:'answer',assisted:true});
  answerStudy(state, 4, round.id, 1, questionById(second)!.answer, today);
  expect(state.adaptive!.evidence[round.questions[1]].assisted).toBe(true);
  expect(pilotQuestions(state, 4, 'math', today, 6)).not.toContain(exam.id);

  reportSchoolExposure(state, 4, topic, 'not-yet', today);
  expect(pilotQuestions(state, 4, 'math', today, 6).every(id=>topicForQuestion(id)?.id!==topic)).toBe(true);
  state.school='nantun';
  expect(pilotQuestions(state, 4, 'math', today, 6).some(id=>id.startsWith('ny4-'))).toBe(false);
  expect(()=>reportSchoolExposure(state,4,topic,'taught',today)).toThrow();
});

it('round-trips the active example and preserves rewards, prior records and every topic’s separate roles', () => {
  const family=newFamily(), p=family.profiles.quintus, s=p.learning;
  s.school='dunhua';
  p.coins=75; p.tickets=2; p.starTickets=3;
  startStudy(s,4,today,'resume-example','learn','math');
  learningLesson(s,'resume-example',0,today);
  expect(current(s)).toMatchObject({phase:'lesson',assisted:true});
  const before=structuredClone(family);
  expect(validateFamily(JSON.parse(JSON.stringify(family)))).toEqual(before);
  pauseStudy(s,'resume-example');
  startStudy(s,4,today,'new-start-id','learn','math');
  expect(family).toEqual(before);
  expect(NANYI_FOUR_TOPICS.map(t=>Number(t.exam.split('-i').at(-1))).sort((a,b)=>a-b)).toEqual([1,2,3,5,8,9,10,11,12,13,14]);
  for (const t of NANYI_FOUR_TOPICS) {
    expect(t.practice).toHaveLength(5);
    expect(t.practice).toContain(t.application[0]);
    expect(new Set([t.example,t.exam,...t.practice]).size).toBe(7);
    expect(questionById(t.exam)?.examSources?.[0].id).toBe('g4m20003314');
  }
});

it('routes from percentage-place basics to regrouping and withdraws dependent items if school progress is corrected', () => {
  const state=freshLearning();
  state.school='dunhua';
  const hundredths=TOPIC_BY_ID['4:math:nanyi-decimal-hundredths'];
  const compose=TOPIC_BY_ID['4:math:nanyi-decimal-compose'];
  reportSchoolExposure(state,4,compose.id,'taught',today);
  expect(()=>startStudy(state,4,today,'first-decimals','learn','math')).not.toThrow();
  expect(current(state).topic).toBe(hundredths.id);
  pauseStudy(state,'first-decimals',true,today);
  for(const id of hundredths.questions.slice(0,2))observeAdaptive(state,questionById(id)!,true,false,today);
  startStudy(state,4,today,'regrouping','learn','math');
  const round=current(state);
  expect(round.topic).toBe(compose.id);
  const withHelp=structuredClone(state);
  learningLesson(withHelp,round.id,0,today);
  expect(publicLearningLesson(withHelp)?.example?.id).toBe(compose.guided!.example);
  expect(round).toMatchObject({phase:'answer',assisted:false});
  for(let i=0;i<2;i++){
    answerStudy(state,4,round.id,i,questionById(round.questions[i])!.answer,today);
    nextStudy(state,round.id,i,today);
  }
  expect(round.questions[2]).toBe('g4m-tcool-20003314-i14');
  updateLearningProgress(state,4,hundredths.id,'not-yet',today);
  expect(round.answers).toEqual([true,true]);
  expect(round.questions.slice(2).every(id=>topicForQuestion(id)?.id!==compose.id)).toBe(true);
  expect(challengeCandidates(state,4,'math').every(q=>topicForQuestion(q)?.id!==compose.id)).toBe(true);
});

it('resumes a saved guided session without presenting a newly blocked dependency', () => {
  const state=freshLearning();
  state.school='dunhua';
  const parent='4:math:nanyi-operation-parentheses', dependent=TOPIC_BY_ID['4:math:nanyi-subtract-then-divide'];
  reportSchoolExposure(state,4,dependent.id,'taught',today);
  for(const id of TOPIC_BY_ID[parent].questions.slice(0,2))observeAdaptive(state,questionById(id)!,true,false,today);
  startStudy(state,4,today,'sharing','learn','math');
  const round=current(state);
  expect(round.topic).toBe(dependent.id);
  expect(round).toMatchObject({phase:'answer',assisted:false});
  answerStudy(state,4,round.id,0,questionById(round.questions[0])!.answer,today);
  nextStudy(state,round.id,0,today);
  pauseStudy(state,round.id);
  reportSchoolExposure(state,4,parent,'not-yet',today);
  const previousId=round.questions[0];
  startStudy(state,4,today,'resume-sharing','learn','math');
  expect(current(state)).toMatchObject({id:round.id,questions:expect.arrayContaining([previousId]),answers:[true],index:1});
  expect(current(state).topic).not.toBe(dependent.id);
});

it.each([
  [1,'xingan','1:math:add-1','r6-g1m-20000588-iv3'],
  [2,'yongchun','2:math:mul-2','f2-20003916-i11-5'],
] as const)('keeps grade %s exams behind independent foundation practice', (grade,school,topicId,examId)=>{
  const state=freshLearning(), definition=TOPIC_BY_ID[topicId], exact=questionById(examId)!;
  state.school=school;
  enableAdaptive(state);
  const sources=definition.questions.map(id=>questionById(id)!).filter(q=>!q.examSources);
  if(definition.prerequisite){
    for(const id of TOPIC_BY_ID[definition.prerequisite].questions.slice(0,2))observeAdaptive(state,questionById(id)!,true,false,today);
  }
  expect(pilotQuestions(state,grade,'math',today,6,[],topicId).every(id=>!questionById(id)?.examSources)).toBe(true);
  observeAdaptive(state,sources[0],true,false,today);
  observeAdaptive(state,sources[1],true,true,today);
  expect(progressiveQuestionReady(state,exact)).toBe(false);
  observeAdaptive(state,sources[2],true,false,today);
  expect(progressiveQuestionReady(state,exact)).toBe(true);
  expect(pilotQuestions(state,grade,'math',today,6,[],topicId).some(id=>questionById(id)?.examSources)).toBe(true);
  expect(challengeEligible(state,exact,grade,'math')).toBe(false);
  reportSchoolExposure(state,grade,topicId,'not-yet',today);
  expect(progressiveQuestionReady(state,exact)).toBe(false);
});

it('replaces a lower-grade paper already on screen after a school progress correction', ()=>{
  const state=freshLearning(), topicId='1:math:add-1';
  state.school='xingan';
  enableAdaptive(state);
  for(const id of TOPIC_BY_ID[topicId].questions.slice(0,2))observeAdaptive(state,questionById(id)!,true,false,today);
  startLearning(state,1,today,'junior-check','math',topicId);
  expect(publicLearningLesson(state)?.stage).toBe('exam');
  const round=current(state);
  updateLearningProgress(state,1,topicId,'not-yet',today);
  expect(current(state)).toBe(round);
  expect(publicLearningLesson(state)?.stage).not.toBe('exam');
  expect(round.questions.every(id=>!questionById(id)?.examSources)).toBe(true);
});

it('offers the same introductory example again if the child leaves before trying a question', ()=>{
  const state=freshLearning();
  state.school='dunhua';
  startStudy(state,4,today,'early-exit','learn','math');
  learningLesson(state,'early-exit',0,today);
  const sample=publicLearningLesson(state)?.example?.id;
  expect(sample).toBe('ny4-fraction-kind-0');
  pauseStudy(state,'early-exit',true,today);
  startStudy(state,4,today,'try-again','learn','math');
  expect(publicLearningLesson(state)?.example).toBeUndefined();
  learningLesson(state,'try-again',0,today);
  expect(publicLearningLesson(state)?.example?.id).toBe(sample);
});

it('starts with the school’s taught decimal concept and keeps next-day retrieval eligible', () => {
  const state=freshLearning();
  state.school='dunhua';
  const decimal='4:math:nanyi-decimal-hundredths';
  reportSchoolExposure(state,4,decimal,'taught',today);
  startStudy(state,4,today,'decimal-pilot','learn','math');
  const round=current(state);
  expect(round.topic).toBe(decimal);
  const withHelp=structuredClone(state);
  learningLesson(withHelp,round.id,0,today);
  expect(publicLearningLesson(withHelp)?.example?.id).toBe('ny4-decimal-hundredths-0');
  expect(round).toMatchObject({phase:'answer',assisted:false});
  for(let index=0;index<2;index++){
    const q=questionById(round.questions[index])!;
    expect(q.id.startsWith('ny4-decimal-hundredths-')).toBe(true);
    answerStudy(state,4,round.id,index,q.answer,today);
    nextStudy(state,round.id,index,today);
  }
  const check=questionById(round.questions[round.index])!;
  expect(check.id).toBe('g4m-tcool-20003314-i13');
  expect(check.options[check.answer].text).toBe('7 個 0.01');
  answerStudy(state,4,round.id,2,check.answer,today);
  pauseStudy(state,round.id,true,today);
  startStudy(state,4,tomorrow,'decimal-review','due','math');
  const review=current(state);
  expect(review.questions).toContain(check.id);
  const previous=questionById(review.questions[0])!;
  answerStudy(state,4,review.id,0,previous.answer,tomorrow);
  expect(studySummary(state,4,tomorrow).crossDay).toBe(1);
  nextStudy(state,review.id,0,tomorrow);
  pauseStudy(state,review.id);
  updateLearningProgress(state,4,decimal,'not-yet',tomorrow);
  expect(review.questions).toEqual([previous.id]);
  expect(review.answers).toEqual([true]);
  expect(review).toMatchObject({status:'complete',index:0,settled:true});
  expect(state.study!.entries[check.id].correct).toBe(1);
});

it('removes a reserved review exam when a new miss invalidates its practice evidence', () => {
  const state=freshLearning();
  state.school='dunhua';
  reportSchoolExposure(state,4,topic,'taught',today);
  startStudy(state,4,today,'learn-before-review','learn','math');
  const learn=current(state);
  expect(learn).toMatchObject({phase:'answer',assisted:false});
  for(let index=0;index<3;index++){
    const q=questionById(learn.questions[index])!;
    answerStudy(state,4,learn.id,index,q.answer,today);
    if(index<2)nextStudy(state,learn.id,index,today);
  }
  pauseStudy(state,learn.id,true,today);
  startStudy(state,4,tomorrow,'miss-during-review','due','math');
  const review=current(state);
  expect(review.questions).toContain(exam.id);
  const first=questionById(review.questions[0])!;
  answerStudy(state,4,review.id,0,(first.answer+1)%first.options.length,tomorrow);
  expect(review.questions).not.toContain(exam.id);
  expect(review.answers).toEqual([false]);
  expect(review.questions).toEqual([first.id]);
  expect(review.status).toBe('complete');
});

it('keeps two foundation successes and an assisted application below the exam threshold', ()=>{
  const state=freshLearning();
  state.school='dunhua';
  reportSchoolExposure(state,4,topic,'taught',today);
  const bank=NANYI_FOUR_TOPICS.find(t=>`4:math:${t.key}`===topic)!;
  const foundation=bank.practice.filter(id=>!bank.application.includes(id));
  for(const id of foundation.slice(0,2))observeAdaptive(state,questionById(id)!,true,false,today);
  expect(progressiveQuestionReady(state,exam)).toBe(false);
  expect(() => startLearning(state,4,today,'too-early','math','4:math:nanyi-fraction-near-one')).toThrow();
  const application=questionById(bank.application[0])!;
  observeAdaptive(state,application,true,true,today);
  expect(progressiveQuestionReady(state,exam)).toBe(false);
  observeAdaptive(state,application,true,false,today);
  expect(progressiveQuestionReady(state,exam)).toBe(false);
  observeAdaptive(state,application,true,false,tomorrow);
  expect(progressiveQuestionReady(state,exam)).toBe(true);
});

it('returns to a fresh foundation question in the same concept after a missed application', ()=>{
  const state=freshLearning();
  state.school='dunhua';
  reportSchoolExposure(state,4,topic,'taught',today);
  startLearning(state,4,today,'recover-application','math',topic);
  const r=current(state);
  expect(r).toMatchObject({phase:'answer',assisted:false});
  const first=questionById(r.questions[0])!;
  answerStudy(state,4,r.id,0,first.answer,today);
  nextStudy(state,r.id,0,today);
  expect(publicLearningLesson(state)?.stage).toBe('application');
  const application=questionById(r.questions[1])!;
  answerStudy(state,4,r.id,1,(application.answer+1)%application.options.length,today);
  nextStudy(state,r.id,1,today);
  expect(publicLearningLesson(state)?.stage).toBe('foundation');
  expect(r).toMatchObject({topic,phase:'answer',assisted:false,answers:[true,false]});
  expect(state.adaptive!.examples).toEqual({});
  expect(r.questions[2]).not.toBe(first.id);
  expect(r.questions).not.toContain(exam.id);
});
