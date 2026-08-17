const $ = s => document.querySelector(s);

const controls = {
  nFirms: $("#nFirms"),
  innov: $("#innov"),
  innovStrength: $("#innovStrength"),
  entry: $("#entry"),
  destruction: $("#destruction"),
  growth: $("#growth"),
  bankruptcy: $("#bankruptcy"),
  selection: $("#selection")
};

const labels = {
  nFirms: ["#nFirmsVal", v => v],
  innov: ["#innovVal", v => `${Math.round(v*100)}%`],
  innovStrength: ["#innovStrengthVal", v => `${Math.round(v*100)}%`],
  entry: ["#entryVal", v => `${Math.round(v*100)}%`],
  destruction: ["#destructionVal", v => Number(v).toFixed(1)],
  growth: ["#growthVal", v => `${(v*100).toFixed(1)}%`],
  bankruptcy: ["#bankruptcyVal", v => v],
  selection: ["#selectionVal", v => Number(v).toFixed(1)]
};

for (const [k, el] of Object.entries(controls)) {
  const update = () => $(labels[k][0]).textContent = labels[k][1](Number(el.value));
  el.addEventListener("input", update); update();
}

let year, firms, demand, exits, nextFirmId, history, events, timer;
let structureChart, shareChart, productivityChart;

const rand = (a,b) => a + Math.random()*(b-a);
const clamp = (x,a,b) => Math.max(a,Math.min(b,x));

function makeFirm(boost=0) {
  const productivity = rand(.75,1.25) * (1 + boost);
  return {
    id: nextFirmId++,
    age: 0,
    productivity,
    quality: rand(.8,1.2) * (1 + boost*.5),
    cost: rand(.75,1.25) / productivity,
    cash: rand(20,60),
    share: 0,
    innovated: false
  };
}

function reset() {
  clearInterval(timer); timer = null; $("#run").textContent = "Run";
  year = 0; demand = 100; exits = 0; nextFirmId = 1; events = [];
  firms = Array.from({length:Number(controls.nFirms.value)},()=>makeFirm());
  normalizeShares();
  history = {years:[], hhi:[], firms:[], meanProd:[], frontier:[]};
  snapshot();
  updateAll();
}

function softmaxShares() {
  const sel = Number(controls.selection.value);
  const destruction = Number(controls.destruction.value);
  const scores = firms.map(f => {
    const price = f.cost * 1.25;
    const competitiveness = Math.log(Math.max(.001,f.quality)) + Math.log(Math.max(.001,f.productivity)) - price;
    return competitiveness * sel * destruction;
  });
  const m = Math.max(...scores);
  const exps = scores.map(s=>Math.exp(clamp(s-m,-50,50)));
  const total = exps.reduce((a,b)=>a+b,0) || 1;
  firms.forEach((f,i)=>f.share=exps[i]/total);
}

function normalizeShares() {
  if (!firms.length) return;
  softmaxShares();
}

function innovate(f) {
  const p = Number(controls.innov.value);
  if (Math.random() >= p) return;
  const strength = Number(controls.innovStrength.value) * rand(.5,1.5);
  f.productivity *= 1 + strength;
  f.quality *= 1 + strength*rand(.25,.8);
  f.cost /= 1 + strength*rand(.5,1.1);
  f.innovated = true;
  addEvent("innovation", `Year ${year}: Firm ${f.id} innovates (+${Math.round(strength*100)}% productivity shock).`);
}

function addEntrant() {
  if (Math.random() >= Number(controls.entry.value)) return;
  const frontier = Math.max(...firms.map(f=>f.productivity),1);
  const relative = clamp(frontier / Math.max(mean(firms.map(f=>f.productivity)),.01)-1,0,.8);
  const entrant = makeFirm(rand(0,relative*.55));
  entrant.cash = rand(14,35);
  firms.push(entrant);
  addEvent("entry", `Year ${year}: Firm ${entrant.id} enters with productivity ${entrant.productivity.toFixed(2)}.`);
}

function compete() {
  normalizeShares();
  const market = demand;

  firms.forEach(f=>{
    const revenue = market * f.share;
    const variableCost = revenue * clamp(f.cost/1.6,.18,.85);
    const fixedCost = 3.2 + .9*f.quality;
    const rndShock = rand(-2,2);
    const profit = revenue - variableCost - fixedCost + rndShock;
    f.cash += profit;
    f.age += 1;
  });

  const threshold = Number(controls.bankruptcy.value);
  const survivors = [];
  for (const f of firms) {
    const structurallyDead = f.share < .006 && f.age > 2;
    if ((f.cash < threshold || structurallyDead) && firms.length - (firms.length-survivors.length) > 2) {
      exits++;
      addEvent("exit", `Year ${year}: Firm ${f.id} exits (${f.share*100<1 ? "market share collapse" : "bankruptcy"}).`);
    } else survivors.push(f);
  }
  firms = survivors.length >= 2 ? survivors : firms.sort((a,b)=>b.cash-a.cash).slice(0,2);
}

function step() {
  year++;
  demand *= 1 + Number(controls.growth.value) + rand(-.01,.01);
  firms.forEach(f=>{f.innovated=false; innovate(f);});
  addEntrant();
  compete();
  normalizeShares();
  snapshot();
  updateAll();
}

function mean(arr){ return arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : 0; }
function currentHHI(){ return firms.reduce((s,f)=>s+Math.pow(f.share*100,2),0); }

function snapshot() {
  history.years.push(year);
  history.hhi.push(currentHHI());
  history.firms.push(firms.length);
  history.meanProd.push(mean(firms.map(f=>f.productivity)));
  history.frontier.push(Math.max(...firms.map(f=>f.productivity),0));
}

function addEvent(type,text){
  events.push({type,text});
  if(events.length>100) events.shift();
}

function topFirm(){ return [...firms].sort((a,b)=>b.share-a.share)[0]; }

function updateMetrics(){
  const leader = topFirm();
  $("#year").textContent = year;
  $("#firmCount").textContent = firms.length;
  $("#hhi").textContent = Math.round(currentHHI());
  $("#leaderShare").textContent = leader ? `${(leader.share*100).toFixed(1)}%` : "—";
  $("#productivity").textContent = mean(firms.map(f=>f.productivity)).toFixed(2);
  $("#exits").textContent = exits;
  $("#leaderText").textContent = leader ? `Leader: Firm ${leader.id}` : "";
}

function updateTable(){
  const leader = topFirm();
  $("#firmTable").innerHTML = [...firms].sort((a,b)=>b.share-a.share).map(f=>`
    <tr>
      <td>Firm ${f.id}</td>
      <td class="num">${f.age}</td>
      <td class="num">${(f.share*100).toFixed(1)}%</td>
      <td class="num">${f.productivity.toFixed(2)}</td>
      <td class="num">${f.quality.toFixed(2)}</td>
      <td class="num">${f.cash.toFixed(1)}</td>
      <td><span class="pill ${leader&&f.id===leader.id?"leader":"normal"}">${leader&&f.id===leader.id?"leader":f.innovated?"innovator":"active"}</span></td>
    </tr>`).join("");
}

function updateLog(){
  $("#eventLog").innerHTML = events.slice(-40).map(e=>`<div class="event ${e.type}">${e.text}</div>`).join("");
}

function buildCharts(){
  Chart.defaults.color = "#8e9aa7";
  Chart.defaults.borderColor = "#252c34";
  Chart.defaults.font.family = "ui-monospace, SFMono-Regular, Menlo, monospace";
  Chart.defaults.font.size = 9;

  structureChart = new Chart($("#structureChart"),{
    type:"line",
    data:{labels:[],datasets:[
      {label:"HHI",data:[],yAxisID:"y",tension:.25},
      {label:"Active firms",data:[],yAxisID:"y1",tension:.25}
    ]},
    options:{responsive:true,maintainAspectRatio:false,animation:false,
      scales:{
        y:{position:"left",beginAtZero:true,title:{display:true,text:"HHI"}},
        y1:{position:"right",beginAtZero:true,grid:{drawOnChartArea:false},title:{display:true,text:"firms"}}
      }}
  });

  shareChart = new Chart($("#shareChart"),{
    type:"bar",
    data:{labels:[],datasets:[{label:"Market share %",data:[]}]},
    options:{responsive:true,maintainAspectRatio:false,animation:false,indexAxis:"y",
      scales:{x:{beginAtZero:true,max:100}}}
  });

  productivityChart = new Chart($("#productivityChart"),{
    type:"line",
    data:{labels:[],datasets:[
      {label:"Mean productivity",data:[],tension:.25},
      {label:"Frontier firm",data:[],tension:.25}
    ]},
    options:{responsive:true,maintainAspectRatio:false,animation:false}
  });
}

function updateCharts(){
  structureChart.data.labels = history.years;
  structureChart.data.datasets[0].data = history.hhi;
  structureChart.data.datasets[1].data = history.firms;
  structureChart.update();

  const ordered = [...firms].sort((a,b)=>b.share-a.share).slice(0,15);
  shareChart.data.labels = ordered.map(f=>`Firm ${f.id}`);
  shareChart.data.datasets[0].data = ordered.map(f=>+(f.share*100).toFixed(2));
  shareChart.update();

  productivityChart.data.labels = history.years;
  productivityChart.data.datasets[0].data = history.meanProd;
  productivityChart.data.datasets[1].data = history.frontier;
  productivityChart.update();
}

function updateAll(){
  updateMetrics(); updateTable(); updateLog(); updateCharts();
}

$("#step").addEventListener("click",step);
$("#run").addEventListener("click",()=>{
  if(timer){clearInterval(timer);timer=null;$("#run").textContent="Run";}
  else{timer=setInterval(step,350);$("#run").textContent="Pause";}
});
$("#reset").addEventListener("click",reset);

document.querySelectorAll(".preset").forEach(btn=>btn.addEventListener("click",()=>{
  const p = btn.dataset.preset;
  const vals = {
    competitive:{nFirms:16,innov:.11,innovStrength:.12,entry:.22,destruction:1.2,growth:.02,bankruptcy:-10,selection:2.2},
    disruption:{nFirms:10,innov:.22,innovStrength:.35,entry:.18,destruction:3.2,growth:.02,bankruptcy:-6,selection:5.2},
    stagnation:{nFirms:8,innov:.025,innovStrength:.05,entry:.025,destruction:.6,growth:.005,bankruptcy:-15,selection:1.1}
  }[p];
  for(const [k,v] of Object.entries(vals)){controls[k].value=v; controls[k].dispatchEvent(new Event("input"));}
  reset();
}));

buildCharts();
reset();
