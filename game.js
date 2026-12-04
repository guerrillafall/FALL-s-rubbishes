"use strict";
const $ = id => document.getElementById(id);
const key = "xingye.learning.life.v1";
let state = newLife();
try {state = loadLife(JSON.parse(localStorage.getItem(key)));} catch {}
let locationName="campus", lastLine="", lastOutcome=null, examSession=null, selectedAid=0, selectedTeach=0, selectedSubject=null;
function sendAction(type,index,id,extra={}) {
  const result=applyAction(state,{type,index,id,...extra});
  if(!result.ok){$("voice").textContent=result.reason;return;}
  try {
    persist(result.state);
    lastLine=result.event.description || "";
    lastOutcome=result.event.outcome ? result.event : null;
    if(type==="exam" || type==="quit" || type==="restart")examSession=null;
    selectedSubject=null;
    locationName=type==="exam"?"reflection":result.event.outcome?"outcome":"campus";
    selectedAid=0;
    render();
  } catch(error){alert(error.message);}
}
function startExam() {
  const paper=buildExamPaper(state);
  if(!paper)return;
  examSession={paper,step:0,answers:[]};
  locationName="exam";
  render();
}
function persist(next) {
  try { localStorage.setItem(key,JSON.stringify(next)); }
  catch { throw new Error("存档空间不可用。请允许浏览器保存本地数据，或使用更小的图片。"); }
  state = next;
}
function characterArt(character) {
  if (character.art) return character.art;
  const canvas = document.createElement("canvas");
  canvas.width = 20; canvas.height = 21;
  const ctx = canvas.getContext("2d");
  const colors = {h:character.hair,s:character.shadow,r:character.ribbon,f:"#ffe2d3",e:"#45334b",w:"#ffffff",p:"#efacaa"};
  const rows = [
    "          hh        ","         hh         ","    rr hhhhhhh rr   ",
    "   rrrhhhhhhhhhrrr  ","   rshhhhhhhhhhhhr  ","   shhhhhhhhhhhhhs  ",
    "   shhhhhhhhhhhhhs  ","  shhhhhhhhhhffhhhs ","  shhffhhffhffffhhs ",
    "  shfffefffffefffhs ","  shffweffffwefffhs ","  shfffefffffefffhs ",
    "  shppffffffffppfhs ","  shsfffffpffffshhs ","  shhsffffffffshhhs ",
    " shhhsrrsfffsrrshhhs"," shhhssrrwwrrsshhhhs"," shhsswrrrrrrwsshhhs",
    "  hsswwwwrrwwwwssh  ","   swwwswwwwswwws   ","   swwwswwwwswwws   "
  ];
  rows.forEach((row,y)=>[...row].forEach((pixel,x)=>{
    if (colors[pixel]) {ctx.fillStyle = colors[pixel]; ctx.fillRect(x,y,1,1);}
  }));
  return canvas.toDataURL();
}
const portraits = WORLD.characters.map(characterArt);
function render() {
  document.body.dataset.theme=state.theme;
  const sky=document.querySelector(".sky");
  sky.classList.toggle("custom-art",Boolean(state.backdrop));
  sky.style.backgroundImage=state.backdrop?'url("'+state.backdrop+'")':"";
  $("avatar").src=state.portrait || portraits[state.character];
  $("avatar").style.imageRendering=state.portrait || WORLD.characters[state.character].art?"auto":"pixelated";
  $("person").textContent=state.name;
  const view=inspectLife(state);
  renderSchool(view);renderSceneImage(view);
}
WORLD.skills.forEach((name,i)=>{
  for(const id of ["talent","customSkill"])$(id).add(new Option(name,i));
});
WORLD.characters.forEach((character,i) => $("character").add(new Option(character.name,i)));
$("character").onchange = () => {
  const character = WORLD.characters[Number($("character").value)];
  $("nameField").value = character.name; $("talent").value = character.talent;
};
$("journal").onclick=()=>{renderNotebook();$("notebook").showModal();};
$("closeBook").onclick=()=>$("notebook").close();
$("back").onclick=()=>go("campus");
$("quit").onclick=()=>{
  if(confirm("要退出当前这一局，回到开局界面吗？（角色与自定义事件会保留）"))sendAction("quit");
};
$("edit").onclick = () => {
  $("form").reset(); $("character").value = state.character; $("nameField").value = state.name; $("talent").value = state.talent;
  $("theme").value = state.theme; $("wheelchair").checked = Boolean(state.wheelchair); $("error").textContent = ""; $("settings").showModal();
};
$("cancel").onclick = () => $("settings").close();
async function artwork(file,previous,maxSize) {
  if (!file) return previous;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1,maxSize/Math.max(bitmap.width,bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1,Math.round(bitmap.width*scale)); canvas.height = Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height); bitmap.close();
  return canvas.toDataURL("image/webp",0.82);
}
$("form").onsubmit = async e => {
  e.preventDefault();
  const save = e.submitter; if (save) save.disabled = true;
  try {
    const next = structuredClone(state), clear = $("clearArt").checked;
    next.name = $("nameField").value.trim();
    if (!next.name) throw Error("请填写人物姓名。");
    next.talent = Number($("talent").value); next.theme = $("theme").value;
    next.character = Number($("character").value);
    const wantWheelchair = Boolean($("wheelchair").checked);
    if (wantWheelchair && !state.wheelchair) {
      next.wheelchairUsed = true;
      if (!state.wheelchairUsed) next.credits = Math.max(next.credits || 0, balance.startCredits);
    }
    next.wheelchair = wantWheelchair;
    next.portrait = await artwork($("portrait").files[0],clear || next.character !== state.character ? "" : state.portrait,256);
    next.backdrop = await artwork($("backdrop").files[0],clear ? "" : state.backdrop,1400);
    const title = $("customTitle").value.trim(), story = $("customStory").value.trim();
    if (title || story) {
      if (!title || !story) throw Error("自定义事件需要填写事件名和情境。");
      next.extras.push({title,story,art:"",minStage:0,skill:Number($("customSkill").value),limit:Number($("customLimit").value),reward:title+"纪念卡"});
    }
    persist(next); render(); $("settings").close();
  } catch (error) { $("error").textContent = error.message || "图片读取失败，请换一张图片。"; }
  finally { if (save) save.disabled = false; }
};
render();
