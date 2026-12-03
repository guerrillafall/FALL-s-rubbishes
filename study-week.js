"use strict";

function recordStudyWeekContact(save, action) {
  if (!studyWeek.enabled) return;
  const actions=studyWeek.socialActions[action.type];
  const circle=actions?.[action.id] ?? actions?.["*"];
  if (circle) save.circles[circle]++;
}

function updateStudyVideoHabit(save, gain, detox = false) {
  if (!studyWeek.enabled && !gain) return;
  const {cap,unusedWeekDecay,detoxDecay}=studyWeek.videoHabit;
  const decay=detox?(detoxDecay ?? unusedWeekDecay):unusedWeekDecay;
  save.videoHabit=round1(Math.max(0,Math.min(cap,save.videoHabit+(gain || -decay))));
}

function homeworkPressure(save, habit=save.videoHabit) {
  const rules=studyWeek.homework;
  return habit*rules.habitFactor+save.aversion*rules.aversionFactor+save.sleepDebt*rules.sleepDebtFactor;
}

function primaryChoiceCue(save,view) {
  return save.school.stage===0 && view.playMode==="full" && !view.inExamCrunch ? studyWeek.primaryChoice : null;
}

function nextStudyWeekEvent(save, week) {
  const habit=Math.min(studyWeek.videoHabit.cap,save.videoHabit+(week.videoGain ?? 0));
  const event=studyWeek.events.find(item=>{
    if(Math.min(item.slot,week.parts-1)!==week.beats.length) return false;
    if(item.stage!==undefined && item.stage!==save.school.stage) return false;
    if(item.method && item.method!==week.action.id) return false;
    if(item.beforeExamCrunch && stages[save.school.stage].slots-save.school.used<=learning.tensionWindow) return false;
    if(item.firstStudies!==undefined && (save.skillStudied[week.action.index] ?? 0)>=item.firstStudies) return false;
    if(item.homework && (save.school.stage<studyWeek.homework.fromStage || homeworkPressure(save,habit)<studyWeek.homework.threshold)) return false;
    if(item.minHabit && habit<item.minHabit && save.sleepDebt<studyWeek.videoHabit.sleepTemptationAt) return false;
    if(week.tension<(item.minTension ?? 0) || (save.circles[item.circle] ?? 0)<(item.minCircle ?? 0)) return false;
    if(item.playModes && !item.playModes.includes(week.playMode)) return false;
    const lockedNow=Boolean(item.lockToVideo && habit>=studyWeek.videoHabit.lockAt);
    return lockedNow || !item.interval || (save.school.used+1+(item.offset ?? 0))%item.interval===0;
  });
  if(!event)return null;
  const locked=event.lockToVideo && habit>=studyWeek.videoHabit.lockAt;
  const choices=event.choices.filter(choice=>
    (!locked || choice.id==="watch") &&
    (!choice.habitMore || habit>=studyWeek.videoHabit.moreAt) &&
    habit>=(choice.minHabit ?? 0)
  );
  const story=locked && event.lockedStory ? event.lockedStory : event.story;
  return structuredClone({...event,story,choices});
}

function continueStudyWeek(save, random) {
  const week=save.pendingStudyWeek;
  while (week.beats.length<week.parts) {
    week.active=nextStudyWeekEvent(save,week);
    if (week.active) return {ok:true,state:save,event:{kind:"studyWeekPending"}};
    week.beats.push({event:"quiet",summary:studyWeek.text.quiet,quality:1});
  }
  const coverage=week.beats.reduce((sum,beat)=>sum+beat.quality,0)/week.parts;
  save.tension=week.tension;
  save.pendingStudyWeek=null;
  const result=settleLifeAction(save,week.action,random,{
    coverage,gain:week.gain,videoGain:week.videoGain ?? 0,videoSessions:week.videoSessions,copied:week.copied
  });
  if (result.ok) result.event.weekBeats=week.beats;
  return result;
}

function applyStudyWeek(save, action, random) {
  const reject=reason=>({ok:false,state:save,reason});
  if (action.type==="beginStudyWeek") {
    if (save.pendingStudyWeek) return reject(studyWeek.text.blocked);
    const intended={type:"study",index:action.index,id:action.id || "rote"};
    if (!studyWeek.enabled) return settleLifeAction(save,intended,random);
    const view=inspectLife(save);
    const error=studyActionError(save,view,intended);
    if (error) return reject(error);
    const next=structuredClone(save);
    next.pendingStudyWeek={
      action:intended, gain:view.lessonGain(intended.index,intended.id),
      tension:save.tension, playMode:view.playMode,
      parts:studyWeek.parts, beats:[], active:null
    };
    return continueStudyWeek(next,random);
  }
  const week=save.pendingStudyWeek;
  const choice=week?.active?.choices.find(item=>item.id===action.id);
  if (!choice || action.turn!==save.turn || action.step!==week.beats.length) return reject(studyWeek.text.stale);
  const next=structuredClone(save), pending=next.pendingStudyWeek;
  pending.beats.push({event:pending.active.id,summary:choice.summary,quality:choice.quality});
  pending.tension=round1(Math.max(0,Math.min(learning.tensionMax,pending.tension+(choice.tension ?? 0))));
  if (choice.contact) next.circles[choice.contact]++;
  if (choice.watchedVideo) {
    const habit=studyWeek.videoHabit;
    pending.videoGain=(pending.videoGain ?? 0)+(choice.habitMore?habit.longBeatGain:habit.beatGain);
    pending.videoSessions=(pending.videoSessions ?? 0)+1;
  }
  if (choice.copied) pending.copied=true;
  return continueStudyWeek(next,random);
}
