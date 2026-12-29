import {startRun,type Family} from '../../adventure';
import {startIsland} from '../../island/server';
import {PLAYERS,type PlayerId} from '../../game-view';
import {skipCapture,answerCapture,adaptCapture,type CaptureSource} from '../../capture-trial';
import {questionById} from '../../learning';
import {topicsFor} from '../../adaptive-catalog';
import {guidedTopicMatches, reportSchoolExposure, observeAdaptive} from '../../adaptive-learning';
// Economy/curriculum tests explicitly decline the additional capture phase.
// Capture-specific tests exercise its gate, resume and first-answer semantics.
export function dismissPendingCaptures(f:Family){
 for(const {id} of PLAYERS)for(const source of ['voyage','island'] as const){
  const r=source==='voyage'?f.profiles[id].run:f.profiles[id].mathIsland?.run;
  if(r?.capture?.outcome==='pending')skipCapture(f,id,source,r.id);
 }
}
/** Economy and monster tests supply synthetic prior school and practice records. */
export function preparePendingCapture(f:Family,id:PlayerId,source:CaptureSource,day:string) {
 const p=f.profiles[id], r=source==='voyage'?p.run:p.mathIsland?.run, t=r?.capture?.trial;
 if(!r||r.capture?.outcome!=='pending'||!t?.deferred)return;
 for(const topic of topicsFor(t.grade,t.course)){
  if(!guidedTopicMatches(p.learning,topic))continue;
  reportSchoolExposure(p.learning,t.grade,topic.id,'taught',day);
  for(const q of topic.questions.map(questionById).filter(q=>q&&!q.examSources?.length).slice(0,8))
   observeAdaptive(p.learning,q!,true,false,day);
 }
 if(adaptCapture(f,id,source,r.id,day)!==true)throw Error('Capture fixture did not prepare enough questions');
}
export function completePendingCaptures(f:Family,day:string){
 for(const {id} of PLAYERS)for(const source of ['voyage','island'] as const){
  const r=source==='voyage'?f.profiles[id].run:f.profiles[id].mathIsland?.run;
  if(r?.capture?.outcome!=='pending')continue;
  preparePendingCapture(f,id,source,day);
  for(let i=r.capture.trial!.answers.length;i<3;i++)
   answerCapture(f,id,source,r.id,i,questionById(r.capture.trial!.questions[i])!.answer,day);
 }
}
export function startAfterDecliningCapture(...args:Parameters<typeof startRun>){dismissPendingCaptures(args[0]);return startRun(...args);}
export function islandAfterDecliningCapture(...args:Parameters<typeof startIsland>){dismissPendingCaptures(args[0]);return startIsland(...args);}
