function recordMemory(next,description,{kind="other",subject="",feedback=[],retrospect=""}={}) {
  next.school.journal.push({stage:next.school.stage,slot:next.school.used+1,kind,subject,description,feedback,retrospect});
}
function examAssessment(exam,previous) {
  const score=exam.score, max=exam.max ?? 750, ratio=score/max;
  const grade=max===750
    ?(score>=640?"perfect":score>=600?"excellent":score>=490?"pass":"low")
    :(ratio>=1?"perfect":ratio>=learning.excellent?"excellent":ratio>=learning.pass?"pass":"low");
  return {grade,improved:Boolean(previous && ratio>(previous.score/(previous.max ?? 750))),status:exam.status || "normal"};
}
function stageReflection(save,stageIndex,exam) {
  const entries=save.school.journal.filter(entry=>entry.stage===stageIndex);
  const context={
    stage:stageIndex,exam,entries,prevScore:save.school.exams[stageIndex-1]?.score ?? 0,
    complete:entries.length===stages[stageIndex].slots && entries.every(e=>e.kind!=="legacy"),
    count:kind=>entries.filter(e=>e.kind===kind).length,
    frequent(kind) {
      const tally=new Map();
      for(const e of entries.filter(e=>e.kind===kind)) tally.set(e.subject,(tally.get(e.subject)||0)+1);
      return [...tally].sort((a,b)=>b[1]-a[1])[0]?.[0] || "";
    }
  };
  function choose(rules) {
    const line=rules.find(rule=>!rule.when || rule.when(context)).text;
    if(typeof line==="function")return line(context);
    return Array.isArray(line)?line[stageIndex]:line;
  }
  return {stage:stageIndex,author:save.name,glad:choose(memoryRules.glad),regret:choose(memoryRules.regret),
    assessment:examAssessment(exam,save.school.exams[stageIndex-1])};
}
function restoreMemories(save) {
  const school=save.school;
  if(!school.journal) {
    school.journal=[];
    for(const line of [...save.log].reverse()) {
      const match=line.match(/^(.+?) · 第 (\d+) (?:时段|周)　(.*)$/s);
      if(!match)continue;
      let stage=stages.findIndex(s=>s.name===match[1]);
      if(stage<0)stage=["小学","初中","高中"].indexOf(match[1]);
      if(stage>=0)school.journal.push({stage,slot:Number(match[2]),kind:"legacy",subject:"",description:match[3]});
    }
  }
  school.reflections??=[];
  school.exams.forEach((exam,i)=>{
    const reflection=school.reflections.find(r=>r.stage===i);
    if(reflection)reflection.assessment??=examAssessment(exam,school.exams[i-1]);
    else school.reflections.push(stageReflection(save,i,exam));
  });
}
