import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import vm from "node:vm";

// 在没有浏览器的环境中运行网页实际使用的脚本。
const context=vm.createContext({structuredClone});
for (const file of ["world.js","memory-rules.js","memory.js","study-week.js","engine.js"]) {
  vm.runInContext(readFileSync(new URL("../"+file,import.meta.url),"utf8"),context,{filename:file});
}
const {content,newLife,applyAction,loadLife,inspectLife,graduationScore,buildGraduationReport,pickAdmission,evaluateLifestyle,buildExamPaper,optionWhisper,hasMethod,scoreBandFromPerf,rollBandScore,odds,examAssessment,stageReflection}=vm.runInContext(
  "({content:{...WORLD,stages,interests,discoveries,balance,playScenes,playCategories,playActivities,origins,sceneArt,stageRooms,outcomeFeelings,stagePlay,uiText,insightRules,learning,studyMethods,classRankTiers,scoreBands,learningText,reflectionText,highRetrospect,examQuestions,examStatusText,graduationReflections,studyWeek,universityTiers,lifestyleRules},newLife,applyAction,loadLife,inspectLife,graduationScore,buildGraduationReport,pickAdmission,evaluateLifestyle,buildExamPaper,optionWhisper,hasMethod,scoreBandFromPerf,rollBandScore,odds,examAssessment,stageReflection})",context);

const validSkill=i=>Number.isInteger(i) && i>=0 && i<content.skills.length;
assert.ok(!JSON.stringify(content).includes("[TODO"),"不应残留未填写的 [TODO] 占位符");
assert.equal(content.practice.length,content.skills.length);
for (const c of content.characters) assert.ok(validSkill(c.talent));
for (const e of content.events) assert.ok(validSkill(e.skill) && e.limit>0);
for (const s of content.stages) assert.ok(Number.isInteger(s.slots) && s.slots>0 && s.pace>0 && s.difficulty>0 && s.weight>0 && s.legacyCap>0);
assert.equal(JSON.stringify(content.stages.map(s=>s.weight)),JSON.stringify([0.3,0.8,1]));
assert.equal(content.stages[1].slots,16);
assert.equal(content.stages[2].slots,18);
assert.ok(content.stages[2].pace < content.stages[1].pace && content.stages[1].pace < content.stages[0].pace);
assert.ok(content.stages[2].aversionRate > content.stages[0].aversionRate);
assert.ok(content.stagePlay[1].length>=3);
assert.equal(content.stages[2].allowPlay,false);
assert.equal(content.examQuestions.length,content.skills.length);
for (const bank of content.examQuestions) {
  for (const tier of ["easy","medium","hard"]) {
    assert.ok(bank[tier].length>=6);
    for (const q of bank[tier]) assert.ok(q.q && q.options.length===4 && Number.isInteger(q.answer) && q.answer>=0 && q.answer<4);
  }
}
// P2-3 回归校验：定积分 ∫₋₁³ (x³ - 3x² + 2) dx 答案必须为 "0"
const integralQ=content.examQuestions[0].hard.find(q=>q.q.includes("x³ - 3x² + 2"));
assert.ok(integralQ && integralQ.options[integralQ.answer]==="0");
for (const h of content.interests) {
  if(h.unlock!==undefined || h.skill!==undefined) assert.ok(content.stages[h.unlock] && validSkill(h.skill));
}
for (const d of content.discoveries) {
  assert.ok(content.stages[d.stage] && d.at>=0 && d.at<content.stages[d.stage].slots);
  assert.equal(d.choices.length,d.effects.length);
  assert.equal(d.choices.length,d.results.length);
  for (const effect of d.effects) {
    if(effect.hobby!==undefined) assert.ok(content.interests[effect.hobby]);
    if(effect.skill!==undefined) assert.ok(validSkill(effect.skill));
  }
}
assert.deepEqual([odds(10,10),odds(15,10),odds(20,10)],[0,.5,1]);

function step(s,type,index,id,draw=0.5) {
  const r=applyAction(s,{type,index,id},()=>draw);
  assert.ok(r.ok,JSON.stringify({type,index,id,reason:r.reason}));
  return r.state;
}
const last=s=>s.school.journal.at(-1);

// 1. 公共版开局校验：无哥哥外挂、正常渐进解锁学习方法，且旧档 origin="brother" 应无损迁移为普通开局
assert.equal(content.origins.length,1,"公共版应仅保留单一正常开局");
assert.equal(applyAction(newLife(),{type:"origin",id:"brother"},()=>0.5).ok,false,"公共版不应允许选择哥哥外挂开局");
const openResult=applyAction(newLife(),{type:"origin",id:"alone"},()=>0.5);
assert.ok(openResult.ok && openResult.event.outcome);
const opened=openResult.state;
const start=step(opened,"discover",0);
assert.equal(hasMethod(start,"rote"),true);
assert.equal(hasMethod(start,"mentor"),false);
assert.equal(hasMethod(start,"reflect"),false);
assert.equal(hasMethod(start,"aiAssist"),false);
assert.equal(applyAction(start,{type:"study",index:0,id:"mentor"}).ok,false);
assert.equal(applyAction(start,{type:"hobby",index:1}).ok,false);
// 初中阶段解锁编程，编程对数学加成显著高于绘画对科学
const midCompare=structuredClone(start);midCompare.school.stage=1;midCompare.school.hobbies=[20,20,0];
assert.ok(inspectLife(midCompare).hobbyBoost(1) > inspectLife(midCompare).hobbyBoost(0));
// 兼容迁移：旧存档如果带有 origin="brother"，加载后应平滑迁移为 "alone" 不报错
const oldBroSave=structuredClone(start);oldBroSave.origin="brother";
assert.equal(loadLife(oldBroSave).origin,"alone");
// 神秘轮椅开关校验：默认关闭不影响公共版；打开后秒解全学法 + 小学编程 + AI 拆题 + AI 协助 + 毕业彩蛋抓包
assert.equal(start.wheelchair,false);
assert.equal(inspectLife(start).aids.some(a=>a.aid.wheelchair),false,"默认关闭轮椅时不得出现 AI 轮椅协助");
const chairState=structuredClone(start);chairState.wheelchair=true;chairState.wheelchairUsed=true;
assert.equal(hasMethod(chairState,"mentor"),true);
assert.equal(hasMethod(chairState,"reflect"),true);
assert.equal(hasMethod(chairState,"aiAssist"),true);
assert.equal(inspectLife(chairState).aids.some(a=>a.aid.wheelchair),true,"打开轮椅后应出现 AI 轮椅协助");
const chairCoded=step(chairState,"hobby",1);
assert.ok(chairCoded.school.hobbies[1]>0 && inspectLife(chairCoded).hobbyBoost(1)>0,"打开轮椅后小学即可练编程并获数学加成");
const chairStudied=step(chairCoded,"study",0,"aiAssist");
assert.equal(last(chairStudied).outcome.feeling,"aiAssist");
assert.equal(last(chairStudied).outcome.sceneKey,"code");
assert.ok(chairStudied.skills[0]>chairCoded.skills[0]);
const chairGrad=structuredClone(chairStudied);
chairGrad.school.stage=3;chairGrad.school.exams=[{name:"高考",score:660,marks:[220,220,220],status:"normal"}];
assert.ok(buildGraduationReport(chairGrad).roasts.some(r=>r.key==="wheelchairCheat"),"开过轮椅应在毕业时触发赛博轮椅战神彩蛋诊断");
// 死学习多次可自行悟出问学长
let roteOnly=start;
for(let k=0;k<content.learning.roteUnlockMentor;k++) roteOnly=step(roteOnly,"study",0,"rote");
assert.equal(hasMethod(roteOnly,"mentor"),true);
assert.ok(last(roteOnly).feedback.includes("unlockedMentor"));
// 写计划数值 +0，但第1次解锁问学长、第2次解锁总结经验，并触发计划快感诱惑
const p1=step(start,"plan",0,"study");
assert.ok(p1.stageSkills[0].every((n,i)=>n>start.stageSkills[0][i]));
assert.equal(hasMethod(p1,"mentor"),true);
assert.ok(optionWhisper(p1,inspectLife(p1),"planEntry").includes("计划"));
const p2=step(p1,"plan",0,"study");
assert.ok(p2.stageSkills[0].every((n,i)=>n>p1.stageSkills[0][i]));
assert.equal(hasMethod(p2,"reflect"),true);
assert.equal(last(p2).outcome.feeling,"planAddict");
// 对比死学 vs 请教学长 vs 总结经验的效率差异（初中知识量充足，方法差距显著拉大）
assert.ok(inspectLife(p2).lessonGain(0,"reflect") > inspectLife(p2).lessonGain(0,"mentor"));
const p2Mid=structuredClone(p2);p2Mid.school.stage=1;p2Mid.school.used=0;
assert.ok(inspectLife(p2Mid).lessonGain(0,"mentor") > inspectLife(p2Mid).lessonGain(0,"rote") * 2);

// 2. 疲劳、厌学系统（学多拒学、计划驱动降厌学、玩一次降厌学/玩多增厌学、绘画音乐强疗愈）、考前三周紧张系统
assert.equal(optionWhisper(start,inspectLife(start),"play"),"");
// 玩游戏微弱加数学(0.2)、出门探险微弱加语文(0.1)+科学(0.2)，但远低于正经学习；刷短视频0加成
assert.equal(content.playCategories.length,2);
assert.equal(content.playActivities.length,10);
const playedGame=step(start,"play",undefined,"game");
assert.ok(Math.abs(playedGame.stageSkills[0][0]-start.stageSkills[0][0]-last(playedGame).classroomGain-0.2)<1e-8);
assert.ok(playedGame.stageSkills[0][0] < inspectLife(start).lessonGain(0,"rote"));
const playedExplore=step(start,"play",undefined,"explore");
assert.ok(Math.abs(playedExplore.stageSkills[0][1]-start.stageSkills[0][1]-last(playedExplore).classroomGain-0.1)<1e-8);
assert.ok(Math.abs(playedExplore.stageSkills[0][2]-start.stageSkills[0][2]-last(playedExplore).classroomGain-0.2)<1e-8);
const playedVideo=step(start,"play",undefined,"video");
assert.ok(Math.abs(playedVideo.stageSkills[0][0]-start.stageSkills[0][0]-last(playedVideo).classroomGain)<1e-8);
assert.equal(last(playedVideo).outcome.feeling,"playVideo");
// 玩一次降厌学并生出想学念头；连续玩多了反增厌学
let avState=structuredClone(start);avState.aversion=6;
const play1=step(avState,"play");
assert.ok(play1.aversion < avState.aversion && last(play1).feedback.includes("wantStudy"));
const play2=step(play1,"play");
const play3=step(play2,"play");
assert.ok(play3.aversion > play2.aversion && last(play3).feedback.includes("aversionPlayOver"));
// 绘画与音乐强力治愈厌学（哪怕已满级依然可用来静心）
const heavyAv=structuredClone(play3);heavyAv.aversion=9;heavyAv.school.hobbies=[100,0,100];
assert.equal(applyAction(heavyAv,{type:"study",index:0,id:"rote"}).ok,false);
// 厌学度拉满时满脑子只想抄答案，抄答案触发 copyBurnout 且不治愈厌学
const maxAv=structuredClone(heavyAv);maxAv.aversion=content.learning.aversionMax;
assert.equal(inspectLife(maxAv).aversionMaxed,true);
assert.ok(inspectLife(maxAv).aversionVoice.includes("抄完"));
assert.ok(optionWhisper(maxAv,inspectLife(maxAv),"copy",0).includes("抄完"));
const burnoutCopy=step(maxAv,"copy",0);
assert.equal(last(burnoutCopy).outcome.feeling,"copyBurnout");
assert.equal(burnoutCopy.aversion,content.learning.aversionMax);
const healedMusic=step(heavyAv,"hobby",2);
assert.ok(healedMusic.aversion < heavyAv.aversion - 3 && last(healedMusic).outcome.feeling==="artHeal");
const healedPaint=step(heavyAv,"hobby",0);
assert.ok(healedPaint.aversion < heavyAv.aversion - 2.5);
// 顶着计划驱动可以突破严重厌学并降低厌学度
const planBreak=step(heavyAv,"plan",0,"study");
const drivenStudy=step(planBreak,"study",0,"mentor");
assert.ok(drivenStudy.aversion < planBreak.aversion && last(drivenStudy).feedback.includes("aversionPlanDrive"));
// 考前三周紧张系统：游玩增紧张、学习降紧张、绘画音乐安抚紧张、高紧张明显拉低考场发挥并体现在话里
const crunch=structuredClone(p2);
crunch.school.stage=1;crunch.school.used=content.stages[1].slots-3;crunch.tension=4;crunch.aversion=0;
assert.ok(inspectLife(crunch).inExamCrunch && inspectLife(crunch).tensionVoice.includes("中考"));
const crunchPlay=step(crunch,"play");
assert.ok(crunchPlay.tension > crunch.tension && last(crunchPlay).outcome.feeling==="playNervous");
const crunchStudy=step(crunchPlay,"study",0,"reflect");
assert.ok(crunchStudy.tension < crunchPlay.tension && last(crunchStudy).outcome.feeling==="studyCalm");
// 疲惫/厌学状态下考前强刷反而越刷越心慌
const overworkedCrunch=structuredClone(crunchPlay);overworkedCrunch.fatigue=content.learning.fatigueLimit;
const anxiousGrind=step(overworkedCrunch,"study",0,"reflect");
assert.ok(anxiousGrind.tension > overworkedCrunch.tension && last(anxiousGrind).feedback.includes("tensionGrind"));
// 高中学习比小学更快累积厌学，且每周增幅更慢
const elemA=structuredClone(p2);elemA.aversion=0;elemA.focus=null;
const highA=structuredClone(elemA);highA.school.stage=2;highA.school.used=2;
const elemAfter=step(elemA,"study",0,"reflect"), highAfter=step(highA,"study",0,"reflect");
assert.ok(highAfter.aversion > elemAfter.aversion,"高中学习应比小学更快涨厌学");
assert.ok(highAfter.stageSkills[2][0] < elemAfter.stageSkills[0][0],"高中每周增幅应明显慢于小学");
const crunchMusic=step(crunchPlay,"hobby",2);
assert.ok(crunchMusic.tension < crunchPlay.tension && last(crunchMusic).feedback.includes("tensionArtCalm"));
// 高紧张拉低考试发挥
const calmExamState=structuredClone(crunch);
calmExamState.school.used=content.stages[1].slots;
calmExamState.stageSkills=[[10,10,10],[22,22,22],[0,0,0]];
calmExamState.tension=0;
const tenseExamState=structuredClone(calmExamState);tenseExamState.tension=9;
const calmRes=applyAction(calmExamState,{type:"exam"},()=>0.5);
const tenseRes=applyAction(tenseExamState,{type:"exam"},()=>0.5);
assert.ok(tenseRes.event.exam.score < calmRes.event.exam.score,"高紧张度应明显拉低考试发挥");
assert.equal(tenseRes.event.exam.status,"nervous");
let playful=step(step(start,"play"),"play");
assert.ok(optionWhisper(playful,inspectLife(playful),"copy",0).includes("玩"));
const copied=step(playful,"copy",0);
assert.ok(copied.stageSkills[0].every((n,i)=>Math.abs(n-playful.stageSkills[0][i]-last(copied).classroomGain)<1e-8));
assert.equal(copied.copied,1);
assert.equal(last(copied).outcome.feeling,"copyEasy");

// 3. 初中班级排名（50人班，4梯队校验 + 小学高分进初中断崖心理反差）
const midBase=structuredClone(p2);
midBase.school.stage=1;midBase.school.used=2;
midBase.stageSkills=[[10,10,10],[22,22,22],[0,0,0]];
assert.ok(inspectLife(midBase).rank.rank<=5);
midBase.stageSkills=[[8,8,8],[14,14,14],[0,0,0]];
const r2=inspectLife(midBase).rank.rank;
assert.ok(r2>=6 && r2<=16,"expected 6-16 got "+r2);
midBase.stageSkills=[[6,6,6],[7,7,7],[0,0,0]];
const r3=inspectLife(midBase).rank.rank;
assert.ok(r3>=17 && r3<=30,"expected 17-30 got "+r3);
midBase.stageSkills=[[4,4,4],[0,0,0],[0,0,0]];
midBase.school.exams=[{name:"小学毕业考",score:620,marks:[206,206,208]}];
const r4Rank=inspectLife(midBase).rank;
assert.ok(r4Rank.rank>=31 && r4Rank.rank<=50,"expected 31-50 got "+r4Rank.rank);
assert.ok(r4Rank.note.includes("620") && r4Rank.note.includes("追不上"),"小学考高分却在初中垫底应触发黑色幽默反差吐槽");

// 4. 高一/高二偷玩、高三完全禁娱、高考最后四周背水一战、高认知才解锁能力底账、P1-2 不误报“追不上”
const seniorPoor=structuredClone(p2);
seniorPoor.school.stage=2;seniorPoor.school.used=2;
seniorPoor.stageSkills=[[0,0,0],[4,4,4],[2,2,2]];
seniorPoor.awareness=20;seniorPoor.planning=16;seniorPoor.effectiveTurns=22;
// 低认知角色即使进入高中满3周，也看不到能力底账
const lowCogSenior=structuredClone(seniorPoor);lowCogSenior.school.used=4;lowCogSenior.awareness=2;lowCogSenior.planning=2;lowCogSenior.effectiveTurns=0;
assert.equal(inspectLife(lowCogSenior).insight,0);
assert.equal(inspectLife(lowCogSenior).ledger.unlocked,false,"低认知角色不应看到高中能力底账");
const lowCogAfter=step(lowCogSenior,"study",0,"reflect");
assert.ok(!last(lowCogAfter).feedback.includes("highRevealUnrecoverable"),"低认知角色不应触发精确底账揭晓");
// 高一（used=2）可熬夜偷偷玩/在学校偷玩手机，不能光明正大打游戏
assert.equal(inspectLife(seniorPoor).gradeLabel,"高一");
assert.equal(inspectLife(seniorPoor).playMode,"sneak");
assert.equal(applyAction(seniorPoor,{type:"play",id:"game"}).ok,false);
const snuckNight=step(seniorPoor,"play",undefined,"sneakNight");
assert.ok(snuckNight.fatigue > seniorPoor.fatigue && snuckNight.sleepDebt > 0 && last(snuckNight).outcome.feeling==="sneakNight");
// 熬夜降低后续学习效率，且轻微降低学科积分、当周课堂收益为 0
assert.ok(inspectLife(snuckNight).lessonGain(0,"reflect") < inspectLife(seniorPoor).lessonGain(0,"reflect"),"熬夜后学习能力应明显下降");
assert.ok([0,1,2].every(k=>inspectLife(snuckNight).level(k) < inspectLife(seniorPoor).level(k)),"熬夜应轻微降低学科积分");
assert.equal(last(snuckNight).classroomGain,0,"熬夜当周不应获得课堂加分");
const snuckPhone=step(seniorPoor,"play",undefined,"schoolPhone");
assert.ok(snuckPhone.tension > seniorPoor.tension && last(snuckPhone).outcome.feeling==="schoolPhone");
// 高三（used>=12）彻底禁止一切娱乐
const realSenior=structuredClone(seniorPoor);realSenior.school.used=12;
assert.equal(inspectLife(realSenior).gradeLabel,"高三");
assert.equal(inspectLife(realSenior).playMode,"banned");
assert.equal(applyAction(realSenior,{type:"play",id:"sneakNight"}).ok,false);
assert.equal(applyAction(realSenior,{type:"play",id:"schoolPhone"}).ok,false);
assert.equal(applyAction(realSenior,{type:"play"}).ok,false);
// 高考最后4周（used=14, weeks=4）：觉得自己快要死了也要拼，打破满厌学拒学 + 1.25 冲刺
const finalFour=structuredClone(realSenior);finalFour.school.used=14;finalFour.aversion=10;finalFour.focus=null;
assert.equal(inspectLife(finalFour).finalSprint,true);
assert.ok(inspectLife(finalFour).tensionVoice.includes("快要死了") && inspectLife(finalFour).tensionVoice.includes("对得起自己"));
const sprinted=step(finalFour,"study",0,"reflect");
assert.equal(last(sprinted).outcome.feeling,"finalSprint");
assert.ok(last(sprinted).feedback.includes("finalSprintPush"));
assert.equal(inspectLife(seniorPoor).ledger.unlocked,false);
const seniorWeek3=step(seniorPoor,"study",0,"reflect");
assert.equal(inspectLife(seniorWeek3).ledger.unlocked,true);
assert.equal(inspectLife(seniorWeek3).ledger.unrecoverable,true,"早年严重空白时即便无硬封顶也应数学证明追不上");
assert.ok(last(seniorWeek3).feedback.includes("highRevealUnrecoverable"));
assert.ok(last(seniorWeek3).retrospect.includes("第一梯队"));
// P2-2 回归：低认知角色不解锁底账也不显示精确数值，高认知角色才解锁精确底账
const lowInsightHigh=structuredClone(seniorWeek3);lowInsightHigh.awareness=0;lowInsightHigh.planning=0;lowInsightHigh.effectiveTurns=0;
assert.equal(inspectLife(lowInsightHigh).ledger.unlocked,false);
assert.equal(inspectLife(lowInsightHigh).ledger.numeric,false);
const highInsightHigh=structuredClone(seniorWeek3);highInsightHigh.awareness=20;highInsightHigh.planning=16;highInsightHigh.effectiveTurns=22;
assert.equal(inspectLife(highInsightHigh).ledger.unlocked,true);
assert.equal(inspectLife(highInsightHigh).ledger.numeric,true);
// 严控认知门槛校验：高认知至少要投入 20 次有效学习（约 40 次学习机会的一半），抄答案与反复空画计划不给认知
const halfGate=structuredClone(seniorWeek3);
halfGate.awareness=25;halfGate.planning=20;halfGate.effectiveTurns=19;
assert.ok(inspectLife(halfGate).insight < 3,"有效学习投入不足 20 次不得进入高认知");
assert.equal(inspectLife(halfGate).ledger.unlocked,false,"有效学习不足 20 次不得解锁能力底账");
halfGate.effectiveTurns=20;
assert.equal(inspectLife(halfGate).insight,3,"三项门槛均达标后应进入高认知");
assert.equal(inspectLife(halfGate).ledger.unlocked,true);
// 抄答案与反复空画计划均不加认知、不计有效学习
const copyCheck=step(start,"copy",0);
assert.equal(copyCheck.awareness,start.awareness,"抄答案不得加觉察");
assert.equal(copyCheck.planning,start.planning,"抄答案不得加规划");
assert.equal(copyCheck.effectiveTurns,start.effectiveTurns,"抄答案不得计入有效学习");
const planOnce=step(start,"plan",0,"study");
const planRedraw=step(planOnce,"plan",0,"study");
assert.equal(planRedraw.awareness,planOnce.awareness,"已有计划时反复空画新计划不得加觉察");
assert.equal(planRedraw.planning,planOnce.planning,"已有计划时反复空画新计划不得加规划");
assert.equal(planRedraw.effectiveTurns,planOnce.effectiveTurns,"写计划本身不得计入有效学习");
// 连续空画 12 份计划不执行，认知仍必须停在 0 级
let fakeBusy=planOnce;
for(let k=0;k<12;k++){
  if(inspectLife(fakeBusy).discovery) fakeBusy=step(fakeBusy,"discover",0);
  fakeBusy=step(fakeBusy,"plan",k%3,"study");
}
assert.equal(inspectLife(fakeBusy).insight,0,"只画计划不执行不得提升认知层级");
// P1-2 回归：高中剩1周、均分32、存在独立委托可升至>=33时，绝不能判定为 unrecoverable
const borderline=structuredClone(seniorWeek3);
borderline.school.used=content.stages[2].slots-1;
borderline.stageSkills=[[10,10,10],[20,20,20],[13,13,10]];
borderline.rusty=[false,false,false];
borderline.completedEvents=[];borderline.index=0;
assert.equal(inspectLife(borderline).ledger.currentAvg,32);
assert.equal(inspectLife(borderline).ledger.unrecoverable,false,"存在合法独立委托达标路线时不得断言追不上");
const afterComm=step(borderline,"challenge",0);
assert.ok(inspectLife(afterComm).ledger.currentAvg>=33);
// 中途退出游戏
const midQuit=applyAction(seniorWeek3,{type:"quit"});
assert.equal(midQuit.ok,true);assert.equal(midQuit.state.origin,null);assert.equal(midQuit.state.turn,0);

// 5. 互动考卷、P1-1 单调性校验（提高能力全对不得降分）、模考正文不泄数、编程直接抬高模考数学分
assert.equal(inspectLife(start).estimate,null);
assert.equal(inspectLife(seniorPoor).estimate,null);
assert.equal(inspectLife(seniorWeek3).estimate,null);
const mocked=step(seniorWeek3,"mock");
assert.ok(!/\d+\s*分/.test(last(mocked).description),"模考正文不应直接泄露原始数字分数");
const snap=inspectLife(mocked).estimate;
assert.ok(snap && snap.source==="mock" && snap.marks.length===3 && snap.marks.reduce((a,b)=>a+b,0)===snap.point);
const afterStudy=step(mocked,"study",0,"reflect");
assert.equal(inspectLife(afterStudy).estimate.point,snap.point);
const expired=structuredClone(afterStudy);
expired.school.used=snap.atUsed+content.learning.mockFreshWeeks+1;
assert.equal(inspectLife(expired).estimate,null);
// 编程直接显著提升数学实力与模考数学分值
const noCode=structuredClone(seniorWeek3);noCode.school.hobbies=[0,0,0];noCode.stageSkills=[[6,10,10],[6,10,10],[4,6,6]];
const fullCode=structuredClone(noCode);fullCode.school.hobbies=[0,100,0];
assert.equal(Math.round((inspectLife(fullCode).level(0)-inspectLife(noCode).level(0))*10)/10,
  Math.round(content.balance.hobbyCap/content.interests[1].directDivisor*10)/10);
const mockNoCode=step(noCode,"mock"), mockFullCode=step(fullCode,"mock");
assert.ok(mockFullCode.mockSnapshot.marks[0] > mockNoCode.mockSnapshot.marks[0],"满级编程应明显抬高模考数学分");
assert.ok(mockFullCode.mockSnapshot.point >= mockNoCode.mockSnapshot.point);
// P1-1 回归：同样零紧张、六题全对、固定随机值 0.5，提高基础能力绝不能导致分数倒挂
let prevMonoScore=0;
for(const base of [0,8,16,24,32,38]){
  const probe=structuredClone(seniorWeek3);
  probe.school.used=content.stages[2].slots;
  probe.tension=0;probe.rusty=[false,false,false];probe.school.hobbies=[0,0,0];
  probe.stageSkills=[[0,0,0],[0,0,0],[0,0,0]];
  probe.legacyBonus=[base,base,base];
  probe.skills=[base,base,base];
  const paper=buildExamPaper(probe);
  const res=applyAction(probe,{type:"exam",answers:paper.items.map(x=>x.answer)},()=>0.5);
  assert.ok(res.event.exam.score>=prevMonoScore,`能力 ${base} 分数 ${res.event.exam.score} 不得低于更低能力分数 ${prevMonoScore}`);
  prevMonoScore=res.event.exam.score;
}
// 考前那一刻仍给出一次考前主观预估
const examHigh=structuredClone(seniorWeek3);
examHigh.school.used=content.stages[2].slots;
examHigh.stageSkills=[[10,10,10],[22,22,22],[18,18,18]];
assert.equal(inspectLife(examHigh).estimate.source,"preExam");
// 六档范围边界校验
const expectedRanges=[[0.95,640,680],[0.8,600,639],[0.65,550,600],[0.5,490,550],[0.35,420,490],[0.1,300,420]];
for(const [p,lo,hi] of expectedRanges){
  const b=scoreBandFromPerf(p);
  assert.equal(b.min,lo);assert.equal(b.max,hi);
  assert.equal(rollBandScore(b,()=>0),lo);
  assert.equal(rollBandScore(b,()=>0.9999),hi);
}
const easyPaper=buildExamPaper(examHigh);
assert.ok(easyPaper.items.every(item=>item.tier==="easy"));
const topExam=applyAction(examHigh,{type:"exam",answers:easyPaper.items.map(x=>x.answer)},()=>0.5);
assert.ok(topExam.event.exam.score>=640 && topExam.event.exam.score<=680);
assert.equal(topExam.event.exam.marks.reduce((a,b)=>a+b,0),topExam.event.exam.score);
const offDay=applyAction(examHigh,{type:"exam",answers:easyPaper.items.map(x=>(x.answer+1)%4)},()=>0.5);
assert.ok(offDay.event.exam.score>=300 && offDay.event.exam.score<=420);
assert.equal(offDay.event.exam.status,"offDay");
const examLow=structuredClone(seniorPoor);
examLow.school.used=content.stages[2].slots;
examLow.stageSkills=[[0,0,0],[0,0,0],[0,0,0]];
const hardPaper=buildExamPaper(examLow);
assert.ok(hardPaper.items.every(item=>item.tier==="hard"));
const miracle=applyAction(examLow,{type:"exam",answers:hardPaper.items.map(x=>x.answer)},()=>0.5);
assert.ok(miracle.event.exam.score>=550 && miracle.event.exam.score<=600);
assert.equal(miracle.event.exam.status,"miracle");
const report=buildGraduationReport(miracle.state);
assert.equal(report.items.length,8);
assert.ok(report.archetype && report.archetype.title && report.archetype.summary);
assert.ok(Array.isArray(report.roasts) && report.roasts.length>=1);
assert.ok(report.examTrail.length>=1);
for(const item of report.items){
  assert.ok(item.behavior && item.mindset && item.consequence);
}
assert.ok(report.thesis.includes("并不重要"));
// 讽刺结局精准触发校验：纯做题家、熬夜战神
const pureTestState=structuredClone(topExam.state);
pureTestState.school.hobbies=[0,0,0];pureTestState.school.play=1;pureTestState.completedEvents=[];pureTestState.index=0;
pureTestState.school.journal=Array.from({length:20},()=>({stage:2,kind:"study",subject:"数学",outcome:{feeling:"reflect"}}));
const pureTestReport=buildGraduationReport(pureTestState);
assert.equal(pureTestReport.archKey,"pureTestMachine","高分零兴趣零委托零玩耍应判定为纯种做题家");
assert.ok(pureTestReport.roasts.some(r=>r.key==="pureTestMachine"));
const nightOwlState=structuredClone(topExam.state);
nightOwlState.school.hobbies=[40,0,0];
nightOwlState.school.journal=[
  {stage:2,kind:"play",outcome:{feeling:"sneakNight"}},
  {stage:2,kind:"play",outcome:{feeling:"sneakNight"}},
  {stage:2,kind:"play",outcome:{feeling:"schoolPhone"}}
];
const nightOwlReport=buildGraduationReport(nightOwlState);
assert.equal(nightOwlReport.archKey,"nightOwl","多次熬夜偷玩应触发熬夜战神结局");
assert.ok(nightOwlReport.roasts.some(r=>r.key==="nightOwl") && nightOwlReport.roasts.some(r=>r.key==="schoolPhone"));
// 高考随机大学录取与 985/211/双一流/大专标签校验
const topAdm=pickAdmission({...topExam.state,feelingSeed:101},665);
assert.ok(topAdm.tags.includes("985") && topAdm.tags.includes("211") && topAdm.tags.includes("双一流"));
const topAdm2=pickAdmission({...topExam.state,feelingSeed:101},665);
assert.equal(topAdm.name,topAdm2.name,"同一存档刷新不应重掷录取大学");
const seenTopSchools=new Set([1,2,3,4,5,6,7,8,9,10].map(seed=>pickAdmission({...topExam.state,feelingSeed:seed},665).name));
assert.ok(seenTopSchools.size>=3,"不同存档应能随机分配多所同档大学");
assert.ok(pickAdmission(topExam.state,510).tags.includes("公办本科"));
assert.ok(pickAdmission(topExam.state,440).tags.includes("民办本科"));
assert.ok(pickAdmission(topExam.state,360).tags.includes("大专"));
// 阿宅 / 现充判定与刷视频、电竞、现充社交三科满分 150 校验
const otakuSave=structuredClone(topExam.state);
otakuSave.circles={study:0,play:0};otakuSave.videoHabit=3;
otakuSave.school.journal=[
  {kind:"play",playId:"game"},{kind:"play",playId:"game"},{kind:"play",playId:"pc"},
  {kind:"play",playId:"video",videoSessions:1,outcome:{feeling:"playVideo"}},
  {kind:"play",playId:"video",videoSessions:1,outcome:{feeling:"playVideo"}},
  {kind:"play",playId:"sneakNight",outcome:{feeling:"sneakNight"}}
];
const otakuRes=evaluateLifestyle(otakuSave);
assert.equal(otakuRes.persona.key,"otaku","高频宅家打游戏刷视频应判定为阿宅认证");
assert.ok(otakuRes.scores.every(s=>s.max===150 && s.score>=0 && s.score<=150));
assert.ok(otakuRes.scores[0].score>0 && otakuRes.scores[1].score>0 && otakuRes.scores[2].score===0);
const outgoingSave=structuredClone(topExam.state);
outgoingSave.circles={study:0,play:4};outgoingSave.videoHabit=0;
outgoingSave.school.journal=[
  {kind:"play",playId:"ball"},{kind:"play",playId:"explore"},{kind:"play",playId:"hangout"},{kind:"play",playId:"ball"}
];
const outgoingRes=evaluateLifestyle(outgoingSave);
assert.equal(outgoingRes.persona.key,"outgoing","高频出门社交玩耍应判定为现充认证");
assert.ok(outgoingRes.scores[2].score>=100 && outgoingRes.scores[2].score<=150);
const asceticSave=structuredClone(topExam.state);
asceticSave.circles={study:2,play:0};asceticSave.videoHabit=0;asceticSave.school.journal=[];
assert.equal(evaluateLifestyle(asceticSave).persona.key,"ascetic","几乎不娱乐应判定为娱乐绝缘体");
// 综合总分构成恒等式校验：综合总分 = 高考分 + 艺术编程拓展分 + 娱乐三科分
const compCheck=buildGraduationReport(otakuSave);
assert.equal(compCheck.score.hobbyTotal,Math.round(compCheck.score.parts.reduce((a,b)=>a+b,0)*10)/10);
assert.equal(compCheck.score.lifestyleTotal,compCheck.lifestyle.total);
assert.equal(compCheck.score.total,Math.round((compCheck.score.exam+compCheck.score.hobbyTotal+compCheck.score.lifestyleTotal)*10)/10,"综合总分应精确等于高考 + 艺术编程 + 娱乐三科之和");

// 6. P1-3 回归：旧档无损迁移（[38,30,24] 与超上限旧档均不得吞掉积累）
const legacy=structuredClone(seniorWeek3);
delete legacy.stageSkills;delete legacy.legacyBonus;delete legacy.roteCount;delete legacy.planCount;delete legacy.completedEvents;
legacy.skills=[38,30,24];legacy.index=2;legacy.rusty=[false,false,false];legacy.school.hobbies=[0,0,0];
const migrated=loadLife(legacy);
assert.equal(JSON.stringify(migrated.skills),JSON.stringify([38,30,24]));
assert.equal(JSON.stringify(migrated.completedEvents),JSON.stringify([0,1]));
assert.equal(JSON.stringify(migrated),JSON.stringify(loadLife(migrated)));
const hugeLegacy=structuredClone(legacy);hugeLegacy.skills=[60,45,30];
assert.equal(JSON.stringify(loadLife(hugeLegacy).skills),JSON.stringify([60,45,30]));

// 7. P2-1 修复：四条典型成长路线走真实互动做题流程（传 answers）
function simulateExamAnswers(s) {
  const paper=buildExamPaper(s);
  return paper.items.map((item,idx)=>{
    if(item.tier==="easy") return item.answer;
    if(item.tier==="medium") return idx%2===0 ? item.answer : (item.answer+1)%4;
    return (item.answer+1)%4; // 难题按普通人看不懂处理
  });
}
function seededRandom(seed) {
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/0x100000000;
  };
}
function finishStudyWeek(save,index,id,random,pick) {
  let result=applyAction(save,{type:"beginStudyWeek",index,id},random);
  assert.ok(result.ok,result.reason);
  while(result.state.pendingStudyWeek) {
    const current=result.state,week=current.pendingStudyWeek;
    result=applyAction(current,{
      type:"resolveStudyBeat",turn:current.turn,step:week.beats.length,id:pick(week.active)
    },random);
    assert.ok(result.ok,result.reason);
  }
  return result;
}
function runRoute(mode,weekly=false) {
  let s=opened;
  let weeklyEvents=0, weeklyStudy=0;
  const random=seededRandom(20261203);
  const act=(save,type,index,id)=>{
    if (!weekly || type!=="study") return step(save,type,index,id);
    const result=finishStudyWeek(save,index,id,random,event=>({
      pressure:"pause", invite:"decline", peer:"join", video:event.choices.some(c=>c.id==="putAway")?"putAway":"watch", homework:"write", primaryEffort:"retry"
    })[event.id]);
    weeklyStudy++;
    weeklyEvents+=Number(result.event.weekBeats.some(beat=>beat.event!=="quiet"));
    return result.state;
  };
  let highWeek3State=null;
  let highWeek3Insight=null;
  let highWeek3Effective=null;
  for(let stage=0;stage<content.stages.length;stage++){
    let free=0;
    while(!inspectLife(s).examDue){
      const v=inspectLife(s);
      if(v.discovery){s=act(s,"discover",mode==="primaryPlay" && stage===0?1:0);continue;}
      const weakest=content.skills.reduce((best,_,i)=>v.level(i)<v.level(best)?i:best,0);
      const bestMethod=hasMethod(s,"reflect")?"reflect":hasMethod(s,"mentor")?"mentor":"rote";
      const smartMethod=((stage===0 && (s.stageSkills[0][weakest]??0)>=content.studyWeek.aheadAt[0]) || (stage===1 && hasMethod(s,"reflect") && (s.skills[weakest]??0)>=content.studyWeek.aheadAt[1])) ? "ahead" : bestMethod;
      if(mode==="slacker"){
        if(stage<2) s=act(s,free%2===0?"play":"copy",free%2===0?undefined:weakest);
        else if(v.playMode==="sneak") s=act(s,free%2===0?"play":"copy",free%2===0?undefined:weakest,free%2===0?"sneakNight":undefined);
        else s=act(s,"copy",weakest);
      }else if(mode==="primaryPlay" && stage===0){
        s=act(s,"play");
      }else if(mode==="roteOnly"){
        if((s.fatigue>=content.learning.fatigueLimit || s.aversion>=content.learning.aversionBlock) && stage<2) s=act(s,"play");
        else if(s.aversion>=content.learning.aversionBlock) s=act(s,"hobby",2);
        else s=act(s,"study",weakest,"rote");
      }else if(mode==="planAddict"){
        if(free%2===0) s=act(s,"plan",weakest,"study");
        else if(s.aversion>=content.learning.aversionBlock && !s.focus) s=act(s,"hobby",2);
        else s=act(s,"study",weakest,bestMethod);
      }else{
        if(s.planCount<2) s=act(s,"plan",weakest,"study");
        else if(v.inExamCrunch && s.aversion>=content.learning.aversionBlock) s=act(s,"hobby",2);
        else if(v.inExamCrunch && !s.focus && v.weeks>=2) s=act(s,"plan",weakest,"study");
        else if(v.inExamCrunch) s=act(s,"study",weakest,smartMethod);
        else if(s.aversion>=content.learning.aversionWarn) s=act(s,"hobby",2);
        else if(stage===0 && free%5===4) s=act(s,"play");
        else if(s.fatigue>=content.learning.fatigueLimit && stage<2) s=act(s,"play");
        else if(s.fatigue>=content.learning.fatigueLimit && stage===2) s=act(s,"hobby",2);
        else if(!s.focus && stage>0 && v.weeks>=4) s=act(s,"plan",weakest,"study");
        else s=act(s,"study",weakest,smartMethod);
      }
      if(stage===2 && s.school.used===content.learning.highRevealWeek){
        const w3=inspectLife(s);
        const l=w3.ledger;
        highWeek3Insight=w3.insight;
        highWeek3Effective=Math.round(s.effectiveTurns*10)/10;
        highWeek3State=!l.unlocked?"hidden":l.unrecoverable?"unrecoverable":l.tight?"tight":"catchable";
      }
      free++;
    }
    const answers=simulateExamAnswers(s);
    const examRes=applyAction(s,{type:"exam",answers},()=>0.5);
    assert.ok(examRes.ok,examRes.reason);
    s=examRes.state;
  }
  const v=inspectLife(s);
  const rep=buildGraduationReport(s);
  return {
    ...(weekly?{weeklyEvents,weeklyStudy}:{}),
    avgSkill:Math.round((v.level(0)+v.level(1)+v.level(2))/3*10)/10,
    highWeek3State,
    highWeek3Insight,
    highWeek3Effective,
    finalInsight:v.insight,
    awareness:Math.round(s.awareness*10)/10,
    planning:Math.round(s.planning*10)/10,
    effectiveTurns:Math.round(s.effectiveTurns*10)/10,
    archKey:rep.archKey,
    title:rep.archetype.title,
    college:rep.admission.name+"("+rep.admission.tags.join("/")+")",
    lifestyle:rep.lifestyle.persona.badge+"["+rep.lifestyle.scores.map(x=>x.label+":"+x.score).join(",")+"]",
    roasts:rep.roasts.map(r=>r.key),
    exams:s.school.exams.map(e=>e.score)
  };
}
const routes={
  balancedSmart:runRoute("balancedSmart"),
  primaryPlay:runRoute("primaryPlay"),
  roteOnly:runRoute("roteOnly"),
  planAddict:runRoute("planAddict"),
  slacker:runRoute("slacker")
};
console.log("五条路线（真实互动做题+认知门槛+讽刺结局）实测对照：",JSON.stringify(routes,null,2));
assert.equal(routes.balancedSmart.highWeek3State,"catchable","均衡会学的路线应进入高认知并可冲击第一梯队");
assert.equal(routes.balancedSmart.highWeek3Insight,3,"均衡会学的路线到高中第3周应达到高认知");
assert.notEqual(routes.primaryPlay.highWeek3State,"catchable","小学全玩到高中第3周应显著吃力、无望或尚未看清底账");
assert.ok(routes.primaryPlay.exams[0]>=550 && routes.primaryPlay.exams[1]<=480,"小学全玩应呈现黑色幽默：小学轻松考高分，一进初中分数断崖暴跌");
assert.ok(routes.primaryPlay.roasts.includes("primaryIllusion"),"小学高分初中断崖应触发「小学幻觉受害者」讽刺诊断");
assert.ok(routes.primaryPlay.roasts.includes("clearEyedDoom"),"小学全玩后期清醒路线应触发「最残忍的清醒」讽刺诊断");
assert.ok(routes.roteOnly.finalInsight < 3 && routes.roteOnly.highWeek3State==="hidden","纯埋头死学路线不应轻易达到高认知");
assert.equal(routes.roteOnly.archKey,"roteGrinder","纯埋头死学应触发自我感动死学讽刺原型");
assert.equal(routes.planAddict.archKey,"planCollector","计划成瘾路线应触发手账自律讽刺原型");
assert.ok(routes.planAddict.roasts.includes("planArtist"),"计划成瘾路线应附带手账自律诊断");
assert.equal(routes.slacker.finalInsight,0,"纯摸鱼抄作业路线应始终停在最低认知");
assert.equal(routes.slacker.highWeek3State,"hidden","纯摸鱼路线不得看到高中能力底账");
assert.ok(routes.slacker.roasts.includes("playAddict") && routes.slacker.roasts.includes("copyKing") && routes.slacker.roasts.includes("nightOwl"),"摆烂熬夜路线应同时被点名爱玩、抄答案与熬夜");
assert.ok(routes.balancedSmart.exams[2] > routes.primaryPlay.exams[2],"均衡路线互动高考分应高于小学全玩路线");
assert.ok(routes.balancedSmart.exams[2] > routes.roteOnly.exams[2],"均衡路线互动高考分应高于死学习路线");
assert.ok(routes.balancedSmart.avgSkill > routes.planAddict.avgSkill,"光写计划不执行应落后于均衡执行");
assert.ok(routes.balancedSmart.exams[2] > routes.planAddict.exams[2],"计划成瘾路线高考分应低于踏实执行的均衡路线");
console.log("通过：三段加权、学法解锁、计划快感陷阱、初中排名、高中第3周底账、严控认知门槛、讽刺结局、互动考卷与五路线平衡。");
const weeklyConfig=content.studyWeek;
const weeklyStart=structuredClone(start);
weeklyStart.tension=0;weeklyStart.aversion=0;weeklyStart.circles={study:0,play:0};
const rote={type:"study",index:0,id:"rote"};
const begin={...rote,type:"beginStudyWeek"};
const noRandom=()=>{throw Error("周内判定不应使用随机数");};
const former=applyAction(weeklyStart,rote,noRandom);
const quiet=finishStudyWeek(weeklyStart,0,"rote",noRandom,event=>{
  assert.equal(event.id,"primaryEffort");
  return "retry";
});
assert.equal(quiet.event.weekBeats.length,weeklyConfig.parts);
delete quiet.state.school.journal.at(-1).weekBeats;
assert.equal(JSON.stringify(quiet.state),JSON.stringify(former.state));
const leave=finishStudyWeek(weeklyStart,0,"rote",noRandom,event=>{
  assert.equal(event.id,"primaryEffort");
  return "friends";
});
assert.equal(leave.state.circles.play,1);
assert.equal(leave.state.turn,weeklyStart.turn+1);
assert.ok(leave.state.stageSkills[0][0]<quiet.state.stageSkills[0][0]);

const watched=step(weeklyStart,"play",undefined,"video");
assert.equal(watched.videoHabit,weeklyConfig.videoHabit.activityGain);
assert.equal(watched.circles.play,0);
const tempted=applyAction(watched,begin,noRandom);
assert.equal(tempted.state.pendingStudyWeek.active.id,"video");
assert.equal(tempted.state.turn,watched.turn);
assert.equal(applyAction(tempted.state,{type:"hobby",index:0}).ok,false);
const legacyPending=structuredClone(tempted.state);
legacyPending.pendingStudyWeek.rolls=[0,0,0];delete legacyPending.pendingStudyWeek.parts;
const resumed=loadLife(legacyPending);
assert.equal(JSON.stringify(resumed.pendingStudyWeek.active),JSON.stringify(tempted.state.pendingStudyWeek.active));
assert.equal(resumed.pendingStudyWeek.parts,weeklyConfig.parts);
const answer={type:"resolveStudyBeat",turn:resumed.turn,step:0,id:"watch"};
const afterVideo=applyAction(resumed,answer,noRandom);
assert.equal(afterVideo.state.pendingStudyWeek.active.id,"primaryEffort");
const interrupted=applyAction(afterVideo.state,{...answer,step:1,id:"retry"},noRandom);
assert.ok(interrupted.ok && !interrupted.state.pendingStudyWeek);
assert.equal(interrupted.state.school.used,watched.school.used+1);
assert.equal(interrupted.event.weekBeats.filter(beat=>beat.quality===0).length,1);
assert.equal(applyAction(interrupted.state,answer,noRandom).ok,false);
const gained=interrupted.state.stageSkills[0][0]-watched.stageSkills[0][0]-interrupted.event.classroomGain;
assert.ok(Math.abs(gained-Math.round(inspectLife(watched).lessonGain(0)*2/3*10)/10)<1e-8);
const manyVideo=applyAction({...watched,videoHabit:weeklyConfig.videoHabit.moreAt},begin,noRandom).state.pendingStudyWeek;
assert.ok(manyVideo.active.choices.length>tempted.state.pendingStudyWeek.active.choices.length);
const locked=applyAction({...watched,videoHabit:weeklyConfig.videoHabit.lockAt},begin,noRandom);
assert.equal(JSON.stringify(locked.state.pendingStudyWeek.active.choices.map(c=>c.id)),JSON.stringify(["watch"]));
assert.ok(locked.state.pendingStudyWeek.active.story.includes("戒掉"),"短视频锁定时应给出清晰的戒断提示");
assert.equal(applyAction(locked.state,{...answer,id:"putAway"},noRandom).ok,false);
const detoxMusic=step({...watched,videoHabit:weeklyConfig.videoHabit.lockAt},"hobby",2);
const detoxDuty=step({...watched,videoHabit:weeklyConfig.videoHabit.lockAt},"duty");
assert.ok(detoxMusic.videoHabit < detoxDuty.videoHabit,"绘画/音乐/出门等戒断衰减应快于普通杂务");
let recovering={...watched,videoHabit:weeklyConfig.videoHabit.lockAt};
for(let i=0;i<2;i++) recovering=step(recovering,"duty");
assert.ok(recovering.videoHabit<weeklyConfig.videoHabit.lockAt);

// 课堂基础随小学课本极薄特点允许小学听课更快摸底；中学阶段认真上课仍高于贪玩
const baseMiddle={...weeklyStart,school:{...weeklyStart.school,stage:1,used:2}};
const taughtMiddle=step(baseMiddle,"duty");
const spentMiddle=step(baseMiddle,"play",undefined,"ball");
assert.ok(last(spentMiddle).classroomGain<last(taughtMiddle).classroomGain && spentMiddle.circles.play===1);
const social=applyAction({...baseMiddle,school:{...baseMiddle.school,used:7},circles:{study:0,play:2}},begin,noRandom);
assert.equal(social.state.pendingStudyWeek.active.id,"invite");
// 学习圈事件应有频控，不得连续每学习周都刷屏弹窗
let peerProbe=structuredClone(weeklyStart);peerProbe.planCount=2;peerProbe.circles={study:2,play:0};peerProbe.tension=0;peerProbe.videoHabit=0;
let peerHits=0;
for(let k=0;k<5;k++){
  const r=applyAction(peerProbe,{type:"beginStudyWeek",index:0,id:"reflect"},noRandom);
  if(r.state.pendingStudyWeek?.active?.id==="peer") peerHits++;
  let cur=r.state;
  while(cur.pendingStudyWeek?.active){
    const act=cur.pendingStudyWeek.active;
    cur=applyAction(cur,{type:"resolveStudyBeat",id:act.choices[0].id,step:cur.pendingStudyWeek.beats.length,turn:cur.turn},noRandom).state;
  }
  peerProbe=cur;
}
assert.ok(peerHits>=1 && peerHits<=2,"学习圈周内事件应受 interval 频控，5周内仅触发1~2次，实测:"+peerHits);
const high={...baseMiddle,school:{...baseMiddle.school,stage:2,used:2}};
const sleepy=step(high,"play",undefined,"sneakNight");
const bedtime=finishStudyWeek(sleepy,0,"rote",noRandom,event=>({video:"putAway",homework:"copy",pressure:"pause"})[event.id]);
assert.ok(bedtime.event.weekBeats.some(beat=>beat.event==="homework" && beat.quality===0));
assert.equal(bedtime.state.copied,sleepy.copied+1);
assert.equal(bedtime.event.classroomGain,0,"周内抄答案当周不应获得课堂加分");
assert.ok(last(step(high,"duty")).classroomGain>last(taughtMiddle).classroomGain);

// 小学内容极少：哪怕零加成纯埋头死学 2 周，即可解锁「自学初中内容」并真实写入初中底仓
let twoWeekKid=structuredClone(weeklyStart);
twoWeekKid.stageSkills[0][0]=0;twoWeekKid.skills[0]=0;
assert.equal(applyAction(twoWeekKid,{...rote,id:"ahead"},noRandom).ok,false,"刚入学尚未学完小学基础时不得直接超前自学");
twoWeekKid=step(step(twoWeekKid,"study",0,"rote"),"study",0,"rote");
const crossedZeroBonus=applyAction(twoWeekKid,{...rote,id:"ahead"},noRandom);
assert.ok(crossedZeroBonus.ok && crossedZeroBonus.state.stageSkills[1][0]>0,"零加成纯死学 2 周即可解锁小学超前自学并真实写入初中底仓");
// 初中阶段想超前自学高中内容仍需先掌握总结经验方法（reflect）
const midPupil=structuredClone(baseMiddle);
midPupil.stageSkills[1][0]=25;midPupil.skills[0]=20;
assert.equal(applyAction(midPupil,{...rote,id:"ahead"},noRandom).ok,false,"初中未解锁 reflect 前不得跳级自学高中");
midPupil.planCount=2;
assert.ok(applyAction(midPupil,{...rote,id:"ahead"},noRandom).state.stageSkills[2][0]>0,"初中解锁 reflect 且基础达标后可提前写入高中底仓");
// 刻苦学习仍允许持续超出当前学段软上限
const pushedCurrent=applyAction(midPupil,{type:"study",index:0,id:"reflect"},noRandom);
assert.ok(pushedCurrent.ok && pushedCurrent.state.stageSkills[1][0]>25,"刻苦学习应可持续超出当前学段软上限");
console.log("通过：确定性学习周、小学2周学完+提前开智、小学高分初中断崖黑色幽默、习惯锁定及戒断恢复、熬夜掉分与跨学段真预习。");
const weeklyBalanced=runRoute("balancedSmart",true);
const weeklyRote=runRoute("roteOnly",true);
assert.ok(weeklyBalanced.weeklyEvents>0 && weeklyBalanced.avgSkill>weeklyRote.avgSkill);
console.log("启用周内判定后的完整路线：",JSON.stringify({weeklyBalanced,weeklyRote}));
if(process.argv[2]==="--export") {
  if(!process.argv[3]) throw Error("请指定新的 JSON 文件路径。");
  writeFileSync(process.argv[3],JSON.stringify(content,null,2)+"\n",{flag:"wx"});
  console.log("已导出内容配置："+process.argv[3]);
}
