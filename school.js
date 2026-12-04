"use strict";
function button(parent,label,callback,{hint="",disabled=false}={}) {
  const b=document.createElement("button");
  b.type="button"; b.disabled=disabled;
  const title=document.createElement("span");
  title.className="opt-label"; title.textContent=label;
  b.append(title);
  if(hint){
    const sub=document.createElement("small");
    sub.className="opt-hint"; sub.textContent=hint;
    b.append(sub);
  }
  b.onclick=callback; parent.append(b); return b;
}
function choice(label,callback,opts){return button($("options"),label,callback,opts);}
function go(where){locationName=where;lastLine="";lastOutcome=null;examSession=null;selectedSubject=null;render();}
function scene(title,story,voice="") {
  $("schoolTitle").textContent=title;
  $("schoolText").textContent=story;
  $("voice").textContent=voice;
}
// 旧档的叙事和数值曾写在同一字段；只在展示时去掉旧版的系统后缀。
function journalProse(text) {
  return text.replace(/这一页写着\s*[\d.]+\s*分，/g,"")
    .replace(/领取补给\s*\+[\d.]+/g,"领到了补给")
    .replace(/(?:推演|表达|观察|数学|语文|科学)\s*\+[\d.]+。?$/,"")
    .replace(/　[^　]* [\d.]+\/[\d.]+。$/,"");
}
function learningNotes(entry) {
  return (entry?.feedback ?? []).map(key=>{
    if(typeof key!=="string")return learningText.practice[key.skill]?.[key.tier];
    if(learningText[key])return learningText[key];
    if(key.startsWith("mock:"))return learningText.mockGrade?.[key.slice(5)];
    if(key.startsWith("mock"))return learningText.mockGrade?.[key.slice(4)] ?? reflectionText.grade[key.slice(4)];
    return null;
  }).filter(Boolean);
}
function assessmentNotes(reflection) {
  const {grade,improved,status}=reflection.assessment;
  const lines=[];
  if(status && status!=="normal" && examStatusText[status])lines.push(examStatusText[status]);
  lines.push(reflectionText.grade[grade]);
  if(improved)lines.push(reflectionText.improved);
  return lines;
}
function stageWord(val, capWeight) {
  if(val<=0.5)return "空白";
  if(val>=capWeight*0.65)return "扎实";
  return "浅尝";
}
function renderLedger(container, ledger) {
  const box=document.createElement("div");box.className="ledger";
  const head=document.createElement("strong");
  head.textContent=ledger.numeric?`能力底账（小学 ×${stages[0].weight} · 初中 ×${stages[1].weight} · 高中 ×${stages[2].weight.toFixed(1)}）`:"三学段底子回望";
  box.append(head);
  for(const row of ledger.rows){
    const line=document.createElement("div");line.className="ledger-row";
    const name=document.createElement("span");name.className="ledger-name";name.textContent=row.name;
    const parts=document.createElement("span");parts.className="ledger-parts";
    const total=document.createElement("em");
    if(ledger.numeric){
      parts.textContent="小 "+row.primary+" + 初 "+row.middle+" + 高 "+row.high
        +(row.legacy>0?" + 历 "+row.legacy:"")
        +(row.hobby>0?" + "+row.hobbyName+" "+row.hobby:"");
      total.textContent="合计 "+row.total;
    }else{
      parts.textContent="小学"+stageWord(row.primary,12)+" · 初中"+stageWord(row.middle,17.6)+" · 高中"+stageWord(row.high,20)
        +(row.hobby>0?" · "+row.hobbyName+"助力":"");
      total.textContent=row.total>=33?"前排底气":row.total>=20?"中坚水平":"底子偏薄";
    }
    line.append(name,parts,total);box.append(line);
  }
  const verdict=document.createElement("p");
  verdict.className=(ledger.unrecoverable || ledger.tight)?"ledger-verdict warn":"ledger-verdict";
  verdict.textContent=ledger.unrecoverable
    ?"按三段底子的硬上限算下来，无论剩下每一周怎么安排，都已经追不上第一梯队了。"
    :ledger.tight
    ?"按眼下的常规节奏往下追，想挤进第一梯队已经极其吃力，几乎容不得半步松懈。"
    :"三段底子合在一起还撑得住，咬紧牙关往下冲，第一梯队还在视野里。";
  box.append(verdict);
  container.append(box);
}
function renderRankCard(container, rank, insight=0) {
  const box=document.createElement("div");box.className="rank-card";
  const head=document.createElement("strong");
  if(insight>=2){
    head.textContent="最近一次月考 · 班级第 "+rank.rank+" 名（全班 "+rank.total+" 人）";
  }else{
    const band=rank.rank<=5?"前排顶尖位置":rank.rank<=16?"班级靠前位置":rank.rank<=30?"班级中游附近":"成绩单靠后位置";
    head.textContent="最近一次月考 · "+band;
  }
  const note=document.createElement("p");note.textContent=rank.note;
  box.append(head,note);container.append(box);
}
function renderEstimateCard(container, estimate, insight=0) {
  const box=document.createElement("div");box.className="estimate-card";
  const top=document.createElement("div");top.className="estimate-head";
  const title=document.createElement("strong");
  title.textContent=estimate.source==="mock"?"模考估分快照":"考前自我估分";
  const score=document.createElement("span");score.className="estimate-score";
  if(insight>=3){
    score.textContent="约 "+estimate.point+" 分（"+estimate.min+" ~ "+estimate.max+" 档）";
  }else if(insight>=2){
    score.textContent="大约 "+estimate.min+" ~ "+estimate.max+" 分这一档";
  }else{
    score.textContent="心里隐约有个数";
  }
  top.append(title,score);
  if(estimate.marks && insight>=3){
    const sub=document.createElement("p");sub.className="ledger-parts";
    sub.textContent=WORLD.skills.map((name,i)=>name+" "+estimate.marks[i]).join(" · ")+" "+estimate.note;
    box.append(top,sub);
  }else if(estimate.note && insight>=2){
    const sub=document.createElement("p");sub.className="ledger-parts";
    sub.textContent=estimate.note;
    box.append(top,sub);
  }else{
    box.append(top);
  }
  const feeling=document.createElement("p");feeling.textContent=estimate.feeling;
  box.append(feeling);container.append(box);
}
function formatExamBreakdown(exam) {
  if(!exam)return "";
  const subjects=WORLD.skills.map((name,i)=>name+" "+(exam.marks?.[i] ?? 0)+" 分").join(" · ");
  return exam.name+" · 总分 "+exam.score+" 分（"+subjects+"）";
}
function renderNotebook(){
  const root=$("memoryBook"),view=inspectLife(state),school=state.school;
  root.replaceChildren();
  const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;root.append(el);return el;};
  if(!view.origin){add("p","手记还是空的。");return;}
  add("small","来处");add("p",view.origin.opening);
  const selector=document.createElement("select");selector.setAttribute("aria-label","选择回忆学段");
  stages.slice(0,school.stage+1).forEach((s,i)=>selector.add(new Option(s.name,i)));
  selector.value=Math.min(stages.length-1,school.stage);
  root.append(selector);
  const page=document.createElement("section");root.append(page);
  function fill(){
    const index=Number(selector.value),reflection=school.reflections.find(r=>r.stage===index);
    page.replaceChildren();
    const line=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;page.append(el);};
    if(reflection){
      line("h3",reflection.author+"的考后手记");line("small","庆幸");line("p",journalProse(reflection.glad));
      line("small","后悔");line("p",journalProse(reflection.regret));
      for(const text of assessmentNotes(reflection))line("p",text);
      if(school.exams[index])line("p",formatExamBreakdown(school.exams[index]));
    }
    const entries=school.journal.filter(e=>e.stage===index);
    if(entries.length){const fold=document.createElement("details"),label=document.createElement("summary");
      label.textContent="翻看那些日子";fold.append(label);
      for(const e of entries){const p=document.createElement("p");p.textContent=[journalProse(e.description),e.retrospect,...learningNotes(e)].filter(Boolean).join(" ");fold.append(p);}
      page.append(fold);
    }else if(!reflection)line("p","这一页还等着你落笔。");
  }
  selector.onchange=fill;fill();
  if(state.trophies.length){add("small","留下的东西");add("p",state.trophies.join("、"));}
}

function renderSchool(view) {
  const s=state.school,stage=view.stage;
  $("options").replaceChildren();$("detail").textContent="";
  const recent=s.journal.at(-1);
  const rooms=stageRooms[s.stage];
  $("changes").hidden=true;$("changes").replaceChildren();
  document.body.dataset.outcome=locationName==="outcome"?"yes":"no";
  $("weeks").textContent=stage?(view.weeks?uiText.weeks:uiText.due).replace("{exam}",stage.exam).replace("{weeks}",view.weeks):"";
  $("back").hidden=true;
  $("quit").hidden=!view.origin;
  $("edit").disabled=Boolean(state.pendingStudyWeek);
  $("term").textContent=!view.origin?"序章 · 离家之前":stage?view.gradeLabel+" · "+(view.origin.tag||view.origin.label):"毕业 · 夏日来信";
  if(!view.origin){
    scene("模拟人生？！",state.turn?"翻回手记的扉页。这一次重新回到开学那天，你打算怎么走完这十二年？":"开学那天，阳光刚刚落到门槛上。书包还轻飘飘的，未来十二年要怎么填满，全凭你自己一步步走出来。");
    origins.forEach(o=>choice(o.label,()=>sendAction("origin",undefined,o.id)));
    return;
  }
  const week=state.pendingStudyWeek;
  if(week?.active){
    const mObj=studyMethods.find(m=>m.id===week.action.id);
    const methodLabel=week.action.id==="ahead" && stages[s.stage+1] ? "自学"+stages[s.stage+1].name+"内容" : (mObj?.name || "学习");
    scene(week.active.title,week.active.story);
    $("term").textContent+=" · "+WORLD.skills[week.action.index]+" · "+methodLabel;
    $("detail").textContent="本周学习进度 · 第 "+(week.beats.length+1)+" / "+week.parts+" 段";
    for(const item of week.active.choices){
      const step=week.beats.length,turn=state.turn;
      choice(item.label,()=>sendAction("resolveStudyBeat",undefined,item.id,{step,turn}));
    }
    return;
  }
  const outcomeEvent=lastOutcome || recent;
  if(locationName==="outcome" && outcomeEvent?.outcome){
    scene(outcomeEvent.outcome.title || uiText.outcome,outcomeEvent.description,outcomeFeelings[outcomeEvent.outcome.feeling]);
    const notes=learningNotes(outcomeEvent);
    const showLedger=s.stage===2 && view.ledger.unlocked && outcomeEvent.feedback?.some(f=>f==="highRevealUnrecoverable" || f==="highRevealTight" || f==="highRevealCatchable");
    if(outcomeEvent.retrospect || notes.length || showLedger || outcomeEvent.weekBeats?.length){
      if(outcomeEvent.weekBeats?.length){
        const heading=document.createElement("strong"), list=document.createElement("ul");
        heading.textContent="这一周的经过";
        for(const beat of outcomeEvent.weekBeats){
          const li=document.createElement("li");li.textContent=beat.summary;list.append(li);
        }
        $("changes").append(heading,list);
      }
      if(outcomeEvent.retrospect){
        const retro=document.createElement("p");
        retro.className="retrospect";
        retro.textContent=outcomeEvent.retrospect;
        $("changes").append(retro);
      }
      if(showLedger){
        renderLedger($("changes"),view.ledger);
        if(view.estimate)renderEstimateCard($("changes"),view.estimate,view.insight);
      }
      if(notes.length){
        const label=document.createElement("strong"),list=document.createElement("ul");
        label.textContent=uiText.changes;
        for(const text of notes){const li=document.createElement("li");li.textContent=text;list.append(li);}
        $("changes").append(label,list);
      }
      $("changes").hidden=false;
    }
    choice(view.examDue?uiText.next:view.discovery?uiText.storyNext:"回到校园",()=>go("campus"));return;
  }
  if(locationName==="reflection"){
    const r=s.reflections.at(-1), ex=s.exams[r.stage];
    scene("交卷以后",journalProse(r.glad),journalProse(r.regret));
    $("detail").textContent=assessmentNotes(r).join(" ");
    if(ex){
      const card=document.createElement("div");card.className="ledger";
      const head=document.createElement("strong");head.textContent=ex.name+"成绩单 · 总分 "+ex.score+" 分";
      card.append(head);
      WORLD.skills.forEach((name,i)=>{
        const row=document.createElement("div");row.className="ledger-row";
        const k=document.createElement("span");k.className="ledger-name";k.textContent=name;
        const v=document.createElement("em");v.textContent=(ex.marks?.[i] ?? 0)+" 分";
        row.append(k,v);card.append(row);
      });
      $("changes").append(card);$("changes").hidden=false;
    }
    $("term").textContent=stages[r.stage].name+" · 考后手记";
    choice(stage?"写下新学段的第一页":"收好毕业手记",()=>go("campus"));return;
  }
  if(!stage){
    const report=buildGraduationReport(state);
    const {exam,parts,hobbyTotal,lifestyleTotal,total}=report.score;
    const adm=report.admission, life=report.lifestyle;
    const gkMarks=report.examTrail.at(-1)?.marks || [0,0,0];
    scene(report.archetype.title,report.archetype.summary,"十二年模拟人生已结案。下面是撕掉鸡汤滤镜之后，系统给你留下的综合总分明细、录取结果与毒舌诊断。");
    $("detail").textContent=["人生综合总分 "+total,"高考 "+exam,"艺术与编程 +"+hobbyTotal,"娱乐三科 +"+lifestyleTotal,"录取 "+adm.name+"（"+adm.tags.join("/")+"）"].join("　·　");

    const compCard=document.createElement("div");compCard.className="composite-card";
    const compHead=document.createElement("div");compHead.className="comp-head";
    const compLabel=document.createElement("strong");compLabel.textContent="十二年人生综合总分明细";
    const compTotal=document.createElement("span");compTotal.className="comp-total";compTotal.textContent=total+" 分";
    compHead.append(compLabel,compTotal);
    compCard.append(compHead);
    const compRows=[
      ["高考学业分", WORLD.skills.map((name,i)=>name+" "+gkMarks[i]).join(" · "), exam+" 分"],
      ["艺术与编程拓展", interests.map((h,i)=>h.name+" +"+parts[i]).join(" · "), "+"+hobbyTotal+" 分"],
      ["课外娱乐生活（各满分 150）", life.scores.map(x=>x.label+" +"+x.score).join(" · "), "+"+lifestyleTotal+" 分"]
    ];
    for(const [kText,pText,vText] of compRows){
      const row=document.createElement("div");row.className="ledger-row";
      const k=document.createElement("span");k.className="ledger-name";k.textContent=kText;
      const p=document.createElement("span");p.className="ledger-parts";p.textContent=pText;
      const v=document.createElement("em");v.textContent=vText;
      row.append(k,p,v);compCard.append(row);
    }
    const compFoot=document.createElement("p");compFoot.className="comp-foot";
    compFoot.textContent="综合总分 = 高考 "+exam+" + 艺术编程 "+hobbyTotal+" + 娱乐三科 "+lifestyleTotal+" = "+total+" 分（大学录取只看高考分，人生综合总分计入全部热爱与生活）。";
    compCard.append(compFoot);

    const admCard=document.createElement("div");admCard.className="admission-card";
    const admKicker=document.createElement("small");admKicker.className="adm-kicker";admKicker.textContent="高考录取结果 · "+adm.tierLabel+"（"+adm.examScore+" 分）";
    const admMain=document.createElement("div");admMain.className="adm-main";
    const admName=document.createElement("b");admName.className="adm-name";admName.textContent=adm.name;
    const admTags=document.createElement("div");admTags.className="adm-tags";
    for(const t of adm.tags){
      const sp=document.createElement("span");
      const cls=t==="985"?"tag-985":t==="211"?"tag-211":t==="双一流"?"tag-syl":t==="大专"?"tag-zk":t==="民办本科"?"tag-mb":"tag-gb";
      sp.className="adm-tag "+cls;sp.textContent=t;admTags.append(sp);
    }
    admMain.append(admName,admTags);
    const admNote=document.createElement("p");admNote.className="adm-note";admNote.textContent=adm.note;
    admCard.append(admKicker,admMain,admNote);

    const lifeCard=document.createElement("div");lifeCard.className="lifestyle-card";
    const lifeHead=document.createElement("div");lifeHead.className="life-head";
    const lifeBadge=document.createElement("span");lifeBadge.className="life-badge life-"+life.persona.key;lifeBadge.textContent=life.persona.badge;
    const lifeTitle=document.createElement("b");lifeTitle.textContent=life.persona.title;
    const lifeTotal=document.createElement("em");lifeTotal.textContent="课外三科 "+life.total+" / "+life.maxTotal;
    lifeHead.append(lifeBadge,lifeTitle,lifeTotal);
    const lifeDesc=document.createElement("p");lifeDesc.className="life-desc";lifeDesc.textContent=life.persona.desc;
    const lifeList=document.createElement("div");lifeList.className="life-scores";
    for(const item of life.scores){
      const row=document.createElement("div");row.className="life-row";
      const top=document.createElement("div");top.className="life-row-head";
      const k=document.createElement("span");k.className="ledger-name";k.textContent=item.label+"（"+item.grade+"）";
      const v=document.createElement("em");v.textContent=item.score+" / "+item.max;
      top.append(k,v);
      const bar=document.createElement("div");bar.className="life-bar";
      const fill=document.createElement("div");fill.className="life-fill fill-"+item.key;
      fill.style.width=Math.min(100,Math.round(item.score/item.max*100))+"%";
      bar.append(fill);
      row.append(top,bar);lifeList.append(row);
    }
    lifeCard.append(lifeHead,lifeDesc,lifeList);

    const trailBox=document.createElement("div");trailBox.className="ledger";
    const trailTitle=document.createElement("strong");trailTitle.textContent="三次大考轨迹";
    trailBox.append(trailTitle);
    for(const ex of report.examTrail){
      const row=document.createElement("div");row.className="ledger-row";
      const k=document.createElement("span");k.className="ledger-name";k.textContent=ex.name;
      const p=document.createElement("span");p.className="ledger-parts";
      p.textContent=WORLD.skills.map((name,i)=>name+" "+ex.marks[i]).join(" · ");
      const v=document.createElement("em");v.textContent=ex.score+" 分";
      row.append(k,p,v);trailBox.append(row);
    }
    const roastHeading=document.createElement("strong");roastHeading.className="sheet-title roast-heading";roastHeading.textContent="十二年毒舌结案诊断";
    const roastGrid=document.createElement("div");roastGrid.className="roast-grid";
    for(const r of report.roasts){
      const card=document.createElement("div");
      card.className="roast-card"+(r.key==="rareSurvivor"?" roast-rare":"");
      const head=document.createElement("div");head.className="roast-head";
      const tag=document.createElement("span");tag.className="roast-tag";tag.textContent=r.tag;
      const ttl=document.createElement("b");ttl.textContent=r.title;
      head.append(tag,ttl);
      const body=document.createElement("p");body.textContent=r.body;
      card.append(head,body);
      roastGrid.append(card);
    }
    const heading=document.createElement("strong");heading.className="sheet-title";heading.textContent="成长答卷 · 逐题评阅";
    const grid=document.createElement("div");grid.className="grad-list";
    for(const item of report.items){
      const card=document.createElement("div");card.className="grad-item";
      const top=document.createElement("div");top.className="grad-head";
      const name=document.createElement("span");name.textContent=item.label;
      const badge=document.createElement("em");badge.textContent=item.badge;
      top.append(name,badge);
      card.append(top);
      for(const [tag,bodyText,cls] of [["你的做法",item.behavior,"sheet-act"],["当时心态",item.mindset,"sheet-mind"],["造成结果",item.consequence,"sheet-res"]]){
        const blk=document.createElement("div");blk.className="sheet-block "+cls;
        const t=document.createElement("span");t.className="sheet-tag";t.textContent=tag;
        const p=document.createElement("p");p.textContent=bodyText;
        blk.append(t,p);card.append(blk);
      }
      grid.append(card);
    }
    const thesis=document.createElement("p");thesis.className="thesis";thesis.textContent=report.thesis;
    $("changes").append(compCard,admCard,lifeCard,trailBox,roastHeading,roastGrid,heading,grid,thesis);$("changes").hidden=false;
    choice("翻看手记",()=>$("journal").click());
    choice("重新出发",()=>{if(confirm("要重新开始人生吗？这本手记会被替换。"))sendAction("restart");});return;
  }
  if(view.examDue){
    if(locationName==="exam" && examSession){
      const {paper,step}=examSession, item=paper.items[step];
      let vibe=item.tier==="easy"?"咦，这道题怎么简单得像送分一样？"
        :item.tier==="medium"?"嗯……稍微动动脑筋应该能算出来。"
        :"这上面写的都是什么天书啊……完全看不懂！";
      if((state.tension||0)>=7)vibe+="（手心全是冷汗，连笔杆都快握不稳了，字在眼前直晃……）";
      else if((state.tension||0)>=4)vibe+="（心跳有点快，得深吸一口气才能看清题干。）";
      $("term").textContent=paper.name+" · "+WORLD.skills[item.skill];
      $("weeks").textContent="第 "+(step+1)+" / "+paper.items.length+" 题";
      scene(WORLD.skills[item.skill]+"卷 · 第 "+(step+1)+" 题",item.q,vibe);
      const letters=["A","B","C","D"];
      item.options.forEach((opt,idx)=>choice(letters[idx]+". "+opt,()=>{
        examSession.answers.push(idx);
        if(examSession.step+1<paper.items.length){
          examSession.step++;
          render();
        }else{
          sendAction("exam",undefined,undefined,{answers:examSession.answers});
        }
      }));
      return;
    }
    const entranceVoice=[view.tensionVoice,view.examFeeling()].filter(Boolean).join(" ");
    scene(stage.exam,"考场安静下来。你把书包放在门边，只带着自己学会的东西坐下。",entranceVoice);
    if(view.estimate){renderEstimateCard($("changes"),view.estimate,view.insight);$("changes").hidden=false;}
    choice("坐好，开始答卷",()=>startExam());return;
  }
  if(view.discovery){
    const d=view.discovery;
    scene(d.title.split(" · ").at(-1),d.story,lastLine);
    d.choices.forEach((label,i)=>choice(label,()=>sendAction("discover",i)));return;
  }
  $("back").hidden=locationName==="campus";
  if(locationName==="class"){
    const moodVoice=[view.tensionVoice,view.aversionVoice].filter(Boolean).join(" ");
    scene(rooms?.class.title??"翻开作业本",rooms?.class.intro??"书包里的数学、语文和科学作业正摊在桌上。先挑一科，再决定怎么学。",moodVoice);
    const hints=[view.stageBanner];
    if(state.mistake)hints.push("本子上还折着上次卡住的一页：「"+WORLD.skills[state.mistake.skill]+"」。");
    if(state.focus?.type==="study")hints.push("便笺正折在「"+WORLD.skills[state.focus.index]+"」这一页，还能顺着推进 "+state.focus.remaining+" 次。");
    if(state.fatigue>=learning.fatigueLimit)hints.push("眼皮有些发沉，脑子转得慢了不少。");
    $("detail").textContent=hints.filter(Boolean).join(" ");
    if(view.rank){renderRankCard($("changes"),view.rank,view.insight);$("changes").hidden=false;}
    if(s.stage===2 && view.ledger.unlocked){renderLedger($("changes"),view.ledger);$("changes").hidden=false;}
    if(view.estimate){renderEstimateCard($("changes"),view.estimate,view.insight);$("changes").hidden=false;}
    const subjectBar=document.createElement("div");subjectBar.className="subject-bar";
    WORLD.skills.forEach((skill,i)=>{
      const btn=button(subjectBar,skill,()=>{selectedSubject=selectedSubject===i?null:i;render();});
      if(selectedSubject===i)btn.classList.add("active");
    });
    $("options").append(subjectBar);
    if(selectedSubject!==null){
      const si=selectedSubject, skill=WORLD.skills[si];
      const sub=document.createElement("div");sub.className="subpanel";
      const subTitle=document.createElement("strong");
      const copyOnly=view.aversionMaxed && !followsPlan(state,"study",si);
      subTitle.textContent=copyOnly?"「"+skill+"」……脑子里现在只想抄答案":"这周打算怎么学「"+skill+"」？";
      const subGrid=document.createElement("div");subGrid.className="subgrid";
      if(!copyOnly){
        for(const m of studyMethods){
          if(!canStudyMethod(state,si,m.id))continue;
          const label=m.id==="ahead"?"自学"+stages[s.stage+1].name+"内容":m.name;
          button(subGrid,label,()=>sendAction("beginStudyWeek",si,m.id),{hint:optionWhisper(state,view,m.id==="rote"?"rote":"study",si)});
        }
      }
      const copyBtn=button(subGrid,copyOnly?"不管了，直接抄"+skill+"答案":uiText.copy,()=>sendAction("copy",si),{hint:optionWhisper(state,view,"copy",si)});
      if((state.aversion||0)>=learning.aversionBlock && !followsPlan(state,"study",si))copyBtn.classList.add("tempt-copy");
      sub.append(subTitle,subGrid);
      $("options").append(sub);
    }
    choice(view.origin.activity,()=>sendAction("investigate",undefined,state.origin));
    if(s.stage>=1){
      const row=document.createElement("div");row.className="combo";
      const pick=document.createElement("select");pick.setAttribute("aria-label","选择小组研讨科目");
      WORLD.skills.forEach((name,i)=>pick.add(new Option(uiText.teach+" · "+name,i)));
      pick.value=selectedTeach;pick.onchange=()=>{selectedTeach=Number(pick.value);render();};
      row.append(pick);
      button(row,"开始"+uiText.teach,()=>sendAction("teach",Number(pick.value)));
      $("options").append(row);
    }
    if(s.stage>=2)choice(uiText.mock,()=>sendAction("mock"));
    return;
  }
  if(locationName==="playHome" || locationName==="playOut"){
    const group=locationName==="playHome"?"home":"out";
    const cat=playCategories.find(c=>c.id===group);
    const moodVoice=[view.tensionVoice,view.aversionVoice].filter(Boolean).join(" ");
    scene(cat.name,cat.intro,moodVoice);
    $("detail").textContent=stage.banner || "";
    const whisper=optionWhisper(state,view,"play");
    playActivities.filter(a=>a.group===group).forEach(act=>{
      if(stage.allowPlay===false){
        choice(act.name+"（高中禁止娱乐）",()=>{},{hint:uiText.noPlayHigh,disabled:true});
      }else{
        choice(act.name,()=>sendAction("play",undefined,act.id),{hint:whisper});
      }
    });
    return;
  }
  if(locationName==="yard"){
    const moodVoice=[view.tensionVoice,view.aversionVoice].filter(Boolean).join(" ");
    scene(rooms?.yard.title??"走廊尽头的活动室",rooms?.yard.intro??"窗子开着，画架、机房和琴房都安静地亮着灯。",moodVoice);
    const yardHints=[view.stageBanner];
    if(state.focus?.type==="hobby")yardHints.push("便笺正折在「"+interests[state.focus.index].name+"」这一项，还能照着推进 "+state.focus.remaining+" 次。");
    $("detail").textContent=yardHints.filter(Boolean).join(" ");
    interests.forEach((h,i)=>{
      if(!canHobby(state,i))return;
      const done=s.hobbies[i]>=balance.hobbyCap;
      const label=done?(h.name==="绘画"?"去画一会儿画":h.name==="音乐"?"去琴房弹会儿音乐":"去敲一会儿代码"):"去练"+h.name;
      choice(label,()=>sendAction("hobby",i),{hint:optionWhisper(state,view,"hobby",i)});
    });
    return;
  }
  if(locationName==="observatory"){
    const event=view.event;
    if(event){
      scene(event.title,event.story);
      if(rooms?.observatory.intro)$("detail").textContent=rooms.observatory.intro;
      const row=document.createElement("div");row.className="combo";
      const select=document.createElement("select");select.setAttribute("aria-label","选择实践方式");
      for(const {aid,index} of view.aids)select.add(new Option(aid.name,index));
      select.value=selectedAid;select.onchange=()=>{selectedAid=Number(select.value);render();};
      row.append(select);
      if(WORLD.aids[selectedAid].cost<=state.credits){
        $("voice").textContent=view.feeling(selectedAid);
        button(row,"我想试试",()=>sendAction("challenge",selectedAid));
      }else $("voice").textContent="社团的补给还没备齐，先留下值日也好。";
      $("options").append(row);
    }else{
      scene(rooms?.observatory.title || "空下来的观测台",view.hasFutureEvents?uiText.laterCommission:"桌上的委托都做完了，值日本还摊在窗台上。");
    }
    choice("留下来值日",()=>sendAction("duty"));return;
  }
  if(locationName==="plan"){
    const notes=["翻开便笺，你还说不清自己擅长什么。先把明天想做的事写下来吧。",
      "把练过的事情排开看，有些比别的更顺手了。"];
    if(view.insight>=2){
      const best=WORLD.skills.reduce((top,_,i)=>view.level(i)>view.level(top)?i:top,0);
      notes.push("翻过做完的练习，你觉得"+WORLD.skills[best]+"是眼下较顺手的事。");
    }
    scene(rooms?.plan.title??"桌角的便笺",(rooms?.plan.intro?rooms.plan.intro+" ":"")+notes[Math.min(view.insight,2)]);
    if(view.insight>0){
      const transfers=interests.flatMap((h,i)=>view.hobbyBoost(i)>0?[h.name+"练过的东西，在"+WORLD.skills[h.skill]+"里也用得上。"]:[]);
      $("detail").textContent=transfers.join(" ");
    }
    if(view.insight>=3)$("detail").textContent+=" 翻过课表，这一学段还能安排 "+view.weeks+" 周。练习记录："+WORLD.skills.map((name,i)=>name+" "+view.level(i)).join("、")+"。";
    if(s.stage===2 && view.ledger.unlocked){renderLedger($("changes"),view.ledger);$("changes").hidden=false;}
    if(view.estimate){renderEstimateCard($("changes"),view.estimate,view.insight);$("changes").hidden=false;}
    const row=document.createElement("div");row.className="combo";
    const label=document.createElement("label"),target=document.createElement("select");
    label.textContent=learningText.planFocus;label.append(target);row.append(label);
    WORLD.skills.forEach((name,i)=>target.add(new Option(name,"study:"+i)));
    interests.forEach((h,i)=>{if(canHobby(state,i) && s.hobbies[i]<balance.hobbyCap)target.add(new Option(h.name,"hobby:"+i));});
    const focus=state.focus;
    target.value=focus?focus.type+":"+focus.index:"study:"+state.talent;
    const planLabel=(state.planCount||0)>=1?"再花一周排一版更细的计划":"花些时间排好计划";
    button(row,planLabel,()=>{
      const [type,index]=target.value.split(":");
      sendAction("plan",Number(index),type);
    },{hint:optionWhisper(state,view,"planAction")});
    $("options").append(row);return;
  }
  const campusVoice=[view.tensionVoice,view.aversionVoice,lastLine].filter(Boolean).join(" ");
  const campusTitle=stage.name==="小学"?"放学铃响了":stage.name==="初中"?"下节课之前":view.finalSprint?"最后倒计时 · 晚自习的灯":view.gradeLabel+" · 晚自习前的窗边";
  scene(campusTitle,stage.story,campusVoice);
  $("detail").textContent=view.stageBanner || "";
  if(view.rank){renderRankCard($("changes"),view.rank,view.insight);$("changes").hidden=false;}
  if(s.stage===2 && view.ledger.unlocked){renderLedger($("changes"),view.ledger);$("changes").hidden=false;}
  if(view.estimate){renderEstimateCard($("changes"),view.estimate,view.insight);$("changes").hidden=false;}
  const primary=primaryChoiceCue(state,view);
  choice(rooms?.class.entry??"去书桌写作业",()=>go("class"),{hint:primary?.studyHint});
  if(view.playMode==="banned"){
    choice("熬夜偷偷玩（高三禁止娱乐）",()=>{},{hint:uiText.noPlayHigh,disabled:true});
    choice("在学校偷玩手机（高三禁止娱乐）",()=>{},{hint:uiText.noPlayHigh,disabled:true});
  }else if(view.playMode==="sneak"){
    choice("熬夜偷偷玩",()=>sendAction("play",undefined,"sneakNight"),{hint:optionWhisper(state,view,"play")});
    choice("在学校偷玩手机",()=>sendAction("play",undefined,"schoolPhone"),{hint:optionWhisper(state,view,"play")});
  }else{
    const mood=optionWhisper(state,view,"play");
    choice("回家玩",()=>go("playHome"),{hint:mood || primary?.homeHint});
    const outBtn=choice("出门玩",()=>go("playOut"),{hint:mood || primary?.outHint});
    if(primary)outBtn.classList.add("primary-play-invitation");
  }
  choice(rooms?.yard.entry??"去兴趣活动室",()=>go("yard"));
  choice(rooms?.observatory.entry??"去观星社",()=>go("observatory"));
  choice(rooms?.plan.entry??"看看明天怎么过",()=>go("plan"),{hint:optionWhisper(state,view,"planEntry")});
}

// 静态矢量底图：远景、光影与各场景前景分别绘制。
const motifs={
 origin:'<path d="M250 185V45h145v140" opacity=".45"/><path d="M250 185 395 145v40z" fill="#ffdfae" opacity=".18" stroke="none"/><rect x="315" y="96" width="68" height="72" rx="12"/><path d="M333 96v-12a16 16 0 0 1 32 0v12M315 124h68M349 124v14"/>',
 playground:'<ellipse cx="380" cy="158" rx="150" ry="38" opacity=".75"/><ellipse cx="380" cy="158" rx="115" ry="26" opacity=".5"/><path d="M245 150h270M380 124v66M200 160v-44h44v42M505 162v-36m0-12a12 12 0 1 0 0.1 0"/>',
 hall:'<path d="M120 34h460L475 132H225zM120 194l105-62h250l105 62M185 55v112m55-96v72m220-72v72m55-88v112"/>',
 window:'<path d="M255 24h190v126H255zM350 24v126m-95-64h190M215 164h270"/><circle cx="404" cy="56" r="14" fill="#ffdfae" opacity=".55" stroke="none"/><circle cx="305" cy="48" r="2.5" fill="#fff" stroke="none"/><circle cx="324" cy="64" r="2" fill="#fff" stroke="none"/><circle cx="378" cy="40" r="2" fill="#fff" stroke="none"/>',
 desk:'<path d="M210 154h280m-248 0v40m216-40v40M295 138l45-18 45 18 45-18 28 18-73 14zM246 138l18-68 42-12m-16 22 28-10-18-18z"/><ellipse cx="348" cy="138" rx="68" ry="18" fill="#ffdfae" opacity=".12" stroke="none"/>',
 copy:'<rect x="225" y="66" width="96" height="106" rx="6"/><path d="M244 92h58m-58 20h48m-48 20h54"/><rect x="378" y="66" width="96" height="106" rx="6"/><path d="M397 92h58m-58 20h44m-44 20h34M334 114h32m-10-10 10 10-10 10"/>',
 palette:'<ellipse cx="356" cy="116" rx="88" ry="46"/><circle cx="306" cy="110" r="8"/><circle cx="336" cy="92" r="8"/><circle cx="372" cy="92" r="8"/><circle cx="402" cy="108" r="7"/><path d="m358 142 106-94"/>',
 screen:'<rect x="268" y="46" width="166" height="98" rx="8"/><path d="M254 156h194l16 10H238zM328 82l-15 14 15 13m42-27 15 14-15 13m-13-33-14 42"/>',
 notes:'<path d="M195 130q155-58 310-14m-310 28q155-58 310-14m-310 28q155-58 310-14M320 126V54l74-14v72"/><ellipse cx="308" cy="128" rx="13" ry="8"/><ellipse cx="382" cy="114" rx="13" ry="8"/>',
 scope:'<path d="m268 102 138-60 12 22-136 60zM344 100v28l-54 54m54-54 46 54m-46-54v56"/><circle cx="452" cy="36" r="10" fill="#ffdfae" opacity=".6" stroke="none"/><circle cx="490" cy="64" r="3" fill="#fff" stroke="none"/><circle cx="240" cy="52" r="2.5" fill="#fff" stroke="none"/>',
 paper:'<path d="m278 48 152 12-10 112-152-14zM296 82l88 7m-90 18 70 6m-72 18 56 5m28-4 62-74 10 8-60 74z"/>',
 exam:'<path d="M205 114h96v42m-87-42v42m130-42h96v42m-87-42v42M270 164h112v30m-102-30v30"/><circle cx="350" cy="56" r="22"/><path d="M350 40v16l12 6"/>',
 folder:'<path d="M254 84V64h72l22 20h102v76H254zM253 160l24-60h186l-18 60z"/><path d="m318 90 6-46 78 7-4 40"/>',
 board:'<rect x="235" y="44" width="194" height="98" rx="4"/><path d="M266 78h66m-66 22h94m10 26 36-46"/><circle cx="454" cy="102" r="16"/><path d="M454 119v52m0-40-44-15"/>',
 clock:'<circle cx="350" cy="96" r="56"/><path d="M350 54v42l32 22m-44-90h24m-12 0v12M246 164h208"/>',
 book:'<path d="M245 62q52-12 105 15 50-28 105-15v94q-55-10-105 14-54-25-105-10zM350 78v88"/>'
};
function renderSceneImage(view){
 const entry=state.school.journal.at(-1),out=locationName==="outcome"?(lastOutcome?.outcome || entry?.outcome):null;
 const campus=["primary","middle","high"][state.school.stage]||"graduate";
 const key=out?.sceneKey||(state.pendingStudyWeek?"desk":!view.origin?"origin":!view.stage?"graduate":view.examDue||locationName==="reflection"||locationName==="exam"?"exam":view.discovery?campus:({class:"desk",playHome:"code",playOut:"play",yard:"yard",observatory:"observatory",plan:"plan"}[locationName]||campus));
 const slot=sceneArt[key]||sceneArt.primary;
 const useBackdrop=locationName==="campus" && !out && !view.discovery && !view.examDue;
 const path=out?.art||(!out && (view.discovery?.art || (locationName==="observatory" && view.event?.art)))||slot.art||(useBackdrop?state.backdrop:"");
 const stars='<circle cx="88" cy="36" r="1.6" fill="#fff" opacity=".6"/><circle cx="142" cy="68" r="1.2" fill="#fff" opacity=".45"/><circle cx="545" cy="42" r="1.8" fill="#fff" opacity=".55"/><circle cx="612" cy="74" r="1.3" fill="#fff" opacity=".4"/><circle cx="478" cy="28" r="1.2" fill="#fff" opacity=".5"/>';
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 220"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+slot.color+'"/><stop offset="1" stop-color="#1c243d"/></linearGradient><radialGradient id="glow" cx="24%" cy="24%" r="36%"><stop stop-color="#ffe7bc" stop-opacity=".35"/><stop offset="1" stop-color="#ffe7bc" stop-opacity="0"/></radialGradient></defs><rect width="700" height="220" fill="url(#g)"/><rect width="700" height="220" fill="url(#glow)"/>'+stars+'<circle cx="165" cy="52" r="24" fill="#ffdfae" opacity=".72"/><path d="M0 166Q165 104 325 156T700 120V220H0Z" fill="#232942" opacity=".48"/><path d="M0 186Q220 144 430 176T700 156V220H0Z" fill="#171d32" opacity=".65"/><g stroke="#f5e3c6" fill="none" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">'+motifs[slot.motif]+'</g></svg>';
 const image=$("sceneImage"),fallback="data:image/svg+xml,"+encodeURIComponent(svg);
 image.onerror=()=>{image.onerror=null;image.src=fallback;};image.src=path||fallback;
}
