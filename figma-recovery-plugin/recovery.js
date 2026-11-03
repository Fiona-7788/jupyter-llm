// Unified AI-first storyboard runner for the Figma Desktop development plugin.
// It preserves existing work and replaces only its own generated storyboard sections.

async function getExperimentPage() {
  let page = figma.root.children.find(
    (node) => node.type === "PAGE" && node.name === "AI-first / Experiment"
  );
  if (!page) {
    page = figma.createPage();
    page.name = "AI-first / Experiment";
  }
  await page.loadAsync();
  await figma.setCurrentPageAsync(page);
  return page;
}

async function recoverPeapod() {

const page = await getExperimentPage();
await figma.setCurrentPageAsync(page);
for (const n of [...page.children]) {
  if (n.name.startsWith("AI-first / Peapod Storyboard ") || n.name.startsWith("AI-first / Set 03 — Peapod / Storyboard ")) n.remove();
}
await Promise.all([
  figma.loadFontAsync({family:"Inter",style:"Regular"}),
  figma.loadFontAsync({family:"Inter",style:"Medium"}),
  figma.loadFontAsync({family:"Inter",style:"Semi Bold"})
]);

const ids = [], sectionIds = [], stateIds = [];
const C = {
  white:{r:1,g:1,b:1}, ink:{r:.12,g:.15,b:.10}, muted:{r:.40,g:.44,b:.36},
  border:{r:.86,g:.89,b:.82}, rail:{r:.97,g:.98,b:.95}, pale:{r:.918,g:.953,b:.839},
  green:{r:.404,g:.627,b:.071}, dark:{r:.267,g:.427,b:.031},
  brown:{r:.408,g:.318,b:.188}, warm:{r:.973,g:.958,b:.925}
};
const solid = (color,opacity) => ({type:"SOLID",color,...(opacity===undefined?{}:{opacity})});
const add = (p,n,x,y) => { p.appendChild(n); n.x=x; n.y=y; ids.push(n.id); return n; };
const rect = (p,x,y,w,h,color,r,name) => { const n=figma.createRectangle(); n.name=name||"Shape"; n.resize(w,h); n.fills=[solid(color)]; if(r!==undefined)n.cornerRadius=r; return add(p,n,x,y); };
const txt = (p,s,x,y,w,h,size,color,style,name) => { const n=figma.createText(); n.name=name||"Text"; n.fontName={family:"Inter",style:style||"Regular"}; n.fontSize=size; n.characters=s; n.resize(w,h); n.textAutoResize="HEIGHT"; n.fills=[solid(color||C.ink)]; n.textAlignVertical="CENTER"; return add(p,n,x,y); };
const line = (p,x,y,w,name) => rect(p,x,y,w,1,C.border,0,name||"Divider");
const dot = (p,x,y,color,name) => { const n=figma.createEllipse(); n.name=name||"Status dot"; n.resize(8,8); n.fills=[solid(color)]; return add(p,n,x,y); };
const pill = (p,s,x,y,w,bg,fg,name) => { rect(p,x,y,w,22,bg,11,name||"Pill"); txt(p,s,x+8,y+2,w-16,18,10,fg||C.ink,"Medium",(name||"Pill")+" label"); };
const card = (p,x,y,w,h,accent,name) => { const n=rect(p,x,y,w,h,C.white,10,name||"Card"); n.strokes=[solid(C.border)]; n.strokeWeight=1; rect(p,x,y,5,h,accent,3,(name||"Card")+" status"); return n; };

const stateNames=["01 · Notebook entry","02 · Intent stated","03 · Plan reviewed","04 · Execution approved","05 · Result inspected"];
const variants=[
  {title:"Inline companion",hyp:"AI guidance lives beside the cell where intent starts."},
  {title:"Sidecar copilot",hyp:"A persistent sidecar keeps planning visible without changing notebook flow."},
  {title:"Intent command bar",hyp:"A natural-language Global Cell becomes the notebook’s command surface."},
  {title:"Evidence and trace",hyp:"Freshness, outputs, and trace make AI execution inspectable."}
];
const maxBottom=Math.max(0,...page.children.map(n=>n.y+n.height));
const baseY=maxBottom+220, sectionW=3705, sectionH=620, frameW=685, frameH=492;

function sidebar(f,active){
  rect(f,0,0,128,frameH,C.rail,0,"Sidebar");
  const e=figma.createEllipse(); e.name="Peapod mark"; e.resize(36,36); e.fills=[solid(C.pale)]; e.strokes=[solid(C.green)]; e.strokeWeight=1.5; add(f,e,18,16);
  txt(f,"P",28,21,16,18,14,C.green,"Semi Bold","Peapod mark letter");
  txt(f,"PEAPOD",18,62,92,18,10,C.dark,"Semi Bold","Product wordmark");
  txt(f,"NOTEBOOKS",18,98,94,16,9,C.muted,"Semi Bold","Notebook section label");
  ["retention","churn signals","launch notes"].forEach((s,i)=>{const y=124+i*31;if(i===active)rect(f,12,y-4,104,25,C.pale,7,"Active notebook");dot(f,20,y+5,i===active?C.green:C.border,"Notebook dot");txt(f,s,32,y,76,18,10,i===active?C.dark:C.muted,i===active?"Medium":"Regular","Notebook item");});
  line(f,16,238,96,"Sidebar divider"); txt(f,"+  New Pod",18,258,96,20,10,C.green,"Medium","New pod action"); txt(f,"Clear all",18,288,96,18,10,C.muted,"Regular","Clear all action"); txt(f,"Export",18,319,96,18,10,C.muted,"Regular","Session export action");
}
function globalCell(f,variant,stage){
  const x=148,y=18,w=517; txt(f,"GLOBAL CELL",x,y,w,16,9,C.muted,"Semi Bold","Global cell label");
  card(f,x,y+20,w,58,C.green,"Global Cell"); txt(f,stage>=1?"Intent: explore retention drivers":"# shared context",x+18,y+31,w-120,20,12,C.ink,"Medium","Global cell content");
  pill(f,stage>=1?"READY":"EDIT",x+w-78,y+38,60,stage>=1?C.pale:C.rail,stage>=1?C.dark:C.muted,"Global cell state");
  if(variant===2&&stage>=1){rect(f,x+16,y+82,w-32,32,C.pale,6,"Intent command bar");txt(f,"⌘  Ask Peapod to compare cohorts and explain the drop",x+28,y+88,w-56,18,10,C.dark,"Medium","Intent command text");}
}
function pod(f,variant,stage){
  const x=148,y=variant===2&&stage>=1?146:108,w=517,h=variant===2&&stage>=1?260:292; card(f,x,y,w,h,C.green,"Exploration pod");
  txt(f,"retention analysis",x+18,y+14,230,22,14,C.ink,"Semi Bold","Pod title");
  pill(f,stage>=3?"UP TO DATE":"OUT OF DATE",x+284,y+14,98,stage>=3?C.pale:C.warm,stage>=3?C.dark:C.brown,"Pod freshness");
  rect(f,x+392,y+10,42,27,C.green,7,"Active v1 tab"); txt(f,"v1",x+402,y+17,28,18,10,C.white,"Medium","Active variant tab"); txt(f,"v2",x+442,y+17,28,18,10,C.muted,"Medium","Inactive variant tab");
  line(f,x+18,y+48,w-36,"Pod divider"); txt(f,"In",x+18,y+62,36,16,10,C.muted,"Semi Bold","In label");
  const imp=rect(f,x+18,y+82,220,70,C.rail,7,"Import editor"); imp.strokes=[solid(C.border)]; imp.strokeWeight=1; txt(f,"# cohort = returning_users",x+30,y+96,196,18,10,C.muted,"Regular","Import code"); txt(f,"df = load_dataset()",x+30,y+120,196,18,10,C.ink,"Regular","Import code");
  txt(f,"Out",x+256,y+62,36,16,10,C.muted,"Semi Bold","Out label"); const out=rect(f,x+256,y+82,243,70,stage>=3?C.pale:C.warm,7,"Export output"); out.strokes=[solid(stage>=3?C.green:C.brown)]; out.strokeWeight=1; txt(f,stage>=4?"0.84 lift · 3 cohorts":"waiting for run",x+270,y+98,210,18,10,stage>=4?C.dark:C.brown,"Medium","Output summary"); txt(f,stage>=4?"trace available":"depends on In",x+270,y+122,210,18,10,C.muted,"Regular","Output detail");
  txt(f,"Code cell 01",x+18,y+174,90,16,10,C.muted,"Semi Bold","Code cell label"); const code=rect(f,x+18,y+194,481,46,C.white,6,"Code cell"); code.strokes=[solid(C.border)]; code.strokeWeight=1; dot(f,x+30,y+213,C.green,"Run status dot"); txt(f,"model.fit(df)  →  explain(result)",x+46,y+206,310,20,11,C.ink,"Regular","Code cell content"); txt(f,"▶",x+458,y+207,22,18,11,C.green,"Medium","Run cell action");
  if(variant===0&&stage>=1){rect(f,x+330,y+198,142,30,C.pale,15,"Inline companion chip");txt(f,"Ask Peapod  ↗",x+347,y+205,108,17,10,C.dark,"Medium","Inline companion chip label");}
  if(variant===1&&stage>=1){const s=rect(f,x+352,y+160,147,80,C.pale,8,"Sidecar copilot");s.strokes=[solid(C.green)];s.strokeWeight=1;txt(f,"PEAPOD",x+364,y+170,70,14,9,C.dark,"Semi Bold","Sidecar label");txt(f,stage>=2?"Plan ready":"Suggest next step",x+364,y+190,120,18,10,C.ink,"Medium","Sidecar state");txt(f,stage>=3?"✓ 2 checks passed":"Review assumptions",x+364,y+214,120,16,9,C.muted,"Regular","Sidecar detail");}
  if(variant===3&&stage>=2){rect(f,x+18,y+250,481,30,stage>=4?C.pale:C.warm,6,"Evidence trace");txt(f,stage>=4?"✓ 3 evidence links   ·   run #04   ·   source: retention.csv":"Trace will appear after approval",x+30,y+256,455,18,9,stage>=4?C.dark:C.brown,"Medium","Evidence trace text");}
  const ay=y+h-34; pill(f,"RESET + IMPORT",x+18,ay,112,C.rail,C.muted,"Reset import action"); pill(f,stage>=3?"RUN POD + EXPORT":"REVIEW PLAN",x+142,ay,136,stage>=3?C.green:C.dark,C.white,"Primary pod action"); pill(f,"⋯",x+w-52,ay,34,C.rail,C.muted,"Pod menu");
}
function annotation(f,stage){
  const labels=[["Capture the notebook moment","A user opens a pod and sees the familiar Global Cell plus a runnable code cell."],["Make intent legible","The user states the goal; Peapod keeps the request close to the work surface."],["Review before running","The AI surfaces assumptions, dependencies, and a compact next-step plan."],["Approve the run","The user commits through existing pod actions and freshness cues."],["Inspect the result","Output is paired with status, evidence, and a trace the user can follow."]];
  const y=434; rect(f,148,y,517,stage===0?54:34,C.rail,7,"Storyboard annotation"); txt(f,labels[stage][0],162,y+6,280,16,10,C.dark,"Semi Bold","State annotation title"); txt(f,labels[stage][1],162,y+23,485,stage===0?28:16,9,C.muted,"Regular","State annotation body");
}
for(let i=0;i<variants.length;i++){
  const v=variants[i], section=figma.createSection();
  section.name="AI-first / Set 03 — Peapod / Storyboard "+String(i+1).padStart(2,"0")+" — "+v.title; section.resize(sectionW,sectionH); section.x=80; section.y=baseY+i*700; ids.push(section.id); sectionIds.push(section.id);
  rect(section,0,0,sectionW,sectionH,C.rail,16,"Storyboard background"); txt(section,"Peapod UI / "+v.title,24,18,360,24,16,C.dark,"Semi Bold","Storyboard title"); txt(section,v.hyp,24,46,850,18,10,C.muted,"Regular","Storyboard hypothesis");
  const frames=[];
  for(let j=0;j<stateNames.length;j++){const f=figma.createFrame();f.name=stateNames[j];f.resize(frameW,frameH);add(section,f,40+j*(frameW+40),92);f.fills=[solid(C.white)];f.strokes=[solid(C.border)];f.strokeWeight=1;f.cornerRadius=14;sidebar(f,i===1?1:0);txt(f,stateNames[j],148,2,360,18,10,C.muted,"Semi Bold","State label");globalCell(f,i,j);pod(f,i,j);annotation(f,j);frames.push(f);}
  stateIds.push(frames.map(f=>f.id));
  for(let j=0;j<frames.length-1;j++)await frames[j].setReactionsAsync([{trigger:{type:"ON_CLICK"},actions:[{type:"NODE",destinationId:frames[j+1].id,navigation:"NAVIGATE",transition:{type:"DISSOLVE",easing:{type:"EASE_IN_AND_OUT"},duration:.2},preserveScrollPosition:false}]}]);
}
return {pageId:page.id,pageUrl:"https://www.figma.com/file/357Y0WUVNN31YYPxmJPc0p/Gerald-Trotman-s-team-library?node-id=3317-243",createdNodeIds:ids,storyboardSectionIds:sectionIds,storyboardStateFrameIds:stateIds,sectionCount:sectionIds.length,stateCount:stateIds.flat().length,reactionCount:16,baseY};

}

async function recoverJupyter() {

const page = await getExperimentPage();
await figma.setCurrentPageAsync(page);
for (const n of [...page.children]) if (n.name.startsWith("AI-first / Jupyter Storyboard ") || n.name.startsWith("AI-first / Set 04 — Jupyter / Storyboard ")) n.remove();
await Promise.all([
  figma.loadFontAsync({family:"Inter",style:"Regular"}),
  figma.loadFontAsync({family:"Inter",style:"Medium"}),
  figma.loadFontAsync({family:"Inter",style:"Semi Bold"})
]);

const createdNodeIds=[], sectionIds=[], stateIds=[];
const C={
  white:{r:1,g:1,b:1}, ink:{r:.16,g:.17,b:.20}, muted:{r:.40,g:.43,b:.48},
  bg:{r:.98,g:.985,b:.99}, rail:{r:.965,g:.972,b:.982}, border:{r:.84,g:.87,b:.91},
  blue:{r:.18,g:.43,b:.62}, bluePale:{r:.91,g:.95,b:.98}, purple:{r:.43,g:.38,b:.71},
  purplePale:{r:.95,g:.94,b:.99}, green:{r:.22,g:.55,b:.40}, greenPale:{r:.91,g:.97,b:.94},
  amber:{r:.76,g:.53,b:.10}, amberPale:{r:.99,g:.96,b:.88}, red:{r:.74,g:.30,b:.29}
};
const solid=(color,opacity)=>({type:"SOLID",color,...(opacity===undefined?{}:{opacity})});
const add=(p,n,x,y)=>{p.appendChild(n);n.x=x;n.y=y;createdNodeIds.push(n.id);return n};
const rect=(p,x,y,w,h,c,r,name)=>{const n=figma.createRectangle();n.name=name||"Shape";n.resize(w,h);n.fills=[solid(c)];if(r!==undefined)n.cornerRadius=r;return add(p,n,x,y)};
const txt=(p,s,x,y,w,h,size,c,style,name)=>{const n=figma.createText();n.name=name||"Text";n.fontName={family:"Inter",style:style||"Regular"};n.fontSize=size;n.characters=s;n.resize(w,h);n.textAutoResize="HEIGHT";n.fills=[solid(c||C.ink)];n.textAlignVertical="CENTER";return add(p,n,x,y)};
const line=(p,x,y,w,name)=>rect(p,x,y,w,1,C.border,0,name||"Divider");
const pill=(p,s,x,y,w,bg,fg,name)=>{rect(p,x,y,w,22,bg,11,name||"Pill");txt(p,s,x+8,y+2,w-16,18,9,fg,"Medium",(name||"Pill")+" label")};
const dot=(p,x,y,c,name)=>{const n=figma.createEllipse();n.name=name||"Dot";n.resize(8,8);n.fills=[solid(c)];return add(p,n,x,y)};
const frameW=685,frameH=492,stateNames=["01 · Notebook entry","02 · Intent stated","03 · Plan reviewed","04 · Execution approved","05 · Result inspected"];
const variants=[
 {title:"Cell magic / %%ai",hyp:"Make the LLM available through the notebook-native magic users already understand."},
 {title:"Notebook widget / plan surface",hyp:"Use the existing ipywidgets control surface for a visible, explicit plan-first flow."},
 {title:"Cell companion / context action",hyp:"Keep the LLM next to the active code cell so context and output remain together."},
 {title:"Server extension / kernel trace",hyp:"Expose the LLM as a Jupyter Server extension with session and kernel-aware status."}
];
const maxBottom=Math.max(0,...page.children.map(n=>n.y+n.height)),baseY=maxBottom+220,sectionW=3705,sectionH=620;

function topbar(f,variant,stage){
  rect(f,0,0,frameW,42,C.rail,0,"Jupyter top bar");
  txt(f,"Jupyter",16,10,68,20,13,C.blue,"Semi Bold","Jupyter wordmark");
  txt(f,"customer_retention.ipynb",96,11,210,18,11,C.ink,"Medium","Notebook title");
  line(f,314,9,1,"Top bar divider");
  txt(f,"Python 3 (ipykernel)",332,11,142,18,10,C.muted,"Regular","Kernel name");
  dot(f,494,17,stage>=3?C.green:C.amber,"Kernel status dot");
  txt(f,stage>=3?"Idle":"Busy",507,11,34,18,10,stage>=3?C.green:C.amber,"Medium","Kernel status");
  pill(f,variant===3?"/ai/plan":"AI ready",588,10,80,variant===3?C.purplePale:C.bluePale,variant===3?C.purple:C.blue,"AI status");
}
function rail(f,active){
  rect(f,0,42,128,frameH-42,C.rail,0,"Notebook rail");
  txt(f,"FILES",16,60,92,16,9,C.muted,"Semi Bold","Files label");
  txt(f,"▾  workspace",16,84,100,18,10,C.ink,"Medium","Workspace folder");
  if(active===3){dot(f,20,114,C.purple,"Extension dot");txt(f,"AI extension",32,108,84,18,10,C.purple,"Medium","AI extension item");}
  dot(f,20,145,C.blue,"Notebook dot");txt(f,"customer_retention",32,139,88,28,10,C.blue,"Medium","Notebook file");
  txt(f,"data",32,178,80,18,10,C.muted,"Regular","Data folder");
  txt(f,"README.md",32,207,80,18,10,C.muted,"Regular","Readme file");
  line(f,16,244,96,"Rail divider");
  txt(f,"RUNNING",16,260,92,16,9,C.muted,"Semi Bold","Running label");
  dot(f,20,286,C.green,"Running kernel dot");txt(f,"Python 3",32,280,84,18,10,C.green,"Medium","Running kernel");
  txt(f,"Sessions",16,322,92,18,10,C.muted,"Regular","Sessions item");
}
function cell(f,x,y,w,h,kind,body,active){
  const c=rect(f,x,y,w,h,C.white,8,"Notebook cell");c.strokes=[solid(active?C.blue:C.border)];c.strokeWeight=active?1.5:1;
  rect(f,x,y,42,h,active?C.bluePale:C.rail,8,"Cell prompt gutter");
  txt(f,kind,x+8,y+12,28,18,9,active?C.blue:C.muted,"Medium","Cell prompt");
  rect(f,x+56,y+12,w-72,h-34,C.bg,5,"Cell editor");
  txt(f,body,x+68,y+20,w-96,h-48,10,C.ink,"Regular","Cell source");
  return c;
}
function llmCard(f,x,y,w,h,stage,variant){
  const c=rect(f,x,y,w,h,C.purplePale,10,"LLM plan card");c.strokes=[solid(C.purple)];c.strokeWeight=1;
  txt(f,"LLM / PLAN",x+14,y+12,w-110,16,9,C.purple,"Semi Bold","LLM label");
  pill(f,stage>=3?"APPROVED":"DRAFT",x+w-82,y+10,68,stage>=3?C.greenPale:C.purplePale,stage>=3?C.green:C.purple,"Plan status");
  txt(f,stage===0?"Ask the notebook…":stage===1?"Show factors related to retention":"Compare candidate factors against retention",x+14,y+38,w-28,24,11,C.ink,"Medium","LLM request");
  line(f,x+14,y+70,w-28,"LLM divider");
  const steps=variant===3?["POST /ai/plan","kernel iopub context","record trace"]:["Inspect data","Compare factors","Explain result"];
  steps.forEach((s,i)=>{dot(f,x+16,y+88+i*22,i<stage?C.green:C.purple,"Plan step dot");txt(f,s,x+30,y+82+i*22,w-46,18,9,i<stage?C.ink:C.muted,i<stage?"Medium":"Regular","Plan step");});
  if(stage>=2) txt(f,"Assumptions + risks available",x+14,y+h-28,w-28,16,9,C.muted,"Regular","Plan metadata");
}
function output(f,x,y,w,h,stage,variant){
  const c=rect(f,x,y,w,h,C.white,8,"Notebook output");c.strokes=[solid(stage>=4?C.green:C.border)];c.strokeWeight=1;
  txt(f,"Out [  ]",x+12,y+10,52,18,9,C.muted,"Medium","Output prompt");
  txt(f,stage>=4?"Retention signal":"Output appears after approval",x+70,y+10,w-90,18,10,C.ink,"Medium","Output title");
  if(stage>=4){
    rect(f,x+72,y+42,12,44,C.blue,2,"Chart bar 1");rect(f,x+96,y+56,12,30,C.blue,2,"Chart bar 2");rect(f,x+120,y+66,12,20,C.blue,2,"Chart bar 3");
    line(f,x+58,y+88,w-78,"Chart baseline");
    txt(f,variant===3?"Trace: session → kernel → extension":"Strongest relationship: support contacts",x+154,y+46,w-168,18,9,C.ink,"Medium","Result summary");
    txt(f,"3 factors compared · uncertainty noted",x+154,y+70,w-168,16,9,C.muted,"Regular","Result detail");
  } else {
    txt(f,"[ result will render here ]",x+72,y+50,w-90,20,10,C.muted,"Regular","Pending output");
  }
}
function stateExtras(f,variant,stage){
  if(variant===0){
    if(stage===0) cell(f,148,78,500,92,"In [ ]:","import pandas as pd\nretention = load_data()",false);
    if(stage>=1) cell(f,148,78,500,92,"In [1]:","%%ai\nShow me which factors are most related to customer retention.",true);
    if(stage>=2) llmCard(f,148,184,500,142,stage,variant);
    if(stage>=3) pill(f,"Approve and run",148,342,116,C.blue,C.white,"Approve action");
    if(stage>=4) output(f,148,374,500,50,stage,variant);
  } else if(variant===1){
    cell(f,148,78,222,126,"In [1]:","import pandas as pd\nretention.head()",stage===0);
    const w=258,h=256; const c=rect(f,390,78,w,h,C.white,10,"ipywidgets AI surface");c.strokes=[solid(C.border)];c.strokeWeight=1;
    txt(f,"AI-first notebook",406,90,220,20,13,C.ink,"Semi Bold","Widget title");
    txt(f,"Describe the work, inspect the plan, then approve execution.",406,116,218,34,9,C.muted,"Regular","Widget description");
    rect(f,406,158,226,46,C.bg,6,"Widget textarea");txt(f,stage===0?"Request":"Show factors related to retention",418,168,202,26,9,C.ink,"Regular","Widget request");
    pill(f,"Detail: beginner",406,214,104,C.rail,C.muted,"Detail dropdown");
    pill(f,"Propose a plan",406,246,108,C.blue,C.white,"Propose plan button");
    pill(f,stage>=3?"Approved":"Approve and run",520,246,112,stage>=3?C.green:C.purple, C.white,"Approve button");
    if(stage>=2) llmCard(f,148,220,222,150,stage,variant); else output(f,148,220,222,88,stage,variant);
    if(stage>=4) output(f,390,348,258,48,stage,variant);
  } else if(variant===2){
    cell(f,148,78,500,132,"In [3]:","factors = compare_features(retention)\nplot(factors)",true);
    rect(f,474,91,158,28,C.purplePale,14,"Context action");txt(f,"Ask LLM about cell",488,97,130,16,9,C.purple,"Medium","Context action label");
    if(stage>=1) llmCard(f,148,226,500,142,stage,variant);
    if(stage>=3) pill(f,"Run generated code",148,382,132,C.blue,C.white,"Run generated code");
    if(stage>=4) output(f,148,412,500,34,stage,variant);
  } else {
    cell(f,148,78,300,112,"In [2]:","result = analyze(retention)",stage===0);
    const p=rect(f,466,78,182,112,C.purplePale,8,"Server extension panel");p.strokes=[solid(C.purple)];p.strokeWeight=1;
    txt(f,"JUPYTER SERVER",480,90,152,16,9,C.purple,"Semi Bold","Server label");txt(f,"Extension: ai_first",480,112,152,18,10,C.ink,"Medium","Extension name");txt(f,stage>=3?"POST /ai/plan":"Ready for plan",480,138,152,18,9,C.muted,"Regular","Extension endpoint");txt(f,stage>=3?"WebSocket: iopub":"Session: active",480,160,152,18,9,stage>=3?C.green:C.muted,"Regular","Kernel channel");
    if(stage>=1) llmCard(f,148,208,500,132,stage,variant);
    if(stage>=3) pill(f,"Approve request",148,356,126,C.purple,C.white,"Approve server request");
    if(stage>=4) output(f,148,390,500,50,stage,variant);
  }
}
function annotation(f,stage){
  const a=[
    ["Open a familiar notebook","The LLM is introduced without replacing cells, outputs, or the kernel."],
    ["State intent in notebook context","The request is attached to the active notebook or cell."],
    ["Review a non-executing plan","Steps, assumptions, and risks are visible before code runs."],
    ["Approve the kernel-facing action","The user commits explicitly; the kernel remains the execution boundary."],
    ["Inspect output and trace","The result is rendered beside a record of request, plan, and execution."]
  ][stage];
  rect(f,148,452,500,34,C.rail,7,"Storyboard annotation");txt(f,a[0],160,457,220,15,9,C.ink,"Semi Bold","Annotation title");txt(f,a[1],160,472,474,12,8,C.muted,"Regular","Annotation body");
}
for(let i=0;i<variants.length;i++){
  const v=variants[i],s=figma.createSection();
  s.name="AI-first / Set 04 — Jupyter / Storyboard "+String(i+1).padStart(2,"0")+" — "+v.title;s.resize(sectionW,sectionH);s.x=80;s.y=baseY+i*700;createdNodeIds.push(s.id);sectionIds.push(s.id);
  rect(s,0,0,sectionW,sectionH,C.bg,16,"Storyboard background");txt(s,"Jupyter UI / "+v.title,24,18,420,24,16,C.blue,"Semi Bold","Storyboard title");txt(s,v.hyp,24,46,1000,18,10,C.muted,"Regular","Storyboard hypothesis");
  const fs=[];
  for(let j=0;j<stateNames.length;j++){const f=figma.createFrame();f.name=stateNames[j];f.resize(frameW,frameH);add(s,f,40+j*725,92);f.fills=[solid(C.white)];f.strokes=[solid(C.border)];f.strokeWeight=1;f.cornerRadius=14;topbar(f,i,j);rail(f,i);txt(f,stateNames[j],148,52,350,18,10,C.muted,"Semi Bold","State label");stateExtras(f,i,j);annotation(f,j);fs.push(f);}
  stateIds.push(fs.map(f=>f.id));
  for(let j=0;j<4;j++) await fs[j].setReactionsAsync([{trigger:{type:"ON_CLICK"},actions:[{type:"NODE",destinationId:fs[j+1].id,navigation:"NAVIGATE",transition:{type:"DISSOLVE",easing:{type:"EASE_IN_AND_OUT"},duration:.2},preserveScrollPosition:false}]}]);
}
return {pageId:page.id,pageUrl:"https://www.figma.com/file/357Y0WUVNN31YYPxmJPc0p/Gerald-Trotman-s-team-library?node-id=3317-243",createdNodeIds,sectionIds,stateIds,sectionCount:sectionIds.length,stateCount:stateIds.flat().length,reactionCount:16,baseY};

}


async function recoverAIHarness() {
const page = await getExperimentPage();
for (const n of [...page.children]) if (n.name.startsWith("AI-first / AI Harness Storyboard ") || n.name.startsWith("AI-first / Additional — AI Harness / Storyboard ")) n.remove();
await Promise.all([
  figma.loadFontAsync({family:"Inter",style:"Regular"}),
  figma.loadFontAsync({family:"Inter",style:"Medium"}),
  figma.loadFontAsync({family:"Inter",style:"Semi Bold"})
]);

const createdNodeIds=[], sectionIds=[], stateIds=[];
const C={
  white:{r:1,g:1,b:1}, ink:{r:.13,g:.15,b:.19}, muted:{r:.40,g:.44,b:.50},
  bg:{r:.97,g:.98,b:.99}, rail:{r:.94,g:.96,b:.98}, border:{r:.82,g:.86,b:.91},
  blue:{r:.20,g:.39,b:.70}, bluePale:{r:.91,g:.95,b:1},
  violet:{r:.45,g:.36,b:.72}, violetPale:{r:.95,g:.93,b:1},
  green:{r:.20,g:.56,b:.40}, greenPale:{r:.91,g:.97,b:.94},
  amber:{r:.78,g:.53,b:.12}, amberPale:{r:.99,g:.96,b:.88},
  red:{r:.72,g:.28,b:.30}
};
const solid=(color,opacity)=>({type:"SOLID",color,...(opacity===undefined?{}:{opacity})});
const add=(p,n,x,y)=>{p.appendChild(n);n.x=x;n.y=y;createdNodeIds.push(n.id);return n};
const rect=(p,x,y,w,h,c,r,name)=>{const n=figma.createRectangle();n.name=name||"Shape";n.resize(w,h);n.fills=[solid(c)];if(r!==undefined)n.cornerRadius=r;return add(p,n,x,y)};
const txt=(p,s,x,y,w,h,size,c,style,name)=>{const n=figma.createText();n.name=name||"Text";n.fontName={family:"Inter",style:style||"Regular"};n.fontSize=size;n.characters=s;n.resize(w,h);n.textAutoResize="HEIGHT";n.fills=[solid(c||C.ink)];n.textAlignVertical="CENTER";return add(p,n,x,y)};
const line=(p,x,y,w,name)=>rect(p,x,y,w,1,C.border,0,name||"Divider");
const dot=(p,x,y,c,name)=>{const n=figma.createEllipse();n.name=name||"Dot";n.resize(8,8);n.fills=[solid(c)];return add(p,n,x,y)};
const pill=(p,s,x,y,w,bg,fg,name)=>{rect(p,x,y,w,22,bg,11,name||"Pill");txt(p,s,x+8,y+2,w-16,18,9,fg,"Medium",(name||"Pill")+" label")};
const states=["01 · Notebook entry","02 · Intent stated","03 · Plan reviewed","04 · Execution approved","05 · Result inspected"];
const variants=[
 {title:"Cell lifecycle",hyp:"Attach AI to the cell lifecycle without hiding execution state."},
 {title:"Control plane",hyp:"Keep permissions, approvals, and execution boundaries visible beside the notebook."},
 {title:"Tools + policy gate",hyp:"Surface tool calls and policy checks before the agent causes an external effect."},
 {title:"Trace + recovery",hyp:"Make failures, retries, and rollback legible in the notebook itself."}
];
const maxBottom=Math.max(0,...page.children.map(n=>n.y+n.height)),baseY=maxBottom+220,sectionW=3705,sectionH=620,frameW=685,frameH=492;

function chrome(f,stage){
  rect(f,0,0,frameW,42,C.rail,0,"AI harness top bar");
  txt(f,"Jupyter",16,10,68,20,13,C.blue,"Semi Bold","Jupyter wordmark");
  txt(f,"customer_retention.ipynb",96,11,210,18,11,C.ink,"Medium","Notebook title");
  line(f,314,9,1,"Top bar divider");
  txt(f,"Python 3 (ipykernel)",332,11,142,18,10,C.muted,"Regular","Kernel name");
  dot(f,494,17,stage>=3?C.green:C.amber,"Kernel status dot");
  txt(f,stage>=3?"Idle":"Busy",507,11,34,18,10,stage>=3?C.green:C.amber,"Medium","Kernel status");
  pill(f,"AI harness",582,10,86,C.violetPale,C.violet,"AI harness status");
}
function notebookCell(f,stage){
  const c=rect(f,148,78,500,94,C.white,8,"Notebook cell");c.strokes=[solid(stage===0?C.border:C.blue)];c.strokeWeight=stage===0?1:1.5;
  rect(f,148,78,42,94,stage===0?C.rail:C.bluePale,8,"Cell prompt gutter");
  txt(f,stage===0?"In [ ]:":"In [1]:",156,90,28,18,9,stage===0?C.muted:C.blue,"Medium","Cell prompt");
  rect(f,204,90,428,58,C.bg,5,"Cell editor");
  txt(f,stage===0?"# Ask a question about retention":"factors = compare_features(retention)",216,100,404,20,10,C.ink,"Regular","Cell source");
  txt(f,stage===0?"":"# agent context attached",216,124,404,18,9,C.muted,"Regular","Cell context");
}
function planCard(f,variant,stage){
  const c=rect(f,148,190,500,142,C.violetPale,10,"AI harness plan");c.strokes=[solid(C.violet)];c.strokeWeight=1;
  txt(f,"AI HARNESS / PLAN",162,202,220,16,9,C.violet,"Semi Bold","Harness label");
  pill(f,stage>=3?"APPROVED":"DRAFT",566,200,68,stage>=3?C.greenPale:C.violetPale,stage>=3?C.green:C.violet,"Harness plan status");
  const labels=variant===0?["Capture intent","Prepare cell","Return control"]:["Inspect data","Compare factors","Explain result"];
  labels.forEach((s,i)=>{dot(f,164,236+i*22,i<stage?C.green:C.violet,"Harness step dot");txt(f,s,178,230+i*22,180,18,9,i<stage?C.ink:C.muted,i<stage?"Medium":"Regular","Harness step");});
  txt(f,stage>=2?"Assumptions and boundary visible":"Implementation remains hidden until requested",368,294,266,18,9,C.muted,"Regular","Harness detail");
}
function policyCard(f,variant,stage){
  const labels=variant===1?["User: owner","Tools: 2 available","Approval: required"]:["Tool: dataframe.inspect","Policy: allowed","Effect: none yet"];
  const c=rect(f,148,190,500,142,C.bluePale,10,"AI harness control card");c.strokes=[solid(C.blue)];c.strokeWeight=1;
  txt(f,"CONTROL PLANE",162,202,240,16,9,C.blue,"Semi Bold","Control plane label");
  labels.forEach((s,i)=>{dot(f,164,236+i*22,i<stage?C.green:C.blue,"Control status dot");txt(f,s,178,230+i*22,260,18,9,i<stage?C.ink:C.muted,i<stage?"Medium":"Regular","Control status");});
  pill(f,stage>=3?"USER APPROVAL":"INSPECT",512,294,122,stage>=3?C.blue:C.white,stage>=3?C.white:C.muted,"Control action");
}
function recoveryCard(f,stage){
  const c=rect(f,148,190,500,142,C.amberPale,10,"AI harness recovery card");c.strokes=[solid(C.amber)];c.strokeWeight=1;
  txt(f,"RECOVERY TRACE",162,202,240,16,9,C.amber,"Semi Bold","Recovery label");
  ["Run #04: failed safely","Rollback: available","Trace: preserved"].forEach((s,i)=>{dot(f,164,236+i*22,i===0?C.red:i<stage?C.green:C.amber,"Recovery status dot");txt(f,s,178,230+i*22,260,18,9,i<stage?C.ink:C.muted,i<stage?"Medium":"Regular","Recovery status");});
  pill(f,stage>=3?"RETRY READY":"INSPECT",512,294,122,stage>=3?C.green:C.white,stage>=3?C.white:C.muted,"Recovery action");
}
function result(f,variant,stage){
  const c=rect(f,148,382,500,42,C.white,8,"Harness result");c.strokes=[solid(stage>=4?C.green:C.border)];c.strokeWeight=1;
  txt(f,stage>=4?(variant===3?"Recovered after retry":"Result inspected"):"Awaiting approved execution",162,394,290,18,10,stage>=4?C.green:C.muted,"Medium","Harness result label");
  txt(f,stage>=4?"TRACE COMPLETE":"NEXT →",554,394,80,18,9,stage>=4?C.green:C.violet,"Semi Bold","Harness result action");
}
function annotation(f,stage){
  const a=[
    ["Introduce the agent boundary","The notebook remains familiar while the harness makes AI state explicit."],
    ["Make control visible","The user can see who owns the decision and what the agent may do."],
    ["Gate external effects","Tools and policy checks are visible before any side effect occurs."],
    ["Approve deliberately","Execution remains a user decision and the kernel remains the boundary."],
    ["Recover with evidence","Failures preserve the trace and expose a safe next action."]
  ][stage];
  rect(f,148,434,500,34,C.rail,7,"Storyboard annotation");
  txt(f,a[0],160,439,260,15,9,C.ink,"Semi Bold","Annotation title");
  txt(f,a[1],160,454,474,12,8,C.muted,"Regular","Annotation body");
}
for(let i=0;i<variants.length;i++){
  const v=variants[i],s=figma.createSection();
  s.name="AI-first / Additional — AI Harness / Storyboard "+String(i+1).padStart(2,"0")+" — "+v.title;
  s.resize(sectionW,sectionH);s.x=80;s.y=baseY+i*700;createdNodeIds.push(s.id);sectionIds.push(s.id);
  rect(s,0,0,sectionW,sectionH,C.bg,16,"Storyboard background");
  txt(s,"AI HARNESS / "+v.title,24,18,480,24,16,C.violet,"Semi Bold","Storyboard title");
  txt(s,v.hyp,24,46,1100,18,10,C.muted,"Regular","Storyboard hypothesis");
  const frames=[];
  for(let j=0;j<states.length;j++){
    const f=figma.createFrame();f.name=states[j];f.resize(frameW,frameH);add(s,f,40+j*725,92);
    f.fills=[solid(C.white)];f.strokes=[solid(C.border)];f.strokeWeight=1;f.cornerRadius=14;
    chrome(f,j);txt(f,states[j],148,52,350,18,10,C.muted,"Semi Bold","State label");notebookCell(f,j);
    if(i===0) planCard(f,i,j); else if(i===3) recoveryCard(f,j); else policyCard(f,i,j);
    if(j>=3) pill(f,i===3?"Retry safely":"Approve and run",148,348,124,i===3?C.green:C.blue,C.white,"Primary harness action");
    result(f,i,j);annotation(f,j);frames.push(f);
  }
  stateIds.push(frames.map(f=>f.id));
  for(let j=0;j<frames.length-1;j++) await frames[j].setReactionsAsync([{trigger:{type:"ON_CLICK"},actions:[{type:"NODE",destinationId:frames[j+1].id,navigation:"NAVIGATE",transition:{type:"DISSOLVE",easing:{type:"EASE_IN_AND_OUT"},duration:.2},preserveScrollPosition:false}]}]);
}
return {pageId:page.id,createdNodeIds,sectionIds,stateIds,sectionCount:sectionIds.length,stateCount:stateIds.flat().length,reactionCount:16,baseY};
}


async function recoverMinimalistJupyter() {
const page = await getExperimentPage();
for (const n of [...page.children]) if (n.name.startsWith("AI-first / Additional — Minimalist Global Prompt / Storyboard ")) n.remove();
await Promise.all([
  figma.loadFontAsync({family:"Inter",style:"Regular"}),
  figma.loadFontAsync({family:"Inter",style:"Medium"}),
  figma.loadFontAsync({family:"Inter",style:"Semi Bold"})
]);

const createdNodeIds=[], sectionIds=[], stateIds=[];
const C={
  white:{r:1,g:1,b:1}, ink:{r:.13,g:.15,b:.19}, muted:{r:.40,g:.44,b:.50},
  bg:{r:.97,g:.98,b:.99}, rail:{r:.94,g:.96,b:.98}, border:{r:.82,g:.86,b:.91},
  blue:{r:.20,g:.43,b:.70}, bluePale:{r:.91,g:.95,b:1},
  purple:{r:.45,g:.36,b:.72}, purplePale:{r:.95,g:.93,b:1},
  green:{r:.20,g:.56,b:.40}, greenPale:{r:.91,g:.97,b:.94},
  amber:{r:.78,g:.53,b:.12}, amberPale:{r:.99,g:.96,b:.88}
};
const solid=(color,opacity)=>({type:"SOLID",color,...(opacity===undefined?{}:{opacity})});
const add=(p,n,x,y)=>{p.appendChild(n);n.x=x;n.y=y;createdNodeIds.push(n.id);return n};
const rect=(p,x,y,w,h,c,r,name)=>{const n=figma.createRectangle();n.name=name||"Shape";n.resize(w,h);n.fills=[solid(c)];if(r!==undefined)n.cornerRadius=r;return add(p,n,x,y)};
const txt=(p,s,x,y,w,h,size,c,style,name)=>{const n=figma.createText();n.name=name||"Text";n.fontName={family:"Inter",style:style||"Regular"};n.fontSize=size;n.characters=s;n.resize(w,h);n.textAutoResize="HEIGHT";n.fills=[solid(c||C.ink)];n.textAlignVertical="CENTER";return add(p,n,x,y)};
const line=(p,x,y,w,name)=>rect(p,x,y,w,1,C.border,0,name||"Divider");
const dot=(p,x,y,c,name)=>{const n=figma.createEllipse();n.name=name||"Dot";n.resize(8,8);n.fills=[solid(c)];return add(p,n,x,y)};
const pill=(p,s,x,y,w,bg,fg,name)=>{rect(p,x,y,w,22,bg,11,name||"Pill");txt(p,s,x+8,y+2,w-16,18,9,fg,"Medium",(name||"Pill")+" label")};
const states=["01 · Global prompt","02 · Agent thinking","03 · Cells instantiated","04 · Branches visible","05 · Result selected"];
const variants=[
 {title:"Cell magic / %%ai",short:"%%ai",color:C.blue,cell:"%%ai\nCompare retention factors"},
 {title:"Notebook widget / plan surface",short:"AI plan",color:C.purple,cell:"Ask the notebook to compare retention factors"},
 {title:"Cell companion / context action",short:"Cell action",color:C.green,cell:"Compare factors for this cell"},
 {title:"Server extension / kernel trace",short:"/ai/plan",color:C.amber,cell:"POST /ai/plan · retention factors"}
];
const maxBottom=Math.max(0,...page.children.map(n=>n.y+n.height)),baseY=maxBottom+220,sectionW=3705,sectionH=620,frameW=685,frameH=492;

function chrome(f,variant,stage){
  rect(f,0,0,frameW,42,C.rail,0,"Minimal Jupyter top bar");
  txt(f,"Jupyter",16,10,68,20,13,C.blue,"Semi Bold","Jupyter wordmark");
  txt(f,"customer_retention.ipynb",96,11,210,18,11,C.ink,"Medium","Notebook title");
  line(f,314,9,1,"Top bar divider");
  txt(f,"Python 3 (ipykernel)",332,11,142,18,10,C.muted,"Regular","Kernel name");
  dot(f,494,17,stage>=3?C.green:C.amber,"Kernel status dot");
  txt(f,stage>=3?"Idle":"Busy",507,11,34,18,10,stage>=3?C.green:C.amber,"Medium","Kernel status");
  pill(f,"Minimal view",578,10,90,C.bluePale,C.blue,"Minimal view status");
}
function globalPrompt(f,variant,stage){
  const p=rect(f,148,80,500,56,C.white,10,"Global prompt");p.strokes=[solid(stage===0?C.border:variant.color)];p.strokeWeight=stage===0?1:1.5;
  txt(f,"GLOBAL PROMPT",164,90,160,14,9,C.muted,"Semi Bold","Global prompt label");
  txt(f,stage===0?"What would you like to understand?":"Compare retention factors and show alternative implementations.",164,108,354,18,10,C.ink,stage===0?"Regular":"Medium","Global prompt text");
  pill(f,stage===0?"SEND":"RECEIVED",548,98,86,stage===0?C.blue:C.green,stage===0?C.white:C.white,"Global prompt action");
}
function thinking(f,variant,stage){
  const c=rect(f,148,150,500,70,C.purplePale,10,"Thinking surface");c.strokes=[solid(C.purple)];c.strokeWeight=1;
  dot(f,164,172,stage===1?C.purple:C.green,"Thinking status dot");
  txt(f,stage===1?"Thinking about the notebook…":"Plan generated",180,162,230,18,11,C.ink,"Medium","Thinking status");
  txt(f,stage===1?"No cells have been created yet.":"Cells are ready to instantiate.",180,184,300,16,9,C.muted,"Regular","Thinking detail");
  pill(f,stage===1?"WORKING":"READY",552,172,82,stage===1?C.purple:C.green,C.white,"Thinking state");
}
function cellCard(f,x,y,w,h,variant,stage,branch){
  const active=stage>=2, c=rect(f,x,y,w,h,C.white,8,branch?"Implementation branch":"Generated notebook cell");
  c.strokes=[solid(branch?variant.color:(active?C.blue:C.border))];c.strokeWeight=active?1.5:1;
  rect(f,x,y,34,h,branch?variant.color:C.bluePale,8,"Cell gutter");
  txt(f,branch?"B":"In",x+8,y+12,20,18,9,branch?C.white:C.blue,"Medium","Cell gutter label");
  txt(f,branch?("Branch "+branch):variant.short,x+48,y+10,w-64,18,10,C.ink,"Medium","Cell title");
  txt(f,branch?(branch==="A"?"Try a compact feature comparison":"Try an evidence-rich implementation"):variant.cell,x+48,y+32,w-64,18,9,C.muted,"Regular","Cell content");
  if(stage>=3) pill(f,branch==="A"?"VIEW":"FORK",x+w-78,y+h-28,62,branch==="A"?variant.color:C.rail,branch==="A"?C.white:C.muted,branch==="A"?"View branch":"Fork branch");
}
function result(f,variant,stage){
  const c=rect(f,148,382,500,42,C.white,8,"Selected result");c.strokes=[solid(stage>=4?C.green:C.border)];c.strokeWeight=1;
  txt(f,stage>=4?"Selected branch · implementation ready":"Compare branch outputs before selecting",162,394,300,18,10,stage>=4?C.green:C.muted,"Medium","Result status");
  txt(f,stage>=4?"CONTINUE":"NEXT →",554,394,80,18,9,stage>=4?C.green:variant.color,"Semi Bold","Result action");
}
function annotation(f,stage){
  const a=[
    ["Start with one question","The notebook opens with a single global prompt and no competing controls."],
    ["Think before materializing","The agent reasons about intent before creating implementation cells."],
    ["Make the work appear","Cells are instantiated progressively as the plan becomes concrete."],
    ["Expose implementation choices","Each alternative becomes a dedicated branch with its own cells."],
    ["Choose or fork","The user selects a result, revises a branch, or continues from a new fork."]
  ][stage];
  rect(f,148,434,500,34,C.rail,7,"Storyboard annotation");
  txt(f,a[0],160,439,260,15,9,C.ink,"Semi Bold","Annotation title");
  txt(f,a[1],160,454,474,12,8,C.muted,"Regular","Annotation body");
}
for(let i=0;i<variants.length;i++){
  const v=variants[i],s=figma.createSection();
  s.name="AI-first / Additional — Minimalist Global Prompt / Storyboard "+String(i+1).padStart(2,"0")+" — "+v.title;
  s.resize(sectionW,sectionH);s.x=80;s.y=baseY+i*700;createdNodeIds.push(s.id);sectionIds.push(s.id);
  rect(s,0,0,sectionW,sectionH,C.bg,16,"Storyboard background");
  txt(s,"MINIMAL JUPYTER / "+v.title,24,18,540,24,16,v.color,"Semi Bold","Storyboard title");
  txt(s,"One prompt becomes an inspectable, branchable notebook in real time.",24,46,1100,18,10,C.muted,"Regular","Storyboard hypothesis");
  const frames=[];
  for(let j=0;j<states.length;j++){
    const f=figma.createFrame();f.name=states[j];f.resize(frameW,frameH);add(s,f,40+j*725,92);
    f.fills=[solid(C.white)];f.strokes=[solid(C.border)];f.strokeWeight=1;f.cornerRadius=14;
    chrome(f,v,j);txt(f,states[j],148,52,350,18,10,C.muted,"Semi Bold","State label");globalPrompt(f,v,j);
    if(j===0){txt(f,"The notebook is ready for a question.",148,166,500,20,11,C.muted,"Regular","Empty notebook state");}
    if(j===1) thinking(f,v,j);
    if(j===2){thinking(f,v,j);cellCard(f,148,236,500,88,v,j,false);}
    if(j===3){cellCard(f,148,150,500,72,v,j,false);cellCard(f,148,238,242,112,v,j,"A");cellCard(f,406,238,242,112,v,j,"B");}
    if(j===4){cellCard(f,148,150,500,72,v,j,false);cellCard(f,148,238,242,112,v,j,"A");cellCard(f,406,238,242,112,v,j,"B");}
    if(j>=3) result(f,v,j);annotation(f,j);frames.push(f);
  }
  stateIds.push(frames.map(f=>f.id));
  for(let j=0;j<frames.length-1;j++) await frames[j].setReactionsAsync([{trigger:{type:"ON_CLICK"},actions:[{type:"NODE",destinationId:frames[j+1].id,navigation:"NAVIGATE",transition:{type:"DISSOLVE",easing:{type:"EASE_IN_AND_OUT"},duration:.2},preserveScrollPosition:false}]}]);
}
return {pageId:page.id,createdNodeIds,sectionIds,stateIds,sectionCount:sectionIds.length,stateCount:stateIds.flat().length,reactionCount:16,baseY};
}

(async () => {
  try {
    await recoverPeapod();
    await recoverJupyter();
    await recoverAIHarness();
    await recoverMinimalistJupyter();
    figma.notify("Unified AI-first sets plus AI-harness and Minimalist Global Prompt storyboards");
    figma.closePlugin();
  } catch (error) {
    figma.notify("AI-first Notebook Renderer failed: " + error.message, { error: true });
    console.error(error);
  }
})();


