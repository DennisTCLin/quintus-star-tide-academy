import {expect, it} from 'vitest';
import {newFamily, validateFamily} from '../adventure';
import {challengeCandidates, challengeEligible, observeAdaptive, reportSchoolExposure} from '../adaptive-learning';
import {TOPIC_BY_ID} from '../adaptive-catalog';
import {pilotQuestions} from '../adaptive-pilot';
import {allocateQuestions, freshLearning} from '../learning-engine';
import {questionById, selectQuestions} from '../learning';
import {answerStudy, learningLesson, nextStudy, pauseStudy, publicLearningLesson, startStudy, studyDay, updateLearningProgress} from '../study-review';
import {KANGHSUAN_SIX_TOPICS} from '../kanghsuan-six-guided';

const today='2026-12-02', tomorrow='2026-12-03';
const topic='6:chinese:kanghsuan-maxims';
const isNew=(id:string)=>id.startsWith('kh6-');

it('keeps the school-specific lessons out of unknown schedules and legacy question pools',()=>{
  const state=freshLearning();
  expect(selectQuestions(6,'chinese',[],0).some(isNew)).toBe(false);
  state.school='jianan';
  expect(allocateQuestions(state,6,'chinese',6).map(q=>q.id).some(isNew)).toBe(false);
  expect(pilotQuestions(state,6,'chinese',today,6).some(isNew)).toBe(false);
  const other=freshLearning();
  other.school='dunhua';
  expect(()=>reportSchoolExposure(other,6,topic,'taught',today)).toThrow();
  expect(pilotQuestions(other,6,'chinese',today,6).some(isNew)).toBe(false);
  for(const t of KANGHSUAN_SIX_TOPICS){
    expect(t.practice).not.toContain(t.example);
    expect(challengeEligible(other,questionById(t.example),6,'chinese')).toBe(false);
  }
});

it('resumes the same team and rewards, then graduates from a direct attempt to application and next-day review',()=>{
  const family=newFamily(), profile=family.profiles.alston, state=profile.learning;
  state.school='jianan';
  profile.coins=71; profile.tickets=4; profile.starTickets=2;
  const existing=[...state.seen];
  reportSchoolExposure(state,6,topic,'taught',today);
  startStudy(state,6,today,'maxims','learn','chinese');
  const round=state.study!.session!;
  expect(round).toMatchObject({phase:'answer',assisted:false});
  expect(publicLearningLesson(state)?.example).toBeUndefined();
  const withHelp=structuredClone(state);
  learningLesson(withHelp,round.id,0,today);
  const lesson=publicLearningLesson(withHelp)!;
  expect(lesson).toMatchObject({stage:'foundation',example:{id:'kh6-maxims-0'}});
  expect(round.questions).not.toContain(lesson.example?.id);
  expect(challengeCandidates(state,6,'chinese').map(q=>q.id).some(isNew)).toBe(false);
  expect(round.phase).toBe('answer');
  const foundation=questionById(round.questions[0])!;
  answerStudy(state,6,round.id,0,foundation.answer,today);
  nextStudy(state,round.id,0,today);
  const application=questionById(round.questions[1])!;
  expect(publicLearningLesson(state)?.stage).toBe('application');
  expect(challengeEligible(state,application,6,'chinese')).toBe(false);
  pauseStudy(state,round.id);
  const restored=validateFamily(JSON.parse(JSON.stringify(family))).profiles.alston.learning;
  startStudy(restored,6,today,'second-device','learn','chinese');
  expect(restored.study!.session).toMatchObject({id:round.id,index:1,answers:[true],questions:round.questions});
  startStudy(state,6,today,'original-device','learn','chinese');
  answerStudy(state,6,round.id,1,application.answer,today);
  expect(challengeEligible(state,application,6,'chinese')).toBe(true);
  expect(state.study!.entries[application.id].due).toBe(studyDay(tomorrow));
  expect(state.seen).toEqual(existing);
  expect(profile).toMatchObject({coins:71,tickets:4,starTickets:2});
  pauseStudy(state,round.id,true,today);
  startStudy(state,6,tomorrow,'maxims-review','due','chinese');
  expect(state.study!.session!.questions).toContain(application.id);
  updateLearningProgress(state,6,topic,'not-yet',tomorrow);
  expect(challengeEligible(state,application,6,'chinese')).toBe(false);
  expect(state.study!.session?.questions.some(isNew)??false).toBe(false);
  expect(state.study!.entries[application.id].correct).toBe(1);
  expect(TOPIC_BY_ID[topic].guided?.school).toBe('jianan');
});

it('ends an exhausted repair round and resumes with the same skill at the foundation level',()=>{
  const state=freshLearning(); state.school='jianan';
  reportSchoolExposure(state,6,topic,'taught',today);
  const course='chinese';
  startStudy(state,6,today,'two-misses','learn',course);
  const round=state.study!.session!;
  for(let index=0;index<4;index++){
    expect(round.phase).toBe('answer');
    const question=questionById(round.questions[index])!;
    const choice=index%2===0?question.answer:(question.answer+1)%question.options.length;
    answerStudy(state,6,round.id,index,choice,today);
    if(round.status!=='complete')nextStudy(state,round.id,index,today);
  }
  expect(round).toMatchObject({topic,status:'complete',answers:[true,false,true,false]});
  expect(round.questions).toHaveLength(4);
  startStudy(state,6,today,'repair','learn',course);
  expect(state.study!.session).toMatchObject({topic,phase:'answer',assisted:false});
  expect(publicLearningLesson(state)?.stage).toBe('foundation');
});

it('removes the blocked unanswered suffix even when an answer is still on screen',()=>{
  const state=freshLearning(); state.school='jianan';
  reportSchoolExposure(state,6,topic,'taught',today);
  startStudy(state,6,today,'school-correction','learn','chinese');
  const round=state.study!.session!;
  expect(round.phase).toBe('answer');
  const first=questionById(round.questions[0])!;
  answerStudy(state,6,round.id,0,first.answer,today);
  expect(round.questions.slice(1).some(isNew)).toBe(true);
  updateLearningProgress(state,6,topic,'not-yet',today);
  expect(round.questions[0]).toBe(first.id);
  expect(round.questions.slice(1).some(isNew)).toBe(false);
  expect(round.answers).toEqual([true]);
});

it('keeps learning after a repaired foundation even if other topics can supply six challenge questions',()=>{
  const state=freshLearning(); state.school='jianan';
  reportSchoolExposure(state,6,topic,'taught',today);
  for(const id of TOPIC_BY_ID['6:chinese:idiom'].questions){
    observeAdaptive(state,questionById(id)!,true,false,today);
  }
  startStudy(state,6,today,'foundation-repair','learn','chinese');
  const round=state.study!.session!;
  expect(round.phase).toBe('answer');
  const first=questionById(round.questions[0])!;
  answerStudy(state,6,round.id,0,(first.answer+1)%first.options.length,today);
  nextStudy(state,round.id,0,today);
  expect(round.phase).toBe('answer');
  const repair=questionById(round.questions[1])!;
  answerStudy(state,6,round.id,1,repair.answer,today);
  expect(round.status).toBe('active');
  expect(publicLearningLesson(state)?.challengeReady).toBe(false);
  nextStudy(state,round.id,1,today);
  expect(publicLearningLesson(state)?.stage).toBe('application');
});

it('offers another skill if all foundation items are waiting out the retry interval',()=>{
  const state=freshLearning(); state.school='jianan';
  reportSchoolExposure(state,6,topic,'taught',today);
  startStudy(state,6,today,'missed-foundations','learn','chinese');
  const round=state.study!.session!;
  for(let index=0;index<2;index++){
    expect(round.phase).toBe('answer');
    const question=questionById(round.questions[index])!;
    answerStudy(state,6,round.id,index,(question.answer+1)%question.options.length,today);
    if(round.status!=='complete')nextStudy(state,round.id,index,today);
  }
  expect(round).toMatchObject({status:'complete',answers:[false,false]});
  startStudy(state,6,today,'try-other-skill','learn','chinese');
  expect(state.study!.session!.questions.some(isNew)).toBe(false);
  expect(state.study!.entries[round.questions[0]].needsPractice).toBe(true);
});
