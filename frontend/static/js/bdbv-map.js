(()=>{
'use strict';
const root = document.getElementById('bdbv-map');
const asset = new URL(root.dataset.base, document.baseURI);
const geoURL=new URL(root.dataset.geo,document.baseURI);
const en = document.documentElement.lang.startsWith('en');
const t = (cs, english) => en ? english : cs;
const el = id => root.querySelector('#bdbv-'+id);
const set = (id, value) => { el(id).textContent = value; };
const format = n => new Intl.NumberFormat(en ? 'en-GB' : 'cs-CZ').format(n);
const ns = 'http://www.w3.org/2000/svg';
const colors = ['var(--bdbv-zero)','#d2eae4','#92cfc0','#4aa698','#176e6e','#193f52'];
const grey = 'var(--bdbv-unknown)';
const partial = '#c66533';
const bin = value => value === 0 ? 0 : value <= 5 ? 1 : value <= 20 ? 2 : value <= 100 ? 3 : value <= 500 ? 4 : 5;
set('recent',t('Posledních 21 dní','Last 21 days'));
set('cumulative',t('Od začátku ohniska','Since outbreak onset'));
set('legendtitle',t('Počet případů','Number of cases'));
set('zonelabel',t('Detail zdravotní zóny','Health zone details'));
set('tabletitle',t('Tabulka hlášených zón','Table of reporting zones'));
function link(parent, text, url) {
  const a=document.createElement('a'); a.href=new URL(url,asset); a.textContent=text; if(a.origin!==location.origin){a.target='_blank';a.rel='noopener';} parent.append(a);
}
for (const [label,path] of [[t('Souhrn CSV','Summary CSV'),'summary.csv'],[t('Denní data CSV','Daily data CSV'),'observations.csv'],[t('Kontrolní součty','Daily reconciliation'),'checks.csv'],[t('Seznam zdrojů','Source register'),'sources.json'],[t('Metadata','Metadata'),'metadata.json']]) link(el('links'),label,'data/'+path);
link(el('links'),'GeoJSON',geoURL);
link(el('links'),t('Skript zpracování','Processing script'),'../../downloads/ebola-zone-map/build.py');
set('source',t('Počty: INSP DRK. Podmínky dalšího šíření jeho tabulek zatím nebyly ověřeny. Hranice: GRID3 v9.0, CC BY 4.0, zjednodušené pro mapu. ','Counts: INSP DRC. Terms for onward redistribution of its tables remain unverified. Boundaries: GRID3 v9.0, CC BY 4.0, simplified for display. '));

link(el('source'),'GRID3','https://doi.org/10.7916/06qw-9y10');
async function load(url) {
  const response=await fetch(url);
  if (!response.ok) throw Error(url);
  return response.json();
}
async function initialize() {
  const [snapshot,geo]=await Promise.all([load(new URL('data/map.json',asset)),load(geoURL)]);
  const {zones,labels,focus}=snapshot;
  const when=iso=>new Intl.DateTimeFormat(en?'en-GB':'cs-CZ',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(iso+'T00:00:00Z'));
  const reports=snapshot.firstReport+'–'+snapshot.lastReport;
  set('date',t('Stav mapy: ','Map data through ')+when(snapshot.end)+' (SitRep '+snapshot.lastReport+').');
  if(root.dataset.summaryDate && root.dataset.summaryDate!==snapshot.end){
    el('date').append(t(' Stav souhrnu výše: ',' The summary above uses data through ')+when(root.dataset.summaryDate)+'.');
  }
  el('source').append(' · ');
  link(el('source'),'INSP',snapshot.source);
  set('method',t('Denní počty pocházejí z tabulky 2 hlášení INSP ','Daily counts come from table 2 of INSP reports ')+reports+'. '+t('Prázdná buňka přispívá nulou po kontrole provinčního součtu. Pokud při prvním hlášení zóny denní počet odpovídá celkovému a další dny jsou pokryté, zahrnujeme ji do celého období.','A blank cell contributes zero after provincial reconciliation. A zone first listed during the window is included when its first daily count equals its cumulative total and subsequent dates are complete.'));

  const entries = new Map(zones.map(z=>[z.province+'/'+z.zone,z]));
  const byID=new Map(zones.filter(z=>z.zs_uid).map(z=>[z.zs_uid,z]));
  const paths=new Map();
  let mode='recent', east=Boolean(focus);
  // Equirectangular view near the equator. WGS84 is preserved in the download.
  const point=([lon,lat])=>[(lon-12)*28,(6.4-lat)*28];
  for (const f of geo.features) {
    const poly=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
    const path=document.createElementNS(ns,'path');
    path.setAttribute('d',poly.flatMap(p=>p.map(ring=>ring.map((c,i)=>(i?'L':'M')+point(c).map(n=>n.toFixed(2)).join(',')).join('')+'Z')).join(''));
    path.setAttribute('fill-rule','evenodd');path.setAttribute('vector-effect','non-scaling-stroke');
    path.setAttribute('stroke','var(--bdbv-stroke)');path.setAttribute('stroke-width','.45');
    const z=byID.get(f.properties.zs_uid);
    path.append(document.createElementNS(ns,'title'));
    if(z) path.addEventListener('click',()=>{el('zone').value=z.province+'/'+z.zone; detail();});
    paths.set(f.properties.zs_uid,path);el('shapes').append(path);
  }
  const choose=t('Vyberte zónu','Choose a zone');
  el('zone').add(new Option(choose,''));
  for(const [id,z] of [...entries].sort((a,b)=>a[1].zone.localeCompare(b[1].zone))) el('zone').add(new Option(z.zone+' · '+z.province,id));
  const unknown=t('Mimo tabulku zasažených zón','Outside affected-zone table');
  const incomplete=t('Neúplné období','Partial period');
  function value(z) {
    if(!z) return unknown;
    if(z[mode]===null) return incomplete+' ('+z.days+'/21), '+t('hlášeno','reported')+' '+z.reported_in_available_days;
    return format(z[mode]);
  }
  function detail() {
    const z=entries.get(el('zone').value);
    set('detail',z ? z.zone+' · '+value(z)+(z.zs_uid?'':' · '+t('bez ověřené hranice','boundary unverified')) : '');
    for (const [uid,p] of paths) {
      const active=!!z && z.zs_uid===uid;
      p.setAttribute('stroke',active?'var(--bdbv-selected)':'var(--bdbv-stroke)');
      p.setAttribute('stroke-width',active?'2':'.45');
      if(active) el('shapes').append(p);
    }
  }
  function extent(){
    let box='0 0 560 570';
    if(east && focus){
      const [west,south,eastLimit,north]=focus;
      const [x,y]=point([west,north]);
      const [right,bottom]=point([eastLimit,south]);
      box=[x-12,y-12,right-x+24,bottom-y+24].join(' ');
    }
    el('geometry').setAttribute('viewBox',box);
    el('extent').hidden=!focus;
    let layer=el('labels');
    if(!layer){
      layer=document.createElementNS(ns,'g');layer.id='bdbv-labels';
      layer.setAttribute('pointer-events','none');el('geometry').append(layer);
    }
    layer.replaceChildren();
    for(const label of labels){
      const [x,y]=point(label.point);
      const scale=east ? 0.39 : 1;
      const offset=label.name==='Bunia'?-12:label.name==='Goma'?14:4;
      const tx=x-25*scale, ty=y+offset*scale;
      const line=document.createElementNS(ns,'line');
      for(const [k,v] of Object.entries({x1:x,y1:y,x2:tx,y2:ty,stroke:'#40565a','stroke-width':scale}))line.setAttribute(k,v);
      const text=document.createElementNS(ns,'text');
      for(const [k,v] of Object.entries({x:tx-2*scale,y:ty+3*scale,'text-anchor':'end','font-size':15*scale,'font-weight':650,fill:'var(--bdbv-label)',stroke:'var(--bdbv-halo)','stroke-width':3*scale,'paint-order':'stroke'}))text.setAttribute(k,v);
      text.textContent=label.name;layer.append(line,text);
    }
    set('extent',east?t('Celá DRK','Whole DRC'):t('Zóny s novými hlášeními','Zoom to recent reports'));
  }
  function render(){
    const recent=mode==='recent';
    set('period',recent?when(snapshot.start)+' – '+when(snapshot.end):t('Od začátku ohniska do ','Outbreak onset to ')+when(snapshot.end));
    const total=zones.reduce((s,z)=>s+(recent?z.reported_in_available_days:z.cumulative),0);
    set('metric',format(total)+' '+(recent?t('nově hlášených potvrzených případů v DRK','newly reported confirmed cases in the DRC'):t('potvrzených případů v DRK','confirmed cases in the DRC')));
    set('map-title',el('period').textContent);set('map-desc',el('metric').textContent+'. '+el('tabletitle').textContent);
    const unmapped=zones.filter(z=>!z.zs_uid).map(z=>z.zone+' ('+format(z.cumulative)+')');
    const notes=[];
    if(unmapped.length) notes.push(t('V národním součtu jsou i zóny bez ověřené hranice. Kumulativní počet: ','The national total includes zones without a verified boundary. Cumulative count: ')+unmapped.join(', ')+'.');
    if(recent && zones.some(z=>z.recent===null)) notes.push(t('U neúplných období je v tabulce počet za dostupné dny.','The table gives the observed count for incomplete periods.'));
    set('foot',notes.join(' '));
    for(const id of ['recent','cumulative']) el(id).setAttribute('aria-pressed',String(mode===id));
    const legend=[...[t('0 (dříve zasažená zóna)','0 (previously affected)'),'1–5','6–20','21–100','101–500','501+'].map((l,i)=>[l,colors[i]]).filter((_,i)=>i!==0 || zones.some(z=>z[mode]===0)),[unknown,grey]];
    if(zones.some(z=>z[mode]===null)) legend.push([incomplete,partial]);
    el('legend').replaceChildren();
    for(const [name,color] of legend){const div=document.createElement('div'),chip=document.createElement('i');chip.style.background=color;div.append(chip,name);el('legend').append(div);}
    for(const f of geo.features){const uid=f.properties.zs_uid,z=byID.get(uid),p=paths.get(uid);p.setAttribute('fill',z?(z[mode]===null?partial:colors[bin(z[mode])]):grey);p.firstChild.textContent=f.properties.zonesante+' · '+value(z);}
    el('thead').innerHTML='<tr><th>'+t('Zóna','Zone')+'</th><th>'+t('Provincie','Province')+'</th><th>'+t('Případy','Cases')+'</th></tr>';
    el('tbody').replaceChildren();
    for(const z of [...zones].sort((a,b)=>(b[mode]??-1)-(a[mode]??-1))){const row=el('tbody').insertRow();for(const cell of [z.zone,z.province,value(z)]) row.insertCell().textContent=cell;}
    detail();
  }
  for(const id of ['recent','cumulative']) el(id).onclick=()=>{mode=id;render();};
  el('zone').onchange=detail;el('extent').onclick=()=>{east=!east;extent();};
  extent();render();
}
initialize().catch(e=>{set('metric',t('Mapová data se nepodařilo načíst.','Map data could not be loaded.'));console.error(e);});
})();
