"use strict";
// 规则层只读入内容、存档、行动和随机数，不访问浏览器。
const round1 = value => Math.round(value * 10) / 10;
const round2 = value => Math.round(value * 100) / 100;
const odds = (power, limit) => Math.max(0, Math.min(1, power / limit - 1));
const examMax = () => WORLD.skills.length * balance.examRatios.length * balance.questionPoints;

function weightedSkill(save, i) {
  return round1(stages.reduce((sum, st, idx) => sum + (save.stageSkills?.[idx]?.[i] ?? 0) * (st.weight ?? 1), 0) + (save.legacyBonus?.[i] ?? 0));
}

function canHobby(save, i) {
  const h = interests[i];
  if (!h) return false;
  if (save.wheelchair && h.wheelchairEarly) return true;
  return (h.minStage ?? 0) <= save.school.stage;
}

function hasMethod(save, id) {
  const m = studyMethods.find(x => x.id === id);
  if (!m) return false;
  if (m.origin && m.origin !== save.origin) return false;
  if (m.wheelchair && !save.wheelchair) return false;
  if (id === "rote") return true;
  if (save.wheelchair) return true;
  return (save.planCount ?? 0) >= m.unlockPlan || (save.roteCount ?? 0) >= m.unlockRote;
}

function unlockedMethods(save) {
  return studyMethods.filter(m => hasMethod(save, m.id));
}

function newLife() {
  const first = WORLD.characters[0];
  return {
    character:0, name:first.name, talent:first.talent, theme:"night", portrait:"", backdrop:"",
    skills:WORLD.skills.map(()=>0),
    stageSkills:stages.map(()=>WORLD.skills.map(()=>0)),
    legacyBonus:WORLD.skills.map(()=>0),
    turn:0, credits:0, index:0,
    origin:null, awareness:0, planning:0, feelingSeed:0,
    contentVersion:9, learningVersion:8, fatigue:0, sleepDebt:0, aversion:0, playStreak:0, tension:0,
    effectiveTurns:0,
    pendingStudyWeek:null, circles:{study:0,play:0}, videoHabit:0,
    wheelchair:false, wheelchairUsed:false,
    rusty:WORLD.skills.map(()=>false),
    practiceTiers:WORLD.skills.map(()=>0), completedEvents:[], copied:0,
    roteCount:0, planCount:0, emptyPlans:0, mockSnapshot:null,
    skillStudied:WORLD.skills.map(()=>0), focus:null, mistake:null,
    extras:[], trophies:[], log:[],
    school:{stage:0, used:0, hobbies:interests.map(()=>0), exams:[], memories:[], journal:[], reflections:[], play:0}
  };
}

function loadLife(saved) {
  const fresh = newLife();
  if (!saved || !Array.isArray(saved.skills)) return fresh;
  const life = Object.assign(fresh,structuredClone(saved));
  life.circles={study:saved.circles?.study ?? 0,play:saved.circles?.play ?? 0};
  life.wheelchair=Boolean(saved.wheelchair);
  life.wheelchairUsed=Boolean(saved.wheelchairUsed);
  if(life.pendingStudyWeek){
    life.pendingStudyWeek.parts??=life.pendingStudyWeek.rolls?.length ?? studyWeek.parts;
    delete life.pendingStudyWeek.rolls;
  }
  if(!saved.contentVersion && saved.index>=4 && saved.extras?.length){
    life.index+=2;
    if(life.mistake?.eventIndex>=4)life.mistake.eventIndex+=2;
  }
  if (Array.isArray(saved.stageSkills) && saved.stageSkills.length===stages.length) {
    life.stageSkills=stages.map((_,si)=>WORLD.skills.map((__,ki)=>Number(saved.stageSkills[si]?.[ki] ?? 0)));
    life.legacyBonus=WORLD.skills.map((_,ki)=>Number(saved.legacyBonus?.[ki] ?? 0));
  } else {
    const empty=stages.map(()=>WORLD.skills.map(()=>0));
    const bonus=WORLD.skills.map(()=>0);
    const curStage=Math.min(stages.length-1,Math.max(0,Number(life.school?.stage ?? 0)));
    WORLD.skills.forEach((_,ki)=>{
      let remaining=round1(Math.max(0,Number(saved.skills?.[ki] ?? 0)));
      for(let si=0;si<=curStage && remaining>0;si++){
        const w=stages[si].weight || 1;
        const maxWeighted=round1(stages[si].legacyCap*w);
        const alloc=Math.min(remaining,maxWeighted);
        const raw=round1(Math.min(stages[si].legacyCap,alloc/w));
        empty[si][ki]=raw;
        remaining=round1(remaining-raw*w);
      }
      bonus[ki]=remaining;
    });
    life.stageSkills=empty;
    life.legacyBonus=bonus;
  }
  life.skills = WORLD.skills.map((_,i)=>weightedSkill(life,i));
  if(life.origin && !origins.some(o=>o.id===life.origin)) life.origin="alone";
  life.school.hobbies = interests.map((_,i)=>life.school.hobbies[i] ?? 0);
  life.rusty=WORLD.skills.map((_,i)=>Boolean(life.rusty?.[i]));
  life.copied=Number(saved.copied ?? 0);
  life.roteCount=Number(saved.roteCount ?? 0);
  life.planCount=Number(saved.planCount ?? 0);
  life.emptyPlans=Number(saved.emptyPlans ?? 0);
  life.aversion=Number(saved.aversion ?? 0);
  life.sleepDebt=Number(saved.sleepDebt ?? 0);
  life.playStreak=Number(saved.playStreak ?? 0);
  life.tension=Number(saved.tension ?? 0);
  life.effectiveTurns=saved.effectiveTurns!==undefined
    ? Number(saved.effectiveTurns)
    : round1(Math.min(25,(life.awareness||0)));
  life.mockSnapshot=saved.mockSnapshot || null;
  life.skillStudied=Array.isArray(saved.skillStudied)
    ? WORLD.skills.map((_,i)=>Number(saved.skillStudied[i] ?? 0))
    : WORLD.skills.map((_,i)=>Math.floor(life.skills[i]/5));
  if (Array.isArray(saved.practiceTiers)) {
    life.practiceTiers=WORLD.skills.map((_,i)=>Number(saved.practiceTiers[i] ?? 0));
  } else {
    life.practiceTiers=WORLD.skills.map((_,i)=>{
      const eff=round1(life.skills[i]*(life.rusty[i]?learning.rustyFactor:1)+(i===life.talent?balance.talentStart:0));
      return learning.practiceBands.filter(t=>eff>=t).length;
    });
  }
  if (Array.isArray(saved.completedEvents)) {
    life.completedEvents=[...new Set(saved.completedEvents.filter(n=>Number.isInteger(n) && n>=0))];
  } else {
    const count=Math.max(0,Number(life.index ?? 0));
    life.completedEvents=Array.from({length:count},(_,idx)=>idx);
  }
  life.index=life.completedEvents.length;
  if (!saved.learningVersion) {
    life.awareness+=life.school.exams.length*learning.examInsight;
    life.planning+=life.school.exams.length*learning.examInsight;
  }
  if (saved.character === undefined && saved.name === "林澈") life.name = WORLD.characters[0].name;
  life.contentVersion=9;
  life.learningVersion=8;
  restoreMemories(life);
  return life;
}

function depthGain(depth,amount,stage) {
  const full=Math.min(amount,Math.max(0,stage.knee-depth));
  return amount>0?Math.max(0.1,round1(full+(amount-full)*learning.overflow)):0;
}
function fatigueEfficiency(fatigue) {
  return 1-Math.min(1,fatigue/learning.fatigueLimit)*(1-learning.tiredFactor);
}
function followsPlan(save,type,index) {
  return save.focus?.type===type && save.focus.index===index;
}
function activeEventIndex(save, events, stageIndex) {
  const done=new Set(save.completedEvents ?? Array.from({length:save.index ?? 0},(_,idx)=>idx));
  const pending=events.map((e,idx)=>({e,idx})).filter(({e,idx})=>!done.has(idx) && (e.minStage??0)<=stageIndex);
  if(!pending.length)return -1;
  const currentStage=pending.find(({e,idx})=>idx<WORLD.events.length && (e.minStage??0)===stageIndex);
  if(currentStage)return currentStage.idx;
  const custom=pending.find(({idx})=>idx>=WORLD.events.length);
  if(custom)return custom.idx;
  return pending[0].idx;
}

function classRank(save, view) {
  if (save.school.stage !== 1) return null;
  const avg = WORLD.skills.reduce((sum, _, i) => sum + view.level(i), 0) / WORLD.skills.length;
  let rank;
  if (avg >= 20) rank = Math.max(1, Math.min(5, Math.round(5 - ((avg - 20) / 6) * 4)));
  else if (avg >= 13) rank = Math.max(6, Math.min(16, Math.round(16 - ((avg - 13) / 7) * 10)));
  else if (avg >= 7) rank = Math.max(17, Math.min(30, Math.round(30 - ((avg - 7) / 6) * 13)));
  else rank = Math.max(31, Math.min(50, Math.round(50 - (avg / 7) * 19)));
  const tier = classRankTiers.find(t => rank <= t.maxRank) || classRankTiers.at(-1);
  const elemScore = save.school.exams?.[0]?.score ?? 0;
  const shock = elemScore >= 550 && rank >= 25
    ? ` 心里满是问号：奇怪，我小学随便玩都能考 ${elemScore} 分，怎么一进初中突然一点都追不上别人了……`
    : "";
  return {rank, total:50, note:tier.note + shock};
}

function masteryPerf(save, view) {
  if (!view.stage) return 0;
  const diff = view.stage.difficulty;
  const parts = WORLD.skills.map((_, i) => Math.max(0, Math.min(1, (view.level(i) / diff - 0.5) / 1.6)));
  return parts.reduce((a, b) => a + b, 0) / parts.length;
}

function scoreBandFromPerf(perf) {
  return scoreBands.find(b => perf >= b.minPerf) || scoreBands.at(-1);
}

function rollBandScore(band, random) {
  return Math.floor(band.min + random() * (band.max - band.min + 1));
}

function splitScoreToMarks(score, weights) {
  const sumW = weights.reduce((a, b) => a + b, 0) || 1;
  const marks = weights.map(w => Math.min(250, Math.round(score * (w / sumW))));
  let diff = score - marks.reduce((a, b) => a + b, 0);
  for (let guard = 0; diff !== 0 && guard < 1000; guard++) {
    const idx = guard % marks.length;
    if (diff > 0 && marks[idx] < 250) { marks[idx]++; diff--; }
    else if (diff < 0 && marks[idx] > 0) { marks[idx]--; diff++; }
  }
  return marks;
}

function directHobbyBonus(save, skillIndex) {
  const s = save.school;
  return round1(interests.reduce((sum, h, j) => {
    if (h.skill !== skillIndex || !h.directDivisor) return sum;
    const unlockStage = h.unlock;
    if (s.stage < unlockStage) return sum;
    return sum + (s.hobbies[j] ?? 0) / h.directDivisor;
  }, 0));
}

function buildEstimateSnapshot(save, view, random) {
  const perf = masteryPerf(save, view);
  const trueBand = scoreBandFromPerf(perf);
  const point = rollBandScore(trueBand, random);
  const weights = WORLD.skills.map((_, i) => Math.max(1, view.level(i)));
  const marks = splitScoreToMarks(point, weights);
  return {
    stage: save.school.stage,
    atUsed: save.school.used + 1,
    point,
    min: trueBand.min,
    max: trueBand.max,
    bandId: trueBand.id,
    marks,
    feeling: trueBand.feeling
  };
}

function gaokaoEstimate(save, view) {
  const s = save.school;
  const snap = save.mockSnapshot;
  if (snap && snap.stage === s.stage && (s.used - snap.atUsed) <= learning.mockFreshWeeks) {
    const age = Math.max(0, s.used - snap.atUsed);
    return {
      ...snap,
      source: "mock",
      age,
      note: age === 0 ? "（刚考完本次模考的估分快照）" : "（第 " + snap.atUsed + " 周模考快照，已过 " + age + " 周，近期变化未重测）"
    };
  }
  // 临进高考考场前给出一次考前主观预估（未最近模考时误差较大）
  if (s.stage === 2 && view.examDue) {
    const perf = masteryPerf(save, view);
    const trueBand = scoreBandFromPerf(perf);
    const mid = Math.round((trueBand.min + trueBand.max) / 2);
    const angle = (save.feelingSeed || 1) + save.turn * 313 + s.used * 97;
    const sample = Math.sin(angle) * 43758.5453;
    const noise = (sample - Math.floor(sample)) * 2 - 1;
    const spread = [30, 22, 14, 8][view.insight] ?? 14;
    const point = Math.max(300, Math.min(680, Math.round(mid + noise * spread)));
    const feltBand = scoreBands.find(b => point >= b.min && point <= b.max) || trueBand;
    return {
      point,
      min: feltBand.min,
      max: feltBand.max,
      bandId: feltBand.id,
      feeling: feltBand.feeling + (view.insight < 2 ? "（没做近期模考，这估分心里其实也在打鼓。）" : ""),
      source: "preExam",
      note: "（考前主观预估）"
    };
  }
  return null;
}

function highLedger(save, view) {
  const s = save.school;
  // 只有达到最高认知层级（insight >= 3）且进入高中满3周，才看得懂三段能力底账与上限测算。
  const unlocked = (s.stage === 2 && s.used >= learning.highRevealWeek && view.insight >= 3) || !view.stage;
  const rows = WORLD.skills.map((name, i) => {
    const p = round1((save.stageSkills[0]?.[i] ?? 0) * stages[0].weight);
    const m = round1((save.stageSkills[1]?.[i] ?? 0) * stages[1].weight);
    const h = round1((save.stageSkills[2]?.[i] ?? 0) * stages[2].weight);
    const legacy = round1(save.legacyBonus?.[i] ?? 0);
    const hobby = directHobbyBonus(save, i);
    const hobbyName = interests.find(x => x.skill === i)?.name || "";
    const total = view.level(i);
    return {name, primary:p, middle:m, high:h, legacy, hobby, hobbyName, total};
  });
  const remainingWeeks = s.stage === 2 ? Math.max(0, stages[2].slots - s.used) : 0;
  const remainingDiscoveries = s.stage === 2 ? discoveries.filter(d => d.stage === 2 && d.at >= s.used) : [];
  const freeWeeks = Math.max(0, remainingWeeks - remainingDiscoveries.length);
  const discoveryUpper = remainingDiscoveries.reduce((sum, d) => {
    const best = Math.max(0, ...d.effects.map(ef =>
      (ef.skill !== undefined ? ef.gain * stages[2].weight : 0) +
      (ef.hobby !== undefined && interests[ef.hobby]?.directDivisor ? ef.gain / interests[ef.hobby].directDivisor : 0)
    ));
    return sum + best;
  }, 0);
  const rustyRecovery = WORLD.skills.reduce((sum, _, i) =>
    sum + (save.rusty?.[i] ? weightedSkill(save, i) * (1 - learning.rustyFactor) : 0), 0);
  const allEvents = WORLD.events.concat(save.extras || []);
  const completedSet = new Set(save.completedEvents ?? Array.from({length: save.index ?? 0}, (_, idx) => idx));
  const openEventSkills = new Set(
    allEvents.filter((e, idx) => !completedSet.has(idx) && (e.minStage ?? 0) <= 2).map(e => e.skill)
  );
  const maxAidGain = view.aids.length ? Math.max(...view.aids.map(a => a.aid.gain)) * (0.4 + 0.6 * stages[2].pace) : 0;
  const bestMethodBase = i => Math.max(...studyMethods.filter(m => (!m.origin || m.origin === save.origin) && (!m.wheelchair || save.wheelchair)).map(m => m.base + (i === save.talent ? m.talentAdd : 0)));
  const simStage2 = WORLD.skills.map((_, i) => save.stageSkills[2]?.[i] ?? 0);
  const simHobbies = interests.map((_, j) => s.hobbies[j] ?? 0);
  const sprintCount = Math.min(freeWeeks, learning.finalSprintWeeks);
  let freeUpper = 0;
  for (let w = 0; w < freeWeeks; w++) {
    const sprint = w >= freeWeeks - sprintCount ? learning.finalSprintFactor : 1;
    let bestDelta = 0, bestType = "none", bestIdx = 0, bestRawDelta = 0;
    for (let i = 0; i < WORLD.skills.length; i++) {
      const maxTransfer = interests.reduce((sum, item, j) => {
        if (item.skill !== i) return sum;
        const maxH = Math.min(balance.hobbyCap, simHobbies[j] + (freeWeeks - w) * balance.hobbyStep * learning.planFactor);
        return sum + maxH / (item.transferDivisor || balance.transferDivisor);
      }, 0);
      const studyRaw = (bestMethodBase(i) * stages[2].pace + maxTransfer) * sprint * learning.planFactor + (w === 0 && save.mistake?.skill === i ? learning.reviewGain : 0);
      const studyGain = depthGain(simStage2[i], studyRaw, stages[2]);
      if (studyGain > bestDelta) { bestDelta = studyGain; bestType = "stage"; bestIdx = i; bestRawDelta = studyGain; }
      const teachPrimaryGain = depthGain(simStage2[i], learning.teachPrimary * stages[2].pace + (w === 0 && save.mistake?.skill === i ? learning.reviewGain : 0), stages[2]);
      const teachSecGain = depthGain(simStage2[1] + (i === 1 ? teachPrimaryGain : 0), learning.teachSecondary * stages[2].pace, stages[2]);
      if (teachPrimaryGain + teachSecGain > bestDelta) { bestDelta = teachPrimaryGain + teachSecGain; bestType = "teach"; bestIdx = i; bestRawDelta = teachPrimaryGain; }
      if (openEventSkills.has(i) && maxAidGain > 0) {
        const commRaw = maxAidGain + ((w > 0 || save.mistake?.skill === i) ? learning.reviewGain : 0);
        const commGain = depthGain(simStage2[i], commRaw, stages[2]);
        if (commGain > bestDelta) { bestDelta = commGain; bestType = "stage"; bestIdx = i; bestRawDelta = commGain; }
      }
    }
    for (let j = 0; j < interests.length; j++) {
      const item = interests[j];
      if (!item.directDivisor || simHobbies[j] >= balance.hobbyCap) continue;
      const addH = Math.min(balance.hobbyCap - simHobbies[j], balance.hobbyStep * learning.planFactor);
      const hobbyGain = addH / item.directDivisor;
      if (hobbyGain > bestDelta) { bestDelta = hobbyGain; bestType = "hobby"; bestIdx = j; bestRawDelta = addH; }
    }
    if (bestType === "stage") simStage2[bestIdx] = round1(simStage2[bestIdx] + bestRawDelta);
    else if (bestType === "teach") {
      simStage2[bestIdx] = round1(simStage2[bestIdx] + bestRawDelta);
      simStage2[1] = round1(simStage2[1] + (bestDelta - bestRawDelta));
    } else if (bestType === "hobby") simHobbies[bestIdx] = Math.min(balance.hobbyCap, simHobbies[bestIdx] + bestRawDelta);
    freeUpper += bestDelta;
  }

  const currentSum = rows.reduce((a, r) => a + r.total, 0);
  const classroomUpper = remainingWeeks * studyWeek.classroom.perSubject[2] * WORLD.skills.length;
  const provenMaxSum = currentSum + rustyRecovery + discoveryUpper + freeUpper + classroomUpper;
  const targetSum = learning.topTierSkill * WORLD.skills.length;
  // 只有数学上严格不存在任何合法达标路径时，才断言 unrecoverable（已经追不上）。
  const unrecoverable = provenMaxSum < targetSum - 1e-6;
  const tight = !unrecoverable && currentSum + freeWeeks * 2.2 + discoveryUpper + classroomUpper < targetSum;
  return {
    unlocked,
    numeric: view.insight >= 3 || !view.stage,
    rows, unrecoverable, tight,
    currentAvg: round1(currentSum / WORLD.skills.length),
    targetAvg: learning.topTierSkill
  };
}

function inspectLife(save) {
  const s = save.school, stage = stages[s.stage];
  const examDue = Boolean(stage && s.used >= stage.slots);
  const origin=origins.find(o=>o.id===save.origin);
  let discovery = !examDue && discoveries.find(d=>d.stage===s.stage && d.at===s.used);
  if(origin && discovery && s.stage===0 && s.used===0) {
    discovery={...discovery,choices:[...discovery.choices,origin.first],results:[...discovery.results,origin.result],
      effects:[...discovery.effects,{kind:"discovery",skill:origin.skill,gain:2}]};
  }
  const events = WORLD.events.concat(save.extras);
  const completed=new Set(save.completedEvents ?? Array.from({length:save.index ?? 0},(_,idx)=>idx));
  const eventIndex=stage?activeEventIndex(save,events,s.stage):-1;
  const activeEvent=eventIndex>=0?events[eventIndex]:null;
  const hasFutureEvents=stage?events.some((e,idx)=>!completed.has(idx) && (e.minStage??0)>s.stage):false;
  const level = i => round1(weightedSkill(save,i)*(save.rusty[i]?learning.rustyFactor:1) + directHobbyBonus(save,i) + (i === save.talent ? balance.talentStart : 0));
  const hobbyBoost = i => {
    const h = interests[i];
    if (h.skill === undefined) return 0;
    const unlockStage = save.wheelchair && h.wheelchairEarly ? 0 : h.unlock;
    if (s.stage < unlockStage) return 0;
    return s.hobbies[i] / (h.transferDivisor || balance.transferDivisor);
  };
  function lessonGain(i, methodId="rote") {
    const method = studyMethods.find(m=>m.id===methodId) || studyMethods[0];
    const isAhead = methodId === "ahead" && Boolean(stages[s.stage + 1]);
    const targetStageIdx = isAhead ? s.stage + 1 : s.stage;
    const targetStage = stages[targetStageIdx];
    let rawBase = method.base, rawTalent = method.talentAdd;
    if (isAhead && s.stage === 0) {
      if (hasMethod(save, "reflect")) { rawBase = 4.8; rawTalent = 1.6; }
      else if (hasMethod(save, "mentor")) { rawBase = 4.2; rawTalent = 1.4; }
      else { rawBase = 2.8; rawTalent = 0.9; }
    }
    const base = rawBase + (i === save.talent ? rawTalent : 0);
    const boost = methodId==="rote" ? 0 : interests.reduce((sum,h,j)=>sum+(h.skill===i ? hobbyBoost(j) : 0),0);
    const tiredFactor = fatigueEfficiency(save.fatigue);
    const sleepFactor = (save.sleepDebt||0)>0 ? learning.sleepDebtFactor : 1;
    const sprintNow = s.stage===2 && Math.max(0,stage.slots-s.used)<=learning.finalSprintWeeks && Math.max(0,stage.slots-s.used)>0;
    const avFactor = !sprintNow && (save.aversion||0)>=learning.aversionWarn && !followsPlan(save,"study",i) ? 0.72 : 1;
    const sprintFactor = sprintNow ? learning.finalSprintFactor : 1;
    const classroomFactor=s.stage===1?studyWeek.classroom.middleSelfStudy:1;
    const habitFactor=1-(save.videoHabit/studyWeek.videoHabit.cap)*studyWeek.videoHabit.studyPenalty;
    const efficient=(base*targetStage.pace+boost)*tiredFactor*sleepFactor*avFactor*sprintFactor*classroomFactor*habitFactor;
    const planMult=followsPlan(save,"study",i)?(save.focus?.hollow?1.15:learning.planFactor):1;
    const planned=efficient*planMult;
    const curStageVal=save.stageSkills[targetStageIdx]?.[i] ?? 0;
    return depthGain(curStageVal,planned+(save.mistake?.skill===i?learning.reviewGain:0),targetStage);
  }
  function challengeOdds(aid) {
    const event = activeEvent;
    const total = (level(event.skill)+aid.add)*aid.factor;
    return {total, probability:odds(total,event.limit)};
  }
  const stamp = stage ? stage.name+" · 第 "+Math.min(s.used+1,stage.slots)+" 周" : "毕业纪念";
  const insight=insightRules.levels.filter(lv=>save.awareness>=lv.awareness && save.planning>=lv.planning && (save.effectiveTurns||0)>=lv.effective).length;
  const aids=WORLD.aids.map((aid,index)=>({aid,index})).filter(({aid})=>(!aid.origin || aid.origin===save.origin) && (!aid.wheelchair || save.wheelchair));
  function impression(p,index) {
    if(p===1)return insightRules.certain;
    // 每个时段和做法拥有固定的主观印象。刷新或反复打开选项不会重掷。
    const angle=save.feelingSeed+save.turn*571+Math.max(0,eventIndex)*41+index*131;
    const sample=Math.sin(angle)*43758.5453;
    const noise=sample-Math.floor(sample), clarity=[0,0.25,0.52,0.75][insight];
    const rating=noise*(1-clarity)+p*clarity;
    return insightRules.feelings[Math.min(insightRules.feelings.length-1,Math.floor(rating*insightRules.feelings.length))];
  }
  function examFeeling() {
    const chances=WORLD.skills.flatMap((_,i)=>balance.examRatios.map(r=>odds(level(i),stage.difficulty*r)));
    return impression(chances.reduce((sum,n)=>sum+n,0)/chances.length,77);
  }
  const weeks=stage?Math.max(0,stage.slots-s.used):null;
  const gradeLabel=!stage?"":s.stage<2?stage.name:s.used<6?"高一":s.used<learning.highSeniorWeek?"高二":"高三";
  const playMode=!stage?"banned":s.stage<2?"full":s.used<learning.highSeniorWeek?"sneak":"banned";
  const finalSprint=Boolean(stage && s.stage===2 && weeks<=learning.finalSprintWeeks && weeks>0);
  const inExamCrunch=Boolean(stage && weeks<=learning.tensionWindow);
  const ten=save.tension||0, av=save.aversion||0;
  const rawTension=!stage?"":ten>=7?tensionLines.severe:ten>=4?tensionLines.medium.replace("{exam}",stage.exam):(inExamCrunch || ten>=1.5)?tensionLines.mild.replace("{exam}",stage.exam).replace("{weeks}",Math.max(1,weeks)):"";
  const tensionVoice=finalSprint?[tensionLines.sprint.replace("{weeks}",weeks),ten>=4?rawTension:""].filter(Boolean).join(" "):rawTension;
  const aversionVoice=!stage || finalSprint?"":av>=learning.aversionMax?aversionLines.max:av>=learning.aversionBlock?aversionLines.block:av>=learning.aversionWarn?((save.playStreak||0)>=2?aversionLines.playWild:aversionLines.mild):"";
  const stageBanner=!stage?"":s.stage<2?stage.banner
    :finalSprint?"高考最后 "+weeks+" 周：有种快要死了的感觉，但这最后几周无论如何也要咬牙拼下去，对得起自己。"
    :playMode==="sneak"?"课业压得喘不过气，光明正大的玩乐没了，只剩深夜被窝和课桌抽屉里偷来的片刻。"
    :"高三已经全面禁止娱乐，连偷偷玩的机会都没了。";
  const view = {weeks,gradeLabel,playMode,finalSprint,stageBanner,inExamCrunch,tensionVoice,aversionVoice,
    aversionMaxed:!finalSprint && av>=learning.aversionMax,
    aversionBlocked:i=>!finalSprint && (save.aversion||0)>=learning.aversionBlock && !followsPlan(save,"study",i),
    stage, examDue, discovery, events,
    event:activeEvent, eventIndex, hasFutureEvents, level, lessonGain, hobbyBoost,
    methods:unlockedMethods(save),
    origin,insight,aids,feeling:i=>impression(challengeOdds(WORLD.aids[i]).probability,i),examFeeling,
    challengeOdds,stamp,free:Boolean(origin && stage && !examDue && !discovery)};
  view.rank = classRank(save, view);
  view.ledger = highLedger(save, view);
  view.estimate = gaokaoEstimate(save, view);
  return view;
}

function optionWhisper(save, view, actionType, index) {
  const s=save.school, stage=s.stage, played=s.play, aware=save.awareness, plans=save.planCount||0;
  const av=save.aversion||0, ten=save.tension||0, streak=save.playStreak||0;
  if (actionType==="copy") {
    if (av>=learning.aversionMax) return "彻底不想动脑了……快点抄完答案交差吧，管他呢！";
    if (av>=learning.aversionBlock) return "脑子已经罢工了，别折磨自己了，直接抄答案多痛快…";
    if (stage===0) {
      if (played>=2 || av>=learning.aversionWarn) return "外头大家还在玩呢，干脆抄一份早点下楼吧？";
      if (aware<4) return "小学只要玩就好，先抄完交差算了";
      return "虽然想快点出去玩，但抄来的东西好像过两天就忘了";
    }
    if (stage===1) {
      if (aware<6 || played>=5 || av>=learning.aversionWarn) return "作业这么多，要不先抄一份交上去再说？";
      return "已经初中了，抄作业只能糊弄本子，糊弄不了中考";
    }
    if (aware<8 || save.copied>=3) return "实在写不动了有点想直接抄，可考场上没人给答案…";
    return "现在抄答案，省下的每分钟都会在考场上还回去";
  }
  if (actionType==="study" || actionType==="rote") {
    if (view.finalSprint) return "最后几周觉得自己快要死了，豁出去拼这一把，至少对得起自己";
    if (av>=learning.aversionBlock && !followsPlan(save,"study",index)) return "心里实在抵触，看一眼题就烦得静不下心…";
    if (av>=learning.aversionWarn && !followsPlan(save,"study",index)) return "最近学得有点腻，提不太起劲";
    if (view.inExamCrunch && ten>=4) return "心跳好快，坐下来做几道题或许能踏实一点";
    if (stage===0 && (played>=2 || aware<4)) return "自己写好慢呀，窗外大家都在玩呢…";
    if (save.fatigue>=learning.fatigueLimit) return "脑子有点发沉，眼睛也发酸";
    if (actionType==="rote" && !hasMethod(save,"mentor")) return "只能先一题一题硬啃了";
    if (actionType==="rote") return "这样埋头死刷好像挺费劲的";
    if (save.mistake?.skill===index) return "上次就卡在这科，顺着重做一遍吧";
    if (stage===1) return "周围人都在赶进度，自己啃下来才踏实";
    if (stage===2) return "每一道自己算明白的题，都是考场上的底气";
    return "";
  }
  if (actionType==="planEntry" || actionType==="planAction") {
    if (av>=learning.aversionBlock) return "不想学的时候，先列张计划逼自己动起来吧";
    if (stage===1 && view.rank && view.rank.rank>=17 && plans>=1) return "名次这么靠后，不如先重新画一份逆袭计划表才安心！";
    if (plans>=3) return "写计划的掌控感太上头了……先别急着做题，把表再改完美一点吧";
    if (plans===2) return "刚才那版还能排得更细，再花一周重写一张彩笔计划表？";
    if (plans===1) return "把计划表排得整整齐齐的好舒服，好像已经学会一半了";
    return "";
  }
  if (actionType==="hobby") {
    const h=interests[index];
    if ((h?.aversionHeal||0)>=3 && (av>=learning.aversionWarn || ten>=4)) return "换换心境，或许能把心里那股烦躁和慌乱压下去";
    return "";
  }
  if (actionType==="play") {
    if (view.playMode==="banned") return uiText.noPlayHigh;
    if (view.playMode==="sneak") return "不敢光明正大地玩，只能在被窝或抽屉里偷一点喘息";
    if (view.inExamCrunch) return "离考试只剩最后几周了，这会儿出去玩心里怕是会更慌…";
    if (streak>=2) return "连着玩了好几阵，再玩下去怕是更不想碰书本了";
    return "";
  }
  return "";
}

function buildExamPaper(save) {
  const view=inspectLife(save);
  if(!view.stage)return null;
  const s=save.school, perSkill=balance.examQuestionsPerSkill;
  const items=[];
  for(let skill=0;skill<WORLD.skills.length;skill++){
    const ratio=view.level(skill)/view.stage.difficulty;
    const tier=ratio>=learning.easyRatio?"easy":ratio>=learning.mediumRatio?"medium":"hard";
    const bank=examQuestions[skill][tier];
    const baseOffset=(s.stage*perSkill + ((save.feelingSeed||0)+skill*7)%bank.length)%bank.length;
    for(let k=0;k<perSkill;k++){
      const qObj=bank[(baseOffset+k)%bank.length];
      items.push({skill,tier,q:qObj.q,options:qObj.options,answer:qObj.answer});
    }
  }
  return {stage:s.stage,name:view.stage.exam,items};
}

function highRetrospectLine(save, view, skillIndex) {
  if(save.school.stage!==2)return "";
  if(view.ledger.unlocked && view.ledger.unrecoverable)return highRetrospect.regretUnrecoverable;
  const weakNow=view.level(skillIndex)<22;
  if(save.copied>=2 && weakNow)return highRetrospect.regretCopied;
  if((save.stageSkills[0]?.[skillIndex] ?? 0)<5 && weakNow)return highRetrospect.regretSkill[skillIndex];
  const hasTransfer=interests.some((h,j)=>h.skill===skillIndex && view.hobbyBoost(j)>0);
  if(hasTransfer && highRetrospect.gladTransfer[skillIndex])return highRetrospect.gladTransfer[skillIndex];
  return highRetrospect.gladSkill[skillIndex];
}

function graduationScore(save) {
  const exam = save.school.exams.at(-1).score;
  const parts = save.school.hobbies.map(n=>round1(exam*balance.hobbyWeight*n/balance.hobbyCap));
  const hobbyTotal = round1(parts.reduce((sum,n)=>sum+n,0));
  const lifestyle = evaluateLifestyle(save);
  const lifestyleTotal = lifestyle.total;
  const academicTotal = round1(exam + hobbyTotal);
  const total = round1(exam + hobbyTotal + lifestyleTotal);
  const assessment=examAssessment(save.school.exams.at(-1));
  const doneCount=Array.isArray(save.completedEvents)?save.completedEvents.length:save.index;
  const commission=doneCount===0?"none":doneCount>=WORLD.events.length+save.extras.length?"all":"some";
  const depth=Math.max(0,...save.school.hobbies)/balance.hobbyCap;
  const interest=depth>=learning.deepInterest?"deep":depth>0?"explored":"none";
  return {exam,parts,hobbyTotal,lifestyleTotal,academicTotal,total,grade:assessment.grade,commission,interest};
}

function pickAdmission(save, examScore) {
  const tier = universityTiers.find(t => examScore >= t.minScore) || universityTiers.at(-1);
  const seed = Math.abs((save.feelingSeed || 1) * 131 + examScore * 17 + (save.turn || 0) * 31 + (save.school?.play || 0) * 7);
  const school = tier.schools[seed % tier.schools.length];
  return {
    name: school.name,
    tags: [...school.tags],
    tierLabel: tier.tierLabel,
    note: tier.note,
    examScore
  };
}

function evaluateLifestyle(save) {
  const journal = save.school?.journal || [];
  const max = lifestyleRules.maxScore;
  const playIdOf = e => e.playId || playActivities.find(p => p.name === e.subject)?.id || "";
  let gameUses = 0, homePhoneUses = 0, pcUses = 0, arcadeUses = 0, outCount = 0;
  let stayUpUses = 0, schoolPhoneUses = 0;
  const videoUses = journal.reduce((sum, e) => sum + (e.videoSessions ?? Number(e.outcome?.feeling === "playVideo")), 0);
  for (const e of journal) {
    if (e.kind !== "play") continue;
    const pid = playIdOf(e);
    if (pid === "game") gameUses++;
    else if (pid === "phone") homePhoneUses++;
    else if (pid === "pc") pcUses++;
    else if (pid === "video") { /* counted in videoUses */ }
    else if (pid === "sneakNight" || e.outcome?.feeling === "sneakNight") stayUpUses++;
    else if (pid === "schoolPhone" || e.outcome?.feeling === "schoolPhone") schoolPhoneUses++;
    else if (pid === "arcade") { arcadeUses++; outCount++; }
    else outCount++;
  }
  const homeCount = gameUses + homePhoneUses + pcUses + videoUses + stayUpUses + schoolPhoneUses;
  const playCircle = save.circles?.play || 0;

  const videoScore = Math.min(max, Math.round(videoUses * 22 + (save.videoHabit || 0) * 10 + schoolPhoneUses * 10 + homePhoneUses * 8));
  const esportsScore = Math.min(max, Math.round(gameUses * 25 + pcUses * 18 + stayUpUses * 20 + arcadeUses * 15 + homePhoneUses * 10));
  const outgoingScore = Math.min(max, Math.round(outCount * 20 + playCircle * 14));

  const tierText = (v, labels) => v >= 120 ? labels[3] : v >= 75 ? labels[2] : v >= 30 ? labels[1] : labels[0];
  const scores = [
    {key:"video", label:"刷视频", score:videoScore, max, grade:tierText(videoScore, ["远离算法","轻度摸鱼","重度刷屏","信息流十级"])},
    {key:"esports", label:"电竞", score:esportsScore, max, grade:tierText(esportsScore, ["游戏绝缘","休闲娱乐","资深玩家","赛博战神"])},
    {key:"outgoing", label:"现充社交", score:outgoingScore, max, grade:tierText(outgoingScore, ["足不出户","偶尔透风","阳光户外","顶级社牛"])}
  ];

  const otakuIndex = videoScore + esportsScore;
  const normieIndex = outgoingScore;
  let personaKey = "casual";
  if (otakuIndex < 35 && normieIndex < 35) personaKey = "ascetic";
  else if (otakuIndex >= 90 && normieIndex >= 70) personaKey = "hybrid";
  else if ((otakuIndex >= 60 && otakuIndex >= normieIndex * 1.4) || (homeCount >= 3 && homeCount >= outCount * 1.5)) personaKey = "otaku";
  else if ((normieIndex >= 50 && normieIndex * 1.3 >= otakuIndex) || (outCount >= 3 && outCount >= homeCount * 1.5)) personaKey = "outgoing";

  return {
    persona: lifestyleRules.personas[personaKey],
    scores,
    total: videoScore + esportsScore + outgoingScore,
    maxTotal: max * scores.length,
    homeCount,
    outCount
  };
}

function buildGraduationReport(save) {
  const view=inspectLife(save), score=graduationScore(save), s=save.school;
  const journal=s.journal || [];
  const primaryPlay=journal.filter(e=>e.stage===0 && e.kind==="play").length;
  const primaryStudy=journal.filter(e=>e.stage===0 && e.kind==="study").length;
  const studyTotal=journal.filter(e=>e.kind==="study").length;
  const aiUses=journal.filter(e=>e.outcome?.feeling==="aiAssist").length;
  const mentorUses=journal.filter(e=>e.outcome?.feeling==="mentor").length;
  const reflectUses=journal.filter(e=>e.outcome?.feeling==="reflect").length;
  const stayUpUses=journal.filter(e=>e.outcome?.feeling==="sneakNight").length;
  const phoneUses=journal.filter(e=>e.outcome?.feeling==="schoolPhone").length;
  const videoUses=journal.reduce((sum,e)=>sum+(e.videoSessions ?? Number(e.outcome?.feeling==="playVideo")),0);
  const emptyPlanUses=save.emptyPlans!==undefined
    ? (save.emptyPlans || 0)
    : journal.filter(e=>e.kind==="plan" && e.outcome?.feeling==="planAddict").length;
  const hadUnrecoverable=journal.some(e=>e.feedback?.includes("highRevealUnrecoverable"));
  const teachUses=journal.filter(e=>e.kind==="teach").length;
  const mockUses=journal.filter(e=>e.kind==="mock").length;
  const roteUses=save.roteCount || 0;
  const planUses=save.planCount || 0;
  const copied=save.copied || 0;
  const hobbyMax=Math.max(0,...s.hobbies);
  const doneEvents=Array.isArray(save.completedEvents)?save.completedEvents.length:save.index;
  const totalEvents=WORLD.events.length+(save.extras?.length||0);
  const avgSkill=round1((view.level(0)+view.level(1)+view.level(2))/WORLD.skills.length);
  const isPlanAddict=emptyPlanUses>=3 || (planUses>=6 && studyTotal<=planUses*1.35);

  let archKey="freeWanderer";
  if(score.exam>=600 && hobbyMax<25 && doneEvents===0 && s.play<=3 && !isPlanAddict) archKey="pureTestMachine";
  else if(stayUpUses>=2) archKey="nightOwl";
  else if(isPlanAddict) archKey="planCollector";
  else if((s.play>=14 && avgSkill<25) || copied>=4 || (videoUses>=3 && avgSkill<28)) archKey="playHedonist";
  else if(primaryPlay>=8 && primaryStudy<=4) archKey="lateAwakening";
  else if(roteUses>=6 && mentorUses+reflectUses<=2) archKey="roteGrinder";
  else if(avgSkill>=30 && copied<=1) archKey="steadyMaster";
  const archetype=graduationReflections.archetypes[archKey];

  const roasts=[];
  const addRoast=(key,vars={})=>{
    const tpl=graduationReflections.roasts[key];
    if(!tpl)return;
    let body=tpl.body;
    for(const [k,v] of Object.entries(vars)) body=body.replaceAll("{"+k+"}",String(v));
    roasts.push({key,tag:tpl.tag,title:tpl.title,body});
  };
  if(score.exam>=600 && hobbyMax<25 && doneEvents===0) addRoast("pureTestMachine");
  else if(s.play<=2 && studyTotal>=15) addRoast("grinderNoLife");
  if(roteUses>=6 && roteUses>=mentorUses+reflectUses) addRoast("roteSelfMove");
  if(stayUpUses>=1) addRoast("nightOwl",{stayUp:stayUpUses});
  if(phoneUses>=1) addRoast("schoolPhone",{phone:phoneUses});
  if(emptyPlanUses>=2 || (planUses>=6 && studyTotal<=planUses*1.4)) {
    addRoast("planArtist",{
      plans:planUses,
      emptyNote:emptyPlanUses>0?`（其中至少 ${emptyPlanUses} 次是在旧计划还没落地时就急着重画新表）`:""
    });
  }
  if(s.play>=10) addRoast("playAddict",{plays:s.play,primaryPlay});
  if(videoUses>=2) addRoast("videoJunkie",{videos:videoUses});
  if(copied>=2) addRoast("copyKing",{copied});
  if(view.insight>=3 && (hadUnrecoverable || avgSkill<32)) addRoast("clearEyedDoom");
  if((s.exams[0]?.score ?? 0)>=550 && (s.exams[1]?.score ?? 999)<=480) addRoast("primaryIllusion",{e0:s.exams[0].score,e1:s.exams[1].score});
  if(save.wheelchair || save.wheelchairUsed || aiUses>0) addRoast("wheelchairCheat",{ai:aiUses});
  if(!roasts.length) addRoast("rareSurvivor");

  const examTrail=s.exams.map(ex=>({
    name:ex.name, score:ex.score, marks:ex.marks || [0,0,0], status:ex.status || "normal"
  }));

  const items=[];
  // 01-03: 数学、语文、科学答卷
  WORLD.skills.forEach((name,i)=>{
    const val=view.level(i);
    const tier=val>=33?"high":val>=20?"mid":"low";
    const badge=(tier==="high"?"扎实":tier==="mid"?"稳健":"偏薄")+" · 实力 "+val;
    const p=round1((save.stageSkills[0]?.[i]??0)*stages[0].weight);
    const m=round1((save.stageSkills[1]?.[i]??0)*stages[1].weight);
    const h=round1((save.stageSkills[2]?.[i]??0)*stages[2].weight);
    const hb=directHobbyBonus(save,i);
    const hName=interests.find(x=>x.skill===i)?.name || "";
    const gkMark=s.exams.at(-1)?.marks?.[i] ?? 0;
    const studyCnt=journal.filter(e=>e.kind==="study" && e.subject===name).length;
    const copyCnt=journal.filter(e=>(e.kind==="copy" || e.homeworkCopied) && e.subject===name).length;
    const behavior=`三学段底子构成：小学 ${p}（×${stages[0].weight}）+ 初中 ${m}（×${stages[1].weight}）+ 高中 ${h}（×${stages[2].weight.toFixed(1)}）`
      +(hb>0?` + ${hName}直接加成 ${hb}`:"")
      +`；全程共专题学习 ${studyCnt} 次`
      +(copyCnt>0?`、抄答案 ${copyCnt} 次`:"")
      +`，高考该科拿到 ${gkMark} 分。`;
    const ref=graduationReflections.skills[i][tier];
    items.push({
      index:"0"+(i+1), label:`第 ${i+1} 题 · ${name}答卷`, badge,
      behavior, mindset:ref.mindset, consequence:ref.consequence,
      text:behavior+" "+ref.mindset+" "+ref.consequence
    });
  });

  // 04: 学习方法与计划表
  const methodKey=isPlanAddict?"planTrap":(roteUses>=5 && mentorUses+reflectUses<=2)?"roteHeavy":"balanced";
  const mRef=graduationReflections.methods[methodKey];
  const methodBehavior=`十二年里你埋头死学 ${roteUses} 次、请教学长学姐 ${mentorUses} 次、总结经验 ${reflectUses} 次`
    +(teachUses>0?`、小组讲题 ${teachUses} 次`:"")
    +(mockUses>0?`、限时模考 ${mockUses} 次`:"")
    +`，一共画了 ${planUses} 份计划表`
    +(emptyPlanUses>=2?`（含反复重画 ${emptyPlanUses} 次）`:"")+"。";
  items.push({
    index:"04", label:"第 4 题 · 学习方法与计划表",
    badge:methodKey==="planTrap"?"计划成瘾":methodKey==="roteHeavy"?"死学偏多":"得法从容",
    behavior:methodBehavior, mindset:mRef.mindset, consequence:mRef.consequence,
    text:methodBehavior+" "+mRef.mindset+" "+mRef.consequence
  });

  // 05: 作业诚实度与童年玩耍
  const copyKey=copied>=3?"copiedMany":copied>0?"copiedFew":"copiedNone";
  const playKey=primaryPlay>=8?"playedPrimaryHeavy":s.play>=4?"playedBalanced":"playedTooLittle";
  const cRef=graduationReflections.habits[copyKey], pRef=graduationReflections.habits[playKey];
  const habitBehavior=`整个学程里，你一共抄过 ${copied} 次作业答案，累计玩耍 ${s.play} 次（小学占 ${primaryPlay} 次，小学主动学习 ${primaryStudy} 次`
    +(videoUses>0?`，刷短视频 ${videoUses} 次`:"")
    +(stayUpUses>0?`，高中熬夜偷玩 ${stayUpUses} 次`:"")
    +(phoneUses>0?`，校内偷玩手机 ${phoneUses} 次`:"")
    +`）。`;
  items.push({
    index:"05", label:"第 5 题 · 作业态度、玩乐与熬夜",
    badge:(copied>0?"抄过 "+copied+" 次":"从未抄答案")+" · 玩耍 "+s.play+" 次"+(stayUpUses>0?" · 熬夜 "+stayUpUses+" 次":""),
    behavior:habitBehavior,
    mindset:cRef.mindset+" "+pRef.mindset,
    consequence:cRef.consequence+" "+pRef.consequence,
    text:habitBehavior+" "+cRef.consequence+" "+pRef.consequence
  });

  // 06: 课余热爱（绘画、编程、音乐）
  const hobbyDetails=interests.map((h,i)=>`${h.name} ${s.hobbies[i]}/${balance.hobbyCap}`).join("、");
  const iRef=graduationReflections.interestsSummary[score.interest];
  const hobbyBehavior=`课余积累明细：${hobbyDetails}。毕业档案中由兴趣带来的拓展折算合计 ${round1(score.parts.reduce((a,b)=>a+b,0))} 分。`;
  items.push({
    index:"06", label:"第 6 题 · 考卷之外的热爱",
    badge:score.interest==="deep"?"深耕留光":score.interest==="explored"?"浅尝留痕":"作品袋空白",
    behavior:hobbyBehavior, mindset:iRef.mindset, consequence:iRef.consequence,
    text:hobbyBehavior+" "+iRef.mindset+" "+iRef.consequence
  });

  // 07: 观星社实践委托
  const commRef=graduationReflections.commissionsSummary[score.commission];
  const commBehavior=`观星社实践进度：共完成 ${doneEvents} / ${totalEvents} 项委托`
    +(save.trophies.length?`（留下「${save.trophies.join("」「")}」）`:"（未留下社团实践纪念物）")+"。";
  items.push({
    index:"07", label:"第 7 题 · 观星社实战检验",
    badge:`完成 ${doneEvents}/${totalEvents}`,
    behavior:commBehavior, mindset:commRef.mindset, consequence:commRef.consequence,
    text:commBehavior+" "+commRef.mindset+" "+commRef.consequence
  });

  // 08: 自我观察与元认知
  const metaIdx=view.insight>=3?2:view.insight>=2?1:0;
  const metaRef=graduationReflections.metacognition[metaIdx];
  const offDays=s.exams.filter(e=>e.status==="offDay").length;
  const metaBehavior=`最终认知层级达到 ${view.insight} / 3 级（有效学习投入 ${round1(save.effectiveTurns||0)} 次，自我觉察 ${round1(save.awareness)}、规划执行 ${round1(save.planning)}）`
    +(offDays>0?`，期间有 ${offDays} 次面对送分卷却因状态失常考砸`:"")+"。";
  items.push({
    index:"08", label:"第 8 题 · 观察自己与成长觉察",
    badge:view.insight>=3?"清醒通透":view.insight>=2?"渐渐明朗":"多凭直觉",
    behavior:metaBehavior, mindset:metaRef.mindset, consequence:metaRef.consequence,
    text:metaBehavior+" "+metaRef.mindset+" "+metaRef.consequence
  });

  const admission=pickAdmission(save,score.exam);
  const lifestyle=evaluateLifestyle(save);
  return {score,admission,lifestyle,archetype,archKey,roasts,examTrail,items,thesis:graduationReflections.coreThesis};
}

function studyActionError(save,view,action) {
  if (!view.free) return "当前时段不能执行这个行动。";
  if (!Number.isInteger(action.index) || !WORLD.skills[action.index]) return "未知学科。";
  if (!canStudyMethod(save,action.index,action.id || "rote")) return "还没摸索出这种学习方法。";
  if (view.aversionBlocked(action.index)) return aversionLines.block;
  return "";
}

function canStudyMethod(save,skill,id) {
  if(id!=="ahead")return hasMethod(save,id);
  const st=save.school.stage, threshold=studyWeek.aheadAt[st];
  if(threshold===undefined || !stages[st+1])return false;
  if(st===0)return (save.stageSkills[0]?.[skill] ?? 0)>=threshold;
  return hasMethod(save,"reflect") && weightedSkill(save,skill)>=threshold;
}

function applyAction(save,action,random=Math.random) {
  if (action.type==="beginStudyWeek" || action.type==="resolveStudyBeat") return applyStudyWeek(save,action,random);
  if (save.pendingStudyWeek && action.type!=="quit") return {ok:false,state:save,reason:studyWeek.text.blocked};
  return settleLifeAction(save,action,random);
}

function settleLifeAction(save, action, random, week = null) {
  const view = inspectLife(save);
  const reject = reason => ({ok:false, state:save, reason});
  const next = structuredClone(save), s = next.school;
  if (action.type==="origin") {
    const origin=origins.find(o=>o.id===action.id);
    if(save.origin || !origin)return reject("这段人生已有来处。");
    next.origin=origin.id;
    next.feelingSeed=Math.floor(random()*1000000)+1;
    if(!save.turn)next.credits=0;
    return {ok:true,state:next,event:{kind:"origin",description:origin.opening,
      outcome:{sceneKey:"origin",art:origin.art||"",feeling:"origin",title:origin.tag||origin.label}}};
  }
  if(!save.origin)return reject("先选一个开局。");
  if (action.type === "restart" || action.type === "quit") {
    if (action.type === "restart" && view.stage) return reject("毕业后可以重新开始。");
    const life = newLife();
    for (const key of ["name","character","portrait","backdrop","talent","theme","extras"]) life[key]=next[key];
    return {ok:true,state:life,event:{kind:action.type}};
  }
  if (action.type === "exam") {
    if (!view.examDue) return reject("还没到考试时间。");
    const paper=buildExamPaper(save);
    const basePerf=masteryPerf(save,view);
    const easyCount=paper.items.filter(x=>x.tier==="easy").length;
    const hardCount=paper.items.filter(x=>x.tier==="hard").length;
    let perf=basePerf, weights=WORLD.skills.map((_,i)=>Math.max(1,view.level(i)));
    if (Array.isArray(action.answers)) {
      if (action.answers.length!==paper.items.length) return reject("还有题目没有答完。");
      const perCorrect=WORLD.skills.map(()=>0);
      let correct=0;
      paper.items.forEach((item,idx)=>{
        if (action.answers[idx]===item.answer) { correct++; perCorrect[item.skill]++; }
      });
      const acc=correct/paper.items.length;
      // 单调性保证：固定正确率下，能力提升绝不会导致分数倒挂；
      // 低能力全对难题最多触发 0.62（550~600 档临场奇迹），绝不反超高能力全对。
      perf=Math.max(basePerf*(0.2+0.8*acc), acc*0.62);
      weights=WORLD.skills.map((_,i)=>Math.max(1,perCorrect[i]*2+view.level(i)/10));
    }
    const tensionPenalty=Math.max(0,(save.tension||0)-2)*learning.tensionPenaltyStep;
    perf=Math.max(0,perf-tensionPenalty);
    const band=scoreBandFromPerf(perf);
    const score=rollBandScore(band,random);
    const max=examMax();
    const marks=splitScoreToMarks(score,weights);
    const status=(save.tension||0)>=6 && score<600 && basePerf>=0.58 ? "nervous"
      : easyCount>=4 && score<490 ? "offDay"
      : hardCount>=4 && score<490 ? "overwhelmed"
      : hardCount>=4 && score>=550 ? "miracle" : "normal";
    const exam = {name:view.stage.exam,marks,score,max,band:band.id,status,tiers:paper.items.map(x=>x.tier)};
    s.exams.push(exam);
    const reflection = stageReflection(next,s.stage,exam);
    s.reflections.push(reflection);
    s.stage++; s.used=0;
    next.awareness+=learning.examInsight;next.planning+=learning.examInsight;
    next.focus=null;next.fatigue=0;next.mockSnapshot=null;
    next.tension=0;next.sleepDebt=0;next.playStreak=0;next.aversion=round1((next.aversion||0)*0.5);
    if(stages[s.stage])next.rusty=next.skills.map(n=>n>0);
    next.log.unshift(exam.name+"结束，合计 "+exam.score+" / "+exam.max+"。");
    return {ok:true,state:next,event:{kind:"exam",exam,reflection}};
  }
  if (!view.free && !(view.discovery && action.type==="discover")) return reject("当前时段不能执行这个行动。");
  let kind=action.type, subject="", description="", title="", brokeThrough=false, retrospect="", studyMethod="rote", playAct=null;
  const i=action.index;
  const valid = array => Number.isInteger(i) && i>=0 && i<array.length;
  const feedback=[];
  function recall(skill) {
    if(next.rusty[skill]){
      next.rusty[skill]=false;
      if(!feedback.includes("recalled"))feedback.push("recalled");
    }
  }
  function review() {
    next.mistake=null;
    next.awareness+=learning.reviewAwareness;
    feedback.push("reviewed");
  }
  function learn(skill,amount) {
    const st=s.stage;
    const cur=next.stageSkills[st][skill];
    next.stageSkills[st][skill]=round2(cur+depthGain(cur,amount,view.stage));
    next.skills[skill]=weightedSkill(next,skill);
  }
  function erodeSkills(amount) {
    WORLD.skills.forEach((_,k)=>{
      let left=amount;
      for(let si=s.stage;si>=0 && left>0;si--){
        const cur=next.stageSkills[si][k];
        if(cur<=0)continue;
        const drop=Math.min(cur,left);
        next.stageSkills[si][k]=round2(cur-drop);
        left=round2(left-drop);
      }
      next.skills[k]=weightedSkill(next,k);
    });
  }
  const hadMentor=hasMethod(save,"mentor"), hadReflect=hasMethod(save,"reflect");
  const clampAversion=v=>round1(Math.max(0,Math.min(learning.aversionMax,v)));
  const clampTension=v=>round1(Math.max(0,Math.min(learning.tensionMax,v)));
  switch (action.type) {
    case "discover": {
      const d=view.discovery;
      if (!d || !valid(d.choices)) return reject("没有这个剧情选项。");
      const effect=d.effects[i];
      kind=effect.kind; subject=d.choices[i]; description=d.results[i]; s.memories.push(description);
      title=d.title.split(" · ").at(-1);
      if (kind==="play") s.play++;
      if (effect.skill!==undefined) learn(effect.skill,effect.gain);
      if (effect.hobby!==undefined) {
        s.hobbies[effect.hobby]=Math.min(balance.hobbyCap,s.hobbies[effect.hobby]+effect.gain);
        subject=interests[effect.hobby].name;
      }
      break;
    }
    case "study": {
      const error=studyActionError(save,view,action);
      if(error)return reject(error);
      studyMethod=action.id || "rote";
      const mObj=studyMethods.find(m=>m.id===studyMethod);
      const coverage=week?.coverage ?? 1;
      const isAhead=studyMethod==="ahead" && Boolean(stages[s.stage+1]);
      const targetStageIdx=isAhead?s.stage+1:s.stage;
      subject=WORLD.skills[i];
      title=(isAhead?"自学"+stages[targetStageIdx].name+"内容":mObj.name)+" · "+subject;
      if (coverage===0) {
        kind="studyInterrupted";
        description=studyWeek.text.none;
        break;
      }
      const gain=round1((week?.gain ?? view.lessonGain(i,studyMethod))*coverage);
      recall(i);
      if(save.mistake?.skill===i)review();
      next.stageSkills[targetStageIdx][i]=round2(next.stageSkills[targetStageIdx][i]+gain);
      next.skills[i]=weightedSkill(next,i);
      if(s.stage<2)next.skillStudied[i]=(next.skillStudied[i]||0)+1;
      if(studyMethod==="rote")next.roteCount=(next.roteCount||0)+1;
      if(studyMethod==="aiAssist")next.wheelchairUsed=true;
      next.playStreak=0;
      const avRate=view.stage.aversionRate ?? 1;
      if(view.finalSprint){
        next.aversion=clampAversion((next.aversion||0)-1.2);
        feedback.push("finalSprintPush");
      }else if(followsPlan(save,"study",i)){
        next.aversion=clampAversion((next.aversion||0)-1.5);
        if((save.aversion||0)>=2)feedback.push("aversionPlanDrive");
      }else{
        const avAdd=(studyMethod==="rote"?2.2:studyMethod==="aiAssist"?0.9:1.3)*avRate;
        next.aversion=clampAversion((next.aversion||0)+avAdd);
        if(next.aversion>=learning.aversionWarn)feedback.push("aversionHigh");
      }
      if((next.tension||0)>0){
        const overworked=!view.finalSprint && (save.fatigue>=learning.fatigueLimit || (save.aversion||0)>=learning.aversionWarn);
        if(overworked){
          next.tension=clampTension(next.tension+0.8);
          feedback.push("tensionGrind");
        }else{
          next.tension=clampTension(next.tension-1.4);
          feedback.push("tensionDown");
        }
      }
      description=mObj.desc.replace("{skill}",subject);
      const effective=inspectLife(next).level(i);
      const prevBand=save.practiceTiers?.[i] ?? 0;
      const band=learning.practiceBands.filter(t=>effective>=t).length;
      if(band>prevBand){
        next.practiceTiers[i]=band;
        brokeThrough=true;
        if(learningText.practice[i]?.[band-1])feedback.push({skill:i,tier:band-1});
      }
      next.awareness=round1(next.awareness+mObj.awareness*coverage);
      next.effectiveTurns=round1((next.effectiveTurns||0)+(mObj.effective ?? 0.25)*coverage);
      next.fatigue=Math.min(learning.fatigueLimit,round1(next.fatigue+mObj.fatigue*coverage));
      if(next.fatigue>=learning.fatigueLimit)feedback.push("fatigue");
      retrospect=highRetrospectLine(next,inspectLife(next),i);
      break;
    }
    case "copy": {
      if (!valid(WORLD.skills)) return reject("未知学科。");
      next.copied=(next.copied||0)+1;
      next.aversion=clampAversion((next.aversion||0)+1);
      if(view.inExamCrunch){
        next.tension=clampTension((next.tension||0)+2);
        feedback.push("tensionUp");
      }
      subject=WORLD.skills[i];
      title="抄"+subject+"答案";
      description=uiText.copyResult.replace("{skill}",subject);
      feedback.push("copied");
      break;
    }
    case "hobby": {
      if (!valid(interests) || !canHobby(save,i)) return reject("眼下还不能练习这项兴趣。");
      const h=interests[i];
      const factor=followsPlan(save,"hobby",i)?learning.planFactor:1;
      s.hobbies[i]=Math.min(balance.hobbyCap,s.hobbies[i]+balance.hobbyStep*factor);
      next.playStreak=0;
      const prevAv=next.aversion||0, prevTen=next.tension||0;
      next.aversion=clampAversion(prevAv-(h.aversionHeal||1.5));
      if(prevAv>=2 && (h.aversionHeal||0)>=3)feedback.push("aversionCalmed");
      if(prevTen>0 && h.tensionHeal){
        next.tension=clampTension(prevTen-h.tensionHeal);
        if(h.tensionHeal>=1.5)feedback.push("tensionArtCalm");
      }
      subject=h.name; title=subject; description=h.scene;
      break;
    }
    case "duty":
      next.credits+=balance.dutyCredits; next.playStreak=0; title=uiText.dutyTitle; description="帮忙清点完器材，老师给你留了一份社团补给。"; break;
    case "plan": {
      const type=action.id ?? "study", index=action.index ?? save.talent;
      const targets=type==="study"?WORLD.skills:type==="hobby"?interests:[];
      if(!Number.isInteger(index) || !targets[index] || (type==="hobby" && !canHobby(save,index)))
        return reject(learningText.planFocus);
      const redrewUnfinished=Boolean(save.focus);
      next.planCount=(next.planCount||0)+1;
      if(redrewUnfinished) next.emptyPlans=(next.emptyPlans||0)+1;
      next.playStreak=0;
      next.aversion=clampAversion((next.aversion||0)-(redrewUnfinished?0.3:1));
      next.focus={type,index,remaining:learning.planUses,hollow:redrewUnfinished && (next.emptyPlans||0)>=2};
      title=stageRooms[s.stage]?.plan.title ?? "桌角的便笺";
      description="你把想做的事写在便笺上，把最想先做的那件折在了外面。";break;
    }
    case "investigate":
      if(action.id!==save.origin)return reject("眼下没有这样的条件。");
      next.playStreak=0;
      next.effectiveTurns=round1((next.effectiveTurns||0)+1);
      learn(view.origin.skill,2);
      if(s.stage<2)next.skillStudied[view.origin.skill]=(next.skillStudied[view.origin.skill]||0)+1;
      description=view.origin.experience;subject=view.origin.activity;title=view.origin.activity;break;
    case "teach": {
      if(s.stage<1 || !valid(WORLD.skills))return reject("当前时段不能执行这个行动。");
      if(!view.finalSprint && (save.aversion||0)>=learning.aversionBlock)return reject(aversionLines.block);
      const tired=fatigueEfficiency(save.fatigue)*((save.sleepDebt||0)>0?learning.sleepDebtFactor:1);
      let primary=learning.teachPrimary*view.stage.pace*tired;
      const secondary=learning.teachSecondary*view.stage.pace*tired;
      recall(i);
      if(save.mistake?.skill===i){review();primary+=learning.reviewGain;}
      learn(i,primary);learn(1,secondary);next.awareness=round1(next.awareness+1.8);
      next.effectiveTurns=round1((next.effectiveTurns||0)+1);
      if(s.stage<2)next.skillStudied[i]=(next.skillStudied[i]||0)+1;
      next.playStreak=0;
      next.aversion=clampAversion((next.aversion||0)+1*(view.stage.aversionRate??1));
      if((next.tension||0)>0){next.tension=clampTension(next.tension-1.1);feedback.push("tensionDown");}
      next.fatigue=Math.min(learning.fatigueLimit,round1(next.fatigue+learning.teachFatigue));
      if(next.fatigue>=learning.fatigueLimit)feedback.push("fatigue");
      subject=WORLD.skills[i];title=uiText.teach+" · "+subject;
      description=uiText.teachResult.replace("{skill}",subject);
      retrospect=highRetrospectLine(next,inspectLife(next),i);
      break;
    }
    case "mock": {
      if(s.stage<2)return reject("当前时段不能执行这个行动。");
      const snap=buildEstimateSnapshot(save,view,random);
      const weak=WORLD.skills.reduce((a,_,j)=>snap.marks[j]<snap.marks[a] || (snap.marks[j]===snap.marks[a] && view.level(j)<view.level(a))?j:a,0);
      next.mockSnapshot=snap;
      next.mistake={skill:weak,eventIndex:null};next.planning=round1(next.planning+1.5);next.awareness=round1(next.awareness+1);
      next.effectiveTurns=round1((next.effectiveTurns||0)+1);
      next.playStreak=0;
      next.aversion=clampAversion((next.aversion||0)+1*(view.stage.aversionRate??1));
      if((next.tension||0)>0){next.tension=clampTension(next.tension-1.2);feedback.push("tensionDown");}
      next.fatigue=Math.min(learning.fatigueLimit,next.fatigue+1);
      if(next.fatigue>=learning.fatigueLimit)feedback.push("fatigue");
      subject=WORLD.skills[weak];title=uiText.mock;
      description=uiText.mockResult.replace("{skill}",subject);
      feedback.push("mock:"+examAssessment({score:snap.point,max:750}).grade);
      retrospect=highRetrospectLine(next,inspectLife(next),weak);
      break;
    }
    case "play": {
      if(view.playMode==="banned")return reject(uiText.noPlayHigh);
      playAct=action.id?playActivities.find(p=>p.id===action.id):null;
      if(action.id && !playAct)return reject("没有这个玩耍方式。");
      if(view.playMode==="sneak" && (!playAct || !playAct.highEarlyOnly))return reject("高一高二只能熬夜偷偷玩或在学校偷玩手机。");
      if(view.playMode==="full" && playAct?.highEarlyOnly)return reject("现在还不需要偷偷摸摸地玩。");
      const prevStreak=save.playStreak||0;
      if(playAct?.shortVideo){
        if(prevStreak===0)next.aversion=clampAversion((next.aversion||0)-1.5);
        else{next.aversion=clampAversion((next.aversion||0)+1.8);feedback.push("aversionPlayOver");}
      }else if(prevStreak===0){
        next.aversion=clampAversion((next.aversion||0)-(playAct?.highEarlyOnly?2.8:3.5));
        feedback.push("wantStudy");
      }else if(prevStreak===1){
        next.aversion=clampAversion((next.aversion||0)-1);
      }else{
        next.aversion=clampAversion((next.aversion||0)+2.2);
        feedback.push("aversionPlayOver");
      }
      next.playStreak=prevStreak+1;
      if(playAct?.stayUp){
        next.fatigue=Math.min(learning.fatigueLimit,round1(next.fatigue+1.2));
        next.sleepDebt=Math.min(4,(next.sleepDebt||0)+learning.sleepDebtWeeks);
        erodeSkills(learning.stayUpErode);
        feedback.push("stayUpTired");
      }
      if(playAct?.riskyPhone){
        next.tension=clampTension((next.tension||0)+0.8);
        feedback.push("phoneRisk");
      }
      if(view.inExamCrunch){
        next.tension=clampTension((next.tension||0)+2.5);
        feedback.push("tensionUp");
      }
      if(playAct){
        for(const [sk,amt] of Object.entries(playAct.gains || {})) learn(Number(sk),amt);
        subject=playAct.name; title=playAct.name;
        description=Array.isArray(playAct.desc)?playAct.desc[Math.min(s.stage,playAct.desc.length-1)]:playAct.desc;
      }else{
        const pool=stagePlay[s.stage]||playScenes;
        title=uiText.playTitle[s.stage] || uiText.playTitle[0];
        description=pool[s.play%pool.length];
      }
      s.play++;break;
    }
    case "challenge": {
      if (!view.event || !valid(WORLD.aids)) return reject("没有这个委托或协助方式。");
      const event=view.event, eventIdx=view.eventIndex, aid=WORLD.aids[i], {probability}=view.challengeOdds(aid);
      if (!view.aids.some(item=>item.index===i) || aid.cost>save.credits) return reject("眼下还借不到它。");
      const success=random()<probability;
      const commScale=0.4+0.6*view.stage.pace;
      let gain=aid.gain*commScale;
      const reviewing=save.mistake?.eventIndex===eventIdx && save.mistake.skill===event.skill;
      if(reviewing){
        review();gain+=learning.reviewGain;
      }
      if(aid.wheelchair)next.wheelchairUsed=true;
      if(aid.retrieval || reviewing)recall(event.skill);
      if(aid.retrieval)next.effectiveTurns=round1((next.effectiveTurns||0)+1);
      learn(event.skill,gain*(save.sleepDebt>0?learning.sleepDebtFactor:1));
      next.credits-=aid.cost;
      if (success) {
        if(!next.completedEvents.includes(eventIdx))next.completedEvents.push(eventIdx);
        next.index=next.completedEvents.length;
        next.trophies.push(event.reward);
      } else next.mistake={skill:event.skill,eventIndex:eventIdx};
      kind=success?"success":"failure";subject=event.title;title=event.title;
      description=subject+" · "+aid.name+"，"+(success?"成功，获得「"+event.reward+"」。":"没能完成。你记下了卡住的地方。");
      if(!aid.retrieval){next.awareness=round1(next.awareness+0.2);next.planning=round1(next.planning+0.2);}
      break;
    }
    default: return reject("未知行动。");
  }
  if(!hadMentor && hasMethod(next,"mentor"))feedback.push("unlockedMentor");
  if(!hadReflect && hasMethod(next,"reflect"))feedback.push("unlockedReflect");
  if(!playAct?.stayUp && (next.sleepDebt||0)>0) next.sleepDebt=Math.max(0,next.sleepDebt-1);
  if(kind==="play"){
    if(!playAct?.stayUp) next.fatigue=playAct?.riskyPhone?Math.max(0,round1(next.fatigue-0.5)):0;
  }
  else if(kind!=="study" && kind!=="studyInterrupted" && kind!=="teach" && kind!=="mock")next.fatigue=Math.max(0,next.fatigue-(kind==="hobby"?learning.hobbyRest:1));
  if(kind!=="studyInterrupted" && followsPlan(save,action.type,i)){
    next.planning=round1(next.planning+learning.planInsight);
    next.focus.remaining--;
    feedback.push("planApplied");
    if(!next.focus.remaining || (action.type==="hobby" && s.hobbies[i]>=balance.hobbyCap)){
      next.focus=null;
      next.planning=round1(next.planning+(learning.planDoneInsight||0));
      feedback.push("planDone");
    }
  }
  const [notice,plan]=insightRules.gain[kind] || [0,0];
  const emptyRedrawPlan=action.type==="plan" && Boolean(save.focus);
  const nonRetrievalChallenge=action.type==="challenge" && !WORLD.aids[i]?.retrieval;
  if(action.type!=="study" && !emptyRedrawPlan && !nonRetrievalChallenge){
    next.awareness=round1(next.awareness+notice);
    next.planning=round1(next.planning+plan);
  }
  // 进入考前三周窗口时，自动涌起较明显的考前紧张感（小学/初中/高中逐级加重）
  const nextWeeks=view.stage.slots-(s.used+1);
  if(nextWeeks<=learning.tensionWindow && nextWeeks>0 && !view.inExamCrunch){
    const baseTen=[1.5,5.0,6.5][s.stage] ?? 4;
    next.tension=clampTension(Math.max(next.tension||0,baseTen));
  }
  const revealedNow=s.stage===2 && !view.ledger.unlocked && s.used+1>=learning.highRevealWeek;
  if(revealedNow){
    const preview=structuredClone(next);preview.school.used++;
    const afterView=inspectLife(preview);
    if(afterView.ledger.unlocked){
      feedback.push(afterView.ledger.unrecoverable?"highRevealUnrecoverable":afterView.ledger.tight?"highRevealTight":"highRevealCatchable");
      if(afterView.ledger.unrecoverable)retrospect=highRetrospect.regretUnrecoverable;
    }
  }
  if (kind!=="studyInterrupted") recordStudyWeekContact(next,action);
  if (studyWeek.enabled || week?.videoGain) {
    const detox=kind==="hobby" || (kind==="play" && playAct?.group==="out") || kind==="success" || kind==="failure";
    updateStudyVideoHabit(next,playAct?.shortVideo?studyWeek.videoHabit.activityGain:(week?.videoGain ?? 0),detox);
  }
  if(week?.copied) {
    next.copied++;
    feedback.push("copied");
  }
  // 每次消耗一周的行动都发生在上课之外。课堂所得单独记账；熬夜和抄答案当周无法静心听讲，课堂收获为 0。
  const classroom=studyWeek.classroom;
  const skipClass=Boolean(playAct?.stayUp) || kind==="copy" || Boolean(week?.copied);
  const playFactor=kind==="play"?classroom.playFactor[s.stage]:1;
  const classroomHabit=Math.max(save.videoHabit,next.videoHabit);
  const screenFactor=1-classroom.videoPenalty*classroomHabit/studyWeek.videoHabit.cap;
  const sleepFactor=(save.sleepDebt>0 || playAct?.stayUp)?learning.sleepDebtFactor:1;
  const classroomGain=skipClass?0:round2(classroom.perSubject[s.stage]*playFactor*screenFactor*sleepFactor);
  if(classroomGain>0) WORLD.skills.forEach((_,skill)=>{
    next.stageSkills[s.stage][skill]=round2(next.stageSkills[s.stage][skill]+classroomGain);
    next.skills[skill]=weightedSkill(next,skill);
  });
  recordMemory(next,description,{kind,subject,feedback,retrospect});
  const entry=s.journal.at(-1);
  entry.classroomGain=classroomGain;
  if(playAct)entry.playId=playAct.id;
  if(week?.copied)entry.homeworkCopied=true;
  if(playAct?.shortVideo || week?.videoSessions)entry.videoSessions=week?.videoSessions ?? 1;
  if(kind==="study" && studyMethod==="ahead")entry.curriculumStage=s.stage+1;
  let feeling=action.type,sceneKey=action.type,art="";
  if(action.type==="study"){
    sceneKey=studyMethod==="aiAssist"?"code":"desk";
    const mObj=studyMethods.find(m=>m.id===studyMethod);
    feeling=kind==="studyInterrupted"?"":view.finalSprint?"finalSprint"
      :next.fatigue>=learning.fatigueLimit?"tired"
      :brokeThrough?"advanced"
      :(view.inExamCrunch && (save.tension||0)>=3)?"studyCalm"
      :(mObj?.feeling||"study");
  }
  if(action.type==="copy"){
    sceneKey="copy";
    feeling=(save.aversion||0)>=learning.aversionBlock?"copyBurnout":(s.stage===0 && save.awareness<4?"copyEasy":"copyGuilty");
  }
  if(action.type==="plan"){feeling=(save.focus || (next.emptyPlans||0)>=3)?"planAddict":"plan";}
  if(action.type==="teach" && next.fatigue>=learning.fatigueLimit)feeling="tired";
  if(action.type==="mock" && next.fatigue>=learning.fatigueLimit)feeling="tired";
  if(action.type==="investigate")art=view.origin.art;
  if(action.type==="play"){
    if(playAct?.sceneKey)sceneKey=playAct.sceneKey;
    feeling=view.inExamCrunch?"playNervous"
      :playAct?.stayUp?"sneakNight"
      :playAct?.riskyPhone?"schoolPhone"
      :playAct?.shortVideo?"playVideo"
      :(save.playStreak||0)>=2?"playOver"
      :save.fatigue>0?"rest":"play";
  }
  if(action.type==="hobby"){
    sceneKey=interests[i].sceneKey||"yard";art=interests[i].art;
    if((interests[i].aversionHeal||0)>=3 && ((save.aversion||0)>=3 || (save.tension||0)>=3))feeling="artHeal";
  }
  if(action.type==="challenge"){sceneKey="observatory";art=view.event.art;feeling=kind==="failure"?"failure":i===0?"solo":"help";}
  if(action.type==="discover"){sceneKey=["primary","middle","high"][s.stage];art=view.discovery.art;}
  entry.outcome={sceneKey,art:art||"",feeling,title:title||uiText.outcome};
  next.log.unshift(view.stamp+"　"+description);next.turn++;s.used++;
  return {ok:true,state:next,event:s.journal.at(-1)};
}
