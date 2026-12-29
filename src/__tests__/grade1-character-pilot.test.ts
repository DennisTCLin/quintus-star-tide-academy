import { expect, it } from 'vitest';
import { newFamily } from '../adventure';
import { captureEligible, reportSchoolExposure } from '../adaptive-learning';
import { GRADE1_CHARACTER_TOPIC } from '../grade1-character-pilot';
import { COURSES, questionById } from '../learning';
import { answerStudy, learningLesson, startLearning } from '../study-review';

it('opens first-grade character practice with an example and keeps earlier phonics and rewards',()=>{
 const family=newFamily(), id='doudou', profile=family.profiles[id];
 const before=structuredClone(profile);
 const day='2026-12-29';
 expect(COURSES[1].find(course=>course.id==='medials')?.name).toBe('國字與拼音');
 expect(startLearning(profile.learning,1,day,'characters','medials')).toBe(true);
 const s=profile.learning, r=s.study!.session!;
 expect(r).toMatchObject({phase:'lesson',example:GRADE1_CHARACTER_TOPIC.guided.example,topic:GRADE1_CHARACTER_TOPIC.id});
 expect(r.questions).not.toContain(r.example);
 expect(r.questions.every(key=>questionById(key)?.course==='medials')).toBe(true);
 const q=questionById(r.questions[0])!;
 learningLesson(s,r.id,0,day,true);
 answerStudy(s,1,r.id,0,q.answer,day);
 expect(captureEligible(s,q,1,'medials')).toBe(false);
 reportSchoolExposure(s,1,GRADE1_CHARACTER_TOPIC.id,'taught',day);
 expect(captureEligible(s,q,1,'medials')).toBe(false); // Foundation alone has not demonstrated transfer.
 expect(profile.coins).toBe(before.coins);
 expect(profile.tickets).toBe(before.tickets);
 expect(profile.owned).toEqual(before.owned);
});
