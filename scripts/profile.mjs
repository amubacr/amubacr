// Run "node scripts/profile.mjs" for an offline build, or add --sync in Actions.
// Only Node built-ins are needed. Run from the repository root.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const db = 'scripts/public.json'
let snapshot = JSON.parse(readFileSync(db, 'utf8'))
const sync = process.argv.includes('--sync')
if (sync) {
  const query = `query {
    user(login:"amubacr") {
      repositories(first: 1, privacy: PUBLIC, ownerAffiliations: [OWNER]) { totalCount }
      followers(first: 1) { totalCount }
      following(first: 1) { totalCount }
      starredRepositories(first: 1) { totalCount }
      contributionsCollection {
        contributionCalendar { weeks { contributionDays { date contributionCount } } }
      }
    }
  }`
  assert(process.env.GH_TOKEN, 'Actions token required')
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST', headers: {Authorization:'Bearer '+process.env.GH_TOKEN,
      'Content-Type':'application/json','User-Agent':'amubacr-profile'},
    body:JSON.stringify({query}), signal:AbortSignal.timeout(30000)
  })
  assert(res.ok, 'GitHub HTTP '+res.status)
  const {data,errors} = await res.json()
  if (errors?.length) throw Error(errors.map(e=>e.message).join(', '))
  const u = data.user
  const days = u.contributionsCollection.contributionCalendar.weeks
    .flatMap(w=>w.contributionDays).slice(-364)
  assert.equal(days.length,364)
  snapshot = {date:days.at(-1).date, counts:[u.repositories.totalCount,
    u.followers.totalCount,u.following.totalCount,u.starredRepositories.totalCount],
    weeks:Array.from({length:52},(_,i)=>days.slice(i*7,i*7+7)
      .reduce((n,d)=>n+d.contributionCount,0))}
}
const {date,counts,weeks}=snapshot
assert(/^\d{4}-\d{2}-\d{2}$/.test(date))
assert(counts.length===4 && [0,52].includes(weeks.length))
assert([...weeks,...counts].every(n=>Number.isSafeInteger(n)&&n>=0))

// SVG primitives. Keep all text and shapes local to the repository.
const cyan='#34e5ff', white='#edf6ff', mint='#58f4ae', muted='#96adc6',
  dim='#7997b0', purple='#b395ff', pink='#ff79b9', bg='#040811', edge='#164051'
let s='',W,H,m
const add = v=>{s+=v+'\n'}
const rect=(x,y,w,h,c,o=1)=>add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" opacity="${o}"/>`)
const path=(d,c,stroke='none',n=1)=>add(`<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${n}"/>`)
const line=(d,c,n=1)=>path(d,'none',c,n)
const dot=(x,y,r,c)=>add(`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`)
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const txt=(x,y,v,size=19,c=white,b=400,a='start',ls=0)=>add(`<text x="${x}" y="${y}" fill="${c}" font-size="${size}" font-weight="${b}" text-anchor="${a}" letter-spacing="${ls}">${esc(v)}</text>`)
function start(w,h,label){
  W=w; H=h; m=w===540
  s=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Consolas, 'Liberation Mono', 'Courier New', monospace">
<title>${esc(label)}</title>
<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#040811"/><stop offset=".65" stop-color="#10223d"/><stop offset="1" stop-color="#38255c"/></linearGradient>
<linearGradient id="sea" x2="0" y2="1"><stop stop-color="#0c2039"/><stop offset="1" stop-color="#040811"/></linearGradient>
<radialGradient id="glow"><stop stop-color="#1feaff" stop-opacity=".19"/><stop offset="1" stop-color="#1feaff" stop-opacity="0"/></radialGradient>
<pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#113141" stroke-width="1"/></pattern>
</defs>\n`
  rect(0,0,W,H,bg)
}
function finish(name,frame=true){
  if(frame){
    line(`M1 1H${W-1}V${H-1}H1Z`,edge,2)
    line(`M1 23V1H24 M${W-24} 1H${W-1}V23 M1 ${H-23}V${H-1}H24 M${W-24} ${H-1}H${W-1}V${H-23}`,cyan,3)
  }
  writeFileSync('assets/'+name+(m||W===135?'-mobile':'')+'.svg',s+'</svg>\n')
}
function heading(y,name,n){
  txt(32,y,'~/',26,cyan,700);txt(64,y,name,26,white,700)
  txt(W-32,y-2,'// 0'+n,16,dim,400,'end',1)
  rect(32,y+13,W-64,2,edge);rect(32,y+13,124,2,cyan)
}
function cmd(y,v){ txt(32,y,'$',20,mint,700);txt(57,y,v,18,muted) }
function card(x,y,w,h){
  path(`M${x} ${y}h${w-12}l12 12v${h-12}h-${w}Z`,'#07121f',edge,1.5)
  line(`M${x} ${y+13}v-13h14 M${x+w-12} ${y}l12 12`,cyan,2)
}
// Hand-drawn seven-row lettering, split into three colour channels.
const alphabet={
 A:[14,17,17,31,17,17,17], M:[17,27,21,21,17,17,17],
 U:[17,17,17,17,17,17,14], B:[30,17,17,30,17,17,30],
 C:[15,16,16,16,16,16,15], R:[30,17,17,30,20,18,17],
 F:[31,16,16,30,16,16,16], T:[31,4,4,4,4,4,4]
}
function title(x,y,k){
  let d=''
  for(const [i,l] of [...'AMUBACRAFT'].entries()) alphabet[l].forEach((row,j)=>{
    for(let col=0;col<5;col++) if(row&(16>>col)) d+='M'+((i*6+col)*k)+' '+j*k+'h'+k+'v'+k+'h-'+k+'Z'
  })
  for(const [dx,dy,c] of [[-3,0,cyan],[3,2,'#ff508d'],[0,0,white]]){
    add(`<g transform="translate(${x+dx} ${y+dy})">`); path(d,c);add('</g>')
  }
}
// A glass-sided PC and a sleeping cat.
function rig(){
  add('<g transform="translate(672 83)">')
  dot(107,142,170,'url(#glow)')
  path('M10 196L137 160L261 198L134 237Z','#0b2331')
  line('M0 204L133 246L258 209 M-12 214L36 229 M152 250L198 236','#19506a',2)
  path('M23 40L95 20L220 54L149 77Z','#193950','#47ccdf',2)
  path('M23 40L149 77V222L23 184Z','#0a1627','#47ccdf',2)
  path('M149 77L220 54V199L149 222Z','#101d33','#47ccdf',2)
  add('<g transform="matrix(1 .295 0 1 30 51)">')
  rect(0,0,111,125,'#061120')
  for(let i=0;i<7;i++) line('M6 '+(12+i*6)+'h19l8 8h27','#16455c',1.5)
  rect(30,19,40,40,'#142e45');rect(35,24,30,30,'#2b738c');rect(38,27,24,24,'#091929')
  txt(40,44,'>_',15,cyan,700)
  for(let i=0;i<3;i++) rect(78+i*8,12,4,49,[purple,pink,cyan][i])
  rect(7,72,94,21,'#14344c');rect(7,72,94,4,purple);rect(7,90,94,3,cyan)
  rect(0,103,111,22,'#193348')
  for(let i=0;i<8;i++) rect(6+i*5,110,2,8,'#050b1b')
  rect(88,112,14,3,mint);add('</g>')
  add('<g transform="matrix(1 -.317 0 1 184 87)">')
  for(let j=0;j<3;j++){
    const y=9+j*44
    dot(0,y,21,'#050b14');dot(0,y,19,[cyan,purple,pink][j]);dot(0,y,16,'#12233b')
    for(let a=0;a<6;a++)add(`<path transform="translate(0 ${y}) rotate(${60*a})" d="M1 -3 Q-5 -15 5 -15L11 -10Q3 -10 1 -3" fill="${[cyan,purple,pink][j]}" opacity=".72"/>`)
    dot(0,y,5,'#081525'); dot(0,y,2,white)
  }
  add('</g>')
  // Pixel cat on top
  const pixels=['  w   w               ','  ww ww               ','  wwpww    sssss      ',' wwwwwww  swwwwwss    ',' wwwwwwwwwwwwwwwwws   ',' wddwwddwwwwwwwwwws  s',' pwwpwwpwwwwwwwwss  ss','  ssssssswwwwssssssss ','   ww  ww ssssw       ']
  pixels.forEach((r,j)=>[...r].forEach((p,i)=>{if(p!==' ')rect(56+i*5,j*5,5,5,({w:'#d4f3ff',s:'#829fcb',p:pink,d:bg})[p])}))
  txt(77,-8,'z',15,muted,700);txt(91,-19,'Z',18,white,700)
  for(const [x,y] of [[4,20],[242,80],[11,150],[245,157],[191,11]])line(`M${x-5} ${y}h10m-5 -5v10`,cyan,2)
  add('</g>')
}
function hero(w){
  start(w, mWidth(w)?405:423,'AmubaCraft / Ahmat Framuja')
  const small=m
  if(!small){rect(642,43,316,295,'url(#grid)',.6);rig()}
  rect(2,2,W-4,38,'#081a25')
  txt(22,27,small?'SYS://AMUBACR':'SYS://AMUBACRAFT   /   NODE 01',16,cyan,700,'start',1)
  dot(W-202,21,8,'#123f3c');dot(W-202,21,4,mint)
  txt(W-20,27,'BANJARMASIN  ID',16,muted,400,'end',1)
  cmd(80,'whoami')
  title(35,104,small?7:9)
  let y=small?192:209
  txt(32,y,'Ahmat Framuja',24,white,700);txt(258,y,'@amubacr',20,cyan)
  const intro=small?['PC technician & Linux sysadmin','Part-time full-stack developer','Building tools for Adil Komputer']:['PC technician & Linux sysadmin','Part-time full-stack web developer','I build the catalog and tools at Adil Komputer.']
  intro.forEach((v,i)=>{txt(32,y+39+i*29,'>>',18,cyan,700);txt(68,y+39+i*29,v,small?21:20)})
  txt(32,y+132,'$',20,mint,700);rect(57,y+115,11,21,cyan)
  heading(H-30,'links',1)
  finish('identity')
}
function mWidth(w){return w===540}
function links(){
  const items=[
    ['email','Email','M2 5H30V26H2Z M2 5L16 17L30 5'],
    ['linkedin','LinkedIn','M3 12V29 M3 4V7 M12 29V12 M12 19Q14 12 21 12Q28 12 28 20V29'],
    ['instagram','Instagram','M10 2H22Q30 2 30 10V22Q30 30 22 30H10Q2 30 2 22V10Q2 2 10 2Z M23 16A7 7 0 1 1 9 16A7 7 0 1 1 23 16 M24 7V10'],
    ['kofi','Ko-fi','M2 7H24V20Q24 26 17 26H9Q2 26 2 20Z M24 8H27Q34 14 27 19H24 M7 13L13 19L19 13']
  ]
  for(const [id,label,icon] of items){
    start(240,86,label)
    card(8,8,224,70)
    add('<g transform="translate(24 29) scale(.88)">')
    line(icon,cyan,id==='linkedin'?5:3);add('</g>')
    txt(68,51,label,22,white,700);line('M203 36h9v9 M212 36l-10 10',muted,2)
    finish(id,false)
    start(135,86,label)
    card(4,5,127,76)
    add('<g transform="translate(55 13) scale(.78)">')
    line(icon,cyan,id==='linkedin'?5:3);add('</g>')
    txt(67,65,label,19,white,700,'middle')
    finish(id,false)
  }
}
function stats(w){
  start(w,mWidth(w)?338:230,'GitHub profile / '+date)
  heading(44,'stats',2);cmd(96,'gh api users/amubacr')
  const width=(w-64-(m?12:36))/(m?2:4)
  counts.forEach((v,i)=>{
    const x=32+(width+12)*(m?i%2:i),y=120+(m?Math.floor(i/2)*102:0)
    card(x,y,width,88)
    txt(x+16,y+28,['PUBLIC REPOS','FOLLOWERS','FOLLOWING','STARRED BY ME'][i],16,muted,400,'start',1)
    txt(x+15,y+69,v.toLocaleString('en-US'),35,cyan,700)
  })
  txt(W-32,94,date,16,dim,400,'end')
  finish('stats')
}
function project(w){
  start(w,mWidth(w)?726:568,'Adil Komputer / web catalog and admin dashboard')
  heading(44,'featured-project',3)
  cmd(97,'cd adil-komputer')
  txt(32,151,'ADIL KOMPUTER',m?36:42,white,700,'start',1)
  if(!m){txt(W-62,150,'adilkomp.com',22,cyan,700,'end');line('M912 137h13v13 M925 137l-13 13',cyan,2.5)}
  const rows=m?[
    'I built the web catalog and admin',
    'dashboard for our PC shop. Customers',
    'can check stock and order on WhatsApp.',
    'Staff can build PC bundles with prices',
    'and availability based on the parts.']:[
    'I built the web catalog and admin dashboard for our PC shop. Customers',
    'can check stock and order on WhatsApp. Staff can build PC bundles with',
    'prices and availability calculated from the individual parts.']
  rows.forEach((r,i)=>txt(32,193+i*28,r,20,'#c5d7e9'))
  const y=m?371:283
  if(m){txt(32,344,'adilkomp.com',20,cyan,700);line('M191 331h13v13 M204 331l-13 13',cyan,2.5)}
  const width=(W-88)/3
  ;[['6h','KLEDO SYNC'],['251','TEST CASES'],['2','ENVIRONMENTS']].forEach(([v,l],i)=>{
    let x=32+i*(width+12)
    card(x,y,width,86)
    txt(x+13,y+39,v,32,[cyan,purple,mint][i],700)
    txt(x+13,y+67,l,m?14:17,muted)
  })
  const a=y+121
  txt(32,a,'TEST SUITE',16,muted,700,'start',1)
  txt(W-32,a,'125 + 120 + 6',16,dim,400,'end')
  const bw=W-64
  let startX=32
  ;[[125,cyan],[120,purple],[6,mint]].forEach(([v,c])=>{
    const wid=Math.round(bw*v/251)
    rect(startX,a+15,wid-2,10,c);startX+=wid
  })
  const labs=m?['Categories','API','WhatsApp']:['Product categories','Server API','WhatsApp templates']
  labs.forEach((v,i)=>{
    const x=32+(m?[0,177,316]:[0,315,591])[i]
    rect(x,a+45,10,10,[cyan,purple,mint][i]);txt(x+18,a+56,v+' '+[125,120,6][i],m?16:18,white)
  })
  const line1=m?['React · Vite · Node.js · Express','PostgreSQL · Docker · Proxmox VE','Cloudflare R2 · GitHub Actions','Beta & production · Auto rollback']:['React · Vite · Node.js · Express · PostgreSQL · Docker · Proxmox VE','Cloudflare R2 · GitHub Actions · Beta & production with automatic rollback']
  line1.forEach((v,i)=>txt(32,a+104+i*29,v,m?20:18,muted))
  finish('project')
}
// Riverfront illustration. Only a synced calendar gets a contribution scale.
function city(w){
  const live=weeks.length===52
  start(w,mWidth(w)?446:440,live?'Weekly GitHub contributions':'Banjarmasin after dark')
  const horizon=H-93
  rect(2,65,W-4,horizon-65,'url(#sky)')
  heading(44,live?'contribution-city':'banjarmasin',4)
  cmd(99,live?'render-city --weeks 52':'TZ=Asia/Makassar date +%Z')
  const total=weeks.reduce((n,v)=>n+v,0)
  const label=live?total.toLocaleString('en-US')+' contributions':'After hours on the river'
  txt(32,143,label,m?24:26,white,700)
  if(live)txt(32,172,'One tower per week · Peak '+Math.max(...weeks),m?16:18,muted)
  let seed=742
  function rand(n){seed=seed*16807%2147483647;return Math.floor(seed*n/2147483647)}
  for(let i=0;i<105;i++)rect(rand(W-10)+5,116+rand(176),i%3?1:2,i%3?1:2,white,.28+rand(60)/100)
  dot(W-87,155,73,'url(#glow)')
  dot(W-87,155,23,'#d9fcff');dot(W-78,148,22,'#0c192d')
  const colors=['#32e0fe','#799df6','#b699ff','#ff81c6','#72f8db']
  rect(2,horizon,W-4,91,'url(#sea)')
  for(let x=4;x<W-24;x+=14+rand(9)){
    let h=rand(69)+23
    rect(x,horizon-h,19,h,'#10192d')
    for(let i=4;i<h;i+=8)if(rand(4)===0)rect(x+4,horizon-h+i,8,2,'#466490',.48)
  }
  // Cable-stayed bridge in the distance
  const mid=Math.round(W*.34)
  for(const x of [mid-71,mid+71]){
    for(let j=1;j<=7;j++)line(`M${x} ${horizon-133+j*6}l${-j*12} ${95-j*6} M${x} ${horizon-133+j*6}l${j*12} ${95-j*6}`,'#3e668a',1)
    rect(x-3,horizon-136,6,136,'#1e4666');rect(x-3,horizon-136,2,136,'#7bbccc');rect(x-2,horizon-140,4,3,pink)
  }
  rect(2,horizon-39,W-4,6,'#305173')
  rect(2,horizon-39,W-4,1,'#6cbbd0')
  const max=Math.max(1,...weeks),step=(W-32)/52
  for(let i=0;i<52;i++){
    const x=16+Math.floor(i*step),bw=Math.floor(step)-2
    const ht=live?6+Math.round(150*weeks[i]/max):Math.round((18+rand(84))*(i>7&&i<24?.48:1))+(i===35?65:0)
    const y=horizon-ht
    const color=live?(!weeks[i]?'#435676':colors[Math.floor(weeks[i]/max*4)]):colors[rand(5)]
    rect(x,y,bw,ht,'#060c1b')
    rect(x,y,2,ht,color,.42)
    rect(x,y,bw,2,color)
    if(!live&&ht>74){
      rect(x+3,y-6,bw-5,6,'#0a1624');rect(x+4,y-15,1,10,'#738dab');rect(x+3,y-16,3,3,pink)
    }
    for(let r=y+6;r<horizon-4;r+=6)
      for(let k=4;k<bw-1;k+=4) if(rand(3)) rect(x+k,r,2,3,color,.33+rand(60)/100)
    for(let j=1;j<17;j++)rect(x+rand(6)-3,horizon+j*3,rand(bw)+2,1+rand(2),color,(1-j/17)*.54)
  }
  rect(2,horizon,W-4,2,'#83edff',.58)
  for(let i=0;i<64;i++)rect(rand(W-38)+4,horizon+rand(48),rand(20)+5,1,'#70daf8',rand(48)/100)
  const boat=Math.round(W*.62)
  add(`<g transform="translate(${boat} ${horizon+21})">`)
  path('M0 0H94L80 9H12Z','#050913');rect(12,0,68,2,'#fca467')
  rect(23,-11,41,11,'#050913');rect(26,-9,35,6,'#fdb86d')
  for(let i=0;i<5;i++)rect(29+i*7,-10,2,8,bg)
  rect(19,-14,49,3,cyan);rect(72,-16,2,16,bg);dot(73,-17,2,pink)
  add('</g>')
  txt(32,H-20,live?'OLDEST  >  LATEST':'AMUBACRAFT  /  ID',15,muted,700,'start',1)
  txt(W-32,H-20,live?date:'UTC +08:00',15,cyan,700,'end',1)
  finish('river')
}
for(const w of [960,540]){hero(w);stats(w);project(w);city(w)}
links()
if(sync) writeFileSync(db,JSON.stringify(snapshot,null,2)+'\n')
