/* Palm Projects offer builder: ported from the client "Palm Projects" chat page.
   Builds the full A4 offer (cover, renders, master plan, close-up, layout, community, payment, schedule) in the browser. */
var BD_BLOB=id=>(window.BD_MEDIA_BASE||'/_blob/')+encodeURIComponent(id)+(window.BD_MEDIA_EXT||'');
var avail=[],availMeta=null,media=[],plans={},sample=null,db=null,knowledge='',hist=[];
const planKey=p=>norm(p).replace(/ /g,'_').slice(0,60)||'x';
function cell(v){return v==null?'':String(v).trim()}
const LOCK=/building|bldg|block|blk|phase|zone|cluster|neighbou?rhood|parcel|plot|مبنى|مبني|عمارة|عماره|بلوك|مرحلة|مرحله|زون|منطقة|منطقه|قطعة/i;
const PROJK=/project|compound|مشروع|كمبوند/i;
function rowKey(r){const ks=Object.keys(r);const lk=ks.find(k=>LOCK.test(k)&&cell(r[k]));if(lk)return cell(r[lk]);const ck=ks.find(k=>/code|كود/i.test(k)&&cell(r[k]))||ks.find(k=>/unit\s*(no|number)|رقم/i.test(k)&&cell(r[k]));return ck?cell(r[ck]):''}
function rowMatchesProject(r,proj){const p=norm(proj).split(' ').filter(w=>w.length>2&&!['palm','hills','the','de','la'].includes(w));const pk=Object.keys(r).find(k=>PROJK.test(k));const t=norm(pk?r[pk]:Object.values(r).join(' '))+' '+norm(r.Sheet||'');
 const abbr=(proj.match(/\(([^)]+)\)/)||[])[1];return (abbr&&t.split(' ').includes(norm(abbr)))||p.some(w=>t.split(' ').includes(w))}
function planFor(project){const k=planKey(project);if(plans[k])return plans[k];const q=norm(project);return Object.values(plans).find(p=>{const n=norm(p.project);return n.includes(q)||q.includes(n)||rowMatchesProject({p:project},p.project)})||null}
const fmt=n=>Math.round(n).toLocaleString('en-US');
const PALIAS={'phnc':'palm hills new cairo','palm hills new cairo':'palm hills new cairo','cleo':'palm hills new cairo','vdlc':'village de la capitale','village de la capitale':'village de la capitale','capitale':'village de la capitale','hrh':'hacienda ras el hekma','ras el hekma':'hacienda ras el hekma','hacienda ras el hekma':'hacienda ras el hekma','px':'px','p x':'px','jirian':'palm hills jirian','palm hills jirian':'palm hills jirian','alexandria':'palm hills alexandria','alex':'palm hills alexandria','palm hills alexandria':'palm hills alexandria','ritz':'palm hills ritz carlton','ritz carlton':'palm hills ritz carlton','palm hills ritz carlton':'palm hills ritz carlton','one':'palm hills one','ph one':'palm hills one','palm hills one':'palm hills one','crown':'the crown extension','the crown extension':'the crown extension','crown extension':'the crown extension','phnc commercial':'phnc commercial','palmet new cairo':'phnc commercial','palmet':'palmet','97':'97 hills','97 hills':'97 hills','bamboo':'bamboo iii','bamboo iii':'bamboo iii','bamboo 3':'bamboo iii','waters':'hacienda waters','hacienda waters':'hacienda waters','blue':'hacienda blue','hacienda blue':'hacienda blue','heneish':'hacienda heneish','hacienda heneish':'hacienda heneish','badya':'badya','capital gardens':'capital gardens','palm parks':'palm parks'};
function canonProj(s){const n=String(s||'').toLowerCase().replace(/\(.*?\)/g,' ').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();if(PALIAS[n])return PALIAS[n];const ab=(String(s).match(/\(([^)]+)\)/)||[])[1];if(ab&&PALIAS[ab.toLowerCase()])return PALIAS[ab.toLowerCase()];const k=Object.keys(PALIAS).filter(a=>a.length>3).sort((a,b)=>b.length-a.length).find(a=>n.includes(a));return k?PALIAS[k]:n}
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g,' ').trim();
let pdfjsP=null;
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
const loadImg=src=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src});
function drawMarks(g,W,H,pins,focus,scale){const base=Math.min(W,H);const R=Math.max(4,Math.round(base*0.0065*scale)),fs=Math.max(11,Math.round(base*0.012*scale));g.font='700 '+fs+'px Schibsted Grotesk, Arial, sans-serif';g.textBaseline='middle';
 const seen={};pins.forEach(p=>{const on=!focus||focus.includes(p);if(!on)return;const sk=p.x+','+p.y;if(seen[sk])return;seen[sk]=1;const x=p.x/100*W,y=p.y/100*H;
  g.beginPath();g.arc(x,y,R*2.6,0,Math.PI*2);g.lineWidth=Math.max(2,R*0.45);g.strokeStyle='rgba(225,0,0,.95)';g.stroke();
  g.beginPath();g.arc(x,y,R*0.55,0,Math.PI*2);g.fillStyle='#e00000';g.fill();
  if(focus&&focus.length<=3){const t=p.spot||p.label,tw=g.measureText(t).width,pad=fs*0.4,bx=Math.min(Math.max(x+R*3.4,4),W-tw-pad*2-4),by=Math.min(Math.max(y-R*3.4-fs*1.4,4),H-fs*1.6-4);
   g.fillStyle='rgba(20,17,15,.8)';g.fillRect(bx,by,tw+pad*2,fs*1.5);g.fillStyle='#fff';g.fillText(t,bx+pad,by+fs*0.78)}})}
async function markedImage(m,pins,focus){const im=await loadImg(await planURL(m));const W=im.naturalWidth,H=im.naturalHeight;const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.drawImage(im,0,0);
 drawMarks(g,W,H,pins,focus,1);return new Promise(r=>c.toBlob(r,'image/jpeg',0.88))}
async function zoomImage(m,p){const im=await loadImg(await planURL(m));const W=im.naturalWidth,H=im.naturalHeight;const span=Math.min(W,H)*0.32;const cx=p.x/100*W,cy=p.y/100*H;
 const x0=Math.max(0,Math.min(W-span,cx-span/2)),y0=Math.max(0,Math.min(H-span,cy-span/2));const out=1200;const c=document.createElement('canvas');c.width=out;c.height=out;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,x0,y0,span,span,0,0,out,out);
 const q={...p,x:(cx-x0)/span*100,y:(cy-y0)/span*100};drawMarks(g,out,out,[q],[q],1.4);return new Promise(r=>c.toBlob(r,'image/jpeg',0.9))}
async function showUnitLocation(m,pins,focus,label){const d=document.createElement('div');d.className='m a';const cap=document.createElement('div');cap.textContent='📍 '+m.project+' – '+label;d.appendChild(cap);$('log').appendChild(d);
 try{if(focus&&focus.length&&focus.length<=3){const zb=await zoomImage(m,focus[0]);const zc=document.createElement('div');zc.className='note';zc.textContent='Close-up: what is around the unit';d.appendChild(zc);addImg(d,URL.createObjectURL(zb),label+' close-up')}
  const b=await markedImage(m,pins,focus);const fc=document.createElement('div');fc.className='note';fc.textContent='Full master plan';d.appendChild(fc);addImg(d,URL.createObjectURL(b),label)}catch(e){cap.textContent+=' (could not load the map)'}$('log').scrollTop=1e9}
const planCache={};
function isPlanFile(m){return (m.type||'').startsWith('image/')||m.type==='application/pdf'}
async function planURL(m){const u=BD_BLOB(m.assetId);if((m.type||'').startsWith('image/'))return u;
 if(!planCache[m.assetId])planCache[m.assetId]=(async()=>{const r=await fetch(u);if(!r.ok)throw new Error('load');const {blobs}=await pdfToBlobs(await r.arrayBuffer(),1,4500);return URL.createObjectURL(blobs[0])})().catch(e=>{delete planCache[m.assetId];throw e});
 return planCache[m.assetId]}
async function aiLocate(m,unit){try{if(!sample)return null;const lim=await sample.limits();if(!lim||!lim.images)return null;
 const im=await loadImg(await planURL(m));const sc=Math.min(1,2000/Math.max(im.naturalWidth,im.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*sc);c.height=Math.round(im.naturalHeight*sc);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',0.9));
 const v=await sample.json('This image is a real-estate project master plan. Find where "'+String(unit).slice(0,80)+'" is on it: a building number, block, phase, zone or unit label printed on the plan or in its legend. Reply with JSON only: {"found":true|false,"x":<percent from left edge 0-100>,"y":<percent from top edge 0-100>,"read":"<the exact label you read there>"}. Say found:true only if you can actually read that label (or its legend number) on the plan.',{images:[blob],modelTier:'complex',cache:false});
 if(v&&v.found&&isFinite(v.x)&&isFinite(v.y)&&v.x>=0&&v.x<=100&&v.y>=0&&v.y<=100)return{x:+v.x,y:+v.y,label:String(v.read||unit).slice(0,40)};return null}catch(e){return null}}
function decodeUnit(code){const c=String(code||'').toUpperCase().trim();let m;
 if((m=c.match(/^([A-Z0-9 ]+?)-BL([A-Z])-(\d{2})(\d)(\d+)(?:-(M))?$/)))return{project_code:m[1],kind:'apartment',building_type:m[2],building:+m[3],floor:+m[4],floor_text:+m[4]===0?'ground floor':('floor '+m[4]),apartment:+m[5],text:'Building '+m[2]+' no. '+(+m[3])+', '+(+m[4]===0?'ground floor':'floor '+m[4])+', apartment '+(+m[5])};
 if((m=c.match(/^([A-Z0-9 ]+?)-BL([A-Z])-(\d{2})([A-Z])(\d)(\d+)/)))return{project_code:m[1],kind:'apartment',building_type:m[2],building:+m[3],text:'Building '+m[2]+' no. '+(+m[3])+' (floor and apartment: the sales manager will confirm)'};
 if((m=c.match(/^([A-Z0-9 ]+?)-(VL[A-Z0-9]?)-(\d+)/)))return{project_code:m[1],kind:'villa',villa_type:m[2].replace('VL','Villa '),plot:m[3],text:m[2].replace('VL','Villa type ')+', villa no. '+m[3]};
 if((m=c.match(/^([A-Z0-9 ]+?)-(TH[A-Z0-9]?)-(\d+)-(\d+)/)))return{project_code:m[1],kind:'townhouse',townhouse_type:m[2],block:m[3],unit:+m[4],text:'Townhouse '+m[2]+', block '+m[3]+', unit '+(+m[4])};
 return null}
async function locateApt(m,dec){const fl=dec.floor===0?'Ground Floor':'Typical Floor';const key=(dec.floor===0?'g':'t')+'-'+dec.apartment;const cache=m.aptPins||{};if(cache[key])return cache[key];
 if(!sample)return null;let lim=null;try{lim=await sample.limits()}catch(e){}if(!lim||!lim.images)return null;
 const im=await loadImg(await planURL(m));const W=im.naturalWidth,H=im.naturalHeight;const n2=String(dec.apartment).padStart(2,'0');
 const g=2,tw=W/g,th=H/g,ov=0.15;
 for(let gy=0;gy<g;gy++)for(let gx=0;gx<g;gx++){const x0=Math.max(0,(gx-ov)*tw),y0=Math.max(0,(gy-ov)*th),x1=Math.min(W,(gx+1+ov)*tw),y1=Math.min(H,(gy+1+ov)*th),cw=x1-x0,ch=y1-y0,sc=Math.min(3,1800/Math.max(cw,ch));
  const c=document.createElement('canvas');c.width=Math.round(cw*sc);c.height=Math.round(ch*sc);const cx=c.getContext('2d');cx.imageSmoothingQuality='high';cx.drawImage(im,x0,y0,cw,ch,0,0,c.width,c.height);const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',0.92));
  let v=null;try{v=await sample.json('This is part of an apartment-building floor plan page ("'+(m.unitType||'')+'"). It may show a "Ground Floor" plan and a "Typical Floor" plan. Each apartment has a small number label printed inside it (e.g. "01", "02", "05"). Find apartment number '+n2+' (or '+dec.apartment+') on the '+fl+' plan, if that plan and label are visible in THIS image. Reply JSON only: {"found":true|false,"x":<center of that apartment, percent from left of THIS image>,"y":<percent from top>}. found:true only if you can actually read the label on the '+fl+' plan here.',{images:[blob],modelTier:'complex',cache:false})}catch(e){}
  if(v&&v.found&&isFinite(v.x)&&isFinite(v.y)&&v.x>=0&&v.x<=100&&v.y>=0&&v.y<=100){const p={x:+(((x0+v.x/100*cw)/W)*100).toFixed(2),y:+(((y0+v.y/100*ch)/H)*100).toFixed(2)};
   if(db){try{await db.doc('media/'+m.id).update({['aptPins']:{...cache,[key]:p}})}catch(e){}}return p}}
 return null}
async function showAptOnLayout(m,dec,code){const p=await locateApt(m,dec);if(!p)return false;const pin={x:p.x,y:p.y,label:code,spot:'Apt '+dec.apartment+(dec.floor===0?' – ground':' – floor '+dec.floor)};
 const d=document.createElement('div');d.className='m a';const cap=document.createElement('div');cap.textContent='🏠 '+code+' – '+dec.text;d.appendChild(cap);$('log').appendChild(d);
 try{const zb=await zoomImage(m,pin);const zc=document.createElement('div');zc.className='note';zc.textContent='Your apartment (close-up)';d.appendChild(zc);addImg(d,URL.createObjectURL(zb),code);
  const b=await markedImage(m,[pin],[pin]);const fc=document.createElement('div');fc.className='note';fc.textContent='Full floor plan';d.appendChild(fc);addImg(d,URL.createObjectURL(b),code)}catch(e){}
 $('log').scrollTop=1e9;return true}
function unitLoc(code){const c=norm(code);for(const m of media){for(const p of (m.pins||[])){if(norm(p.label)===c&&p.loc)return{score:p.loc.score,tags:p.loc.tags,why:p.loc.why,spot:p.spot||p.label}}}return null}
function priceKey(r){const ks=Object.keys(r);return ks.find(k=>/total\s*with\s*finishing/i.test(k))||ks.find(k=>/grand\s*total/i.test(k))||ks.find(k=>/price|total|سعر/i.test(k))}
function codeOf(r){const ck=Object.keys(r).find(k=>/code|كود/i.test(k));return ck?cell(r[ck]):''}
function numOf(v){const n=parseFloat(String(v).replace(/[^0-9.]/g,''));return isNaN(n)?null:n}
function projOf(r){const pc=Object.keys(r).find(k=>/^project$/i.test(k.trim()));return pc?cell(r[pc]):''}
function yearlyValues(project,price){const plan=planFor(project);if(!plan||!price||!Array.isArray(plan.rows)||!plan.rows.length)return null;
 const M={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};const mo=d=>{const m=String(d||'').toLowerCase().match(/([a-z]{3})[^a-z0-9]*(\d{2,4})/);if(!m||M[m[1]]==null)return null;let y=+m[2];if(y<100)y+=2000;return y*12+M[m[1]]};
 const first=plan.rows.map(r=>mo(r.date)).find(x=>x!=null);const years=[];plan.rows.forEach((r,i)=>{const m=mo(r.date);const yi=first!=null&&m!=null?Math.floor((m-first)/12):Math.floor(i/12);years[yi]=(years[yi]||0)+r.frac*price});
 return{down:plan.rows[0].frac*price,downPct:plan.rows[0].frac*100,years:years.map((v,i)=>({year:i+1,amount:v||0})),total_years:years.length}}
const MON3={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
function pmo(d){const m=String(d||'').toLowerCase().match(/([a-z]{3})[^a-z0-9]*(\d{2,4})/);if(!m||MON3[m[1]]==null)return null;let y=+m[2];if(y<100)y+=2000;return y*12+MON3[m[1]]}
function shiftPlan(plan){const rows=(plan&&plan.rows)||[];const first=rows.map(r=>pmo(r.date)).find(x=>x!=null);const t=new Date();
 return{...plan,rows:rows.map((r,i)=>{const m=pmo(r.date);const off=first!=null&&m!=null?m-first:i;const y=t.getFullYear(),mo=t.getMonth()+off;const dim=new Date(y,mo+1,0).getDate();const d=new Date(y,mo,Math.min(t.getDate(),dim));return{...r,d,date:odate(d)}})}}
const MN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];function odate(d){return String(d.getDate()).padStart(2,'0')+' '+MN[d.getMonth()]+' '+d.getFullYear()}
function rowVal(r,re){const k=Object.keys(r).find(x=>re.test(x));return k?cell(r[k]):''}
async function findPin(project,code){const pl=media.filter(m=>/master/i.test(m.kind||'')&&isPlanFile(m)&&canonProj(m.project)===canonProj(project));if(!pl.length)return null;
 const row=avail.find(r=>norm(codeOf(r))===norm(code));const k=row?norm(rowKey(row)):'';const c=norm(code);
 for(const m of pl){const ps=m.pins||[];const p=ps.find(p=>norm(p.label)===c)||(k&&ps.find(p=>norm(p.label)===k||norm(p.spot||'')===k));if(p)return{m,p}}
 if(row&&k){for(const m of pl){const p=await aiLocate(m,rowKey(row));if(p)return{m,p,approx:true}}}
 return{m:pl[0],p:null}}
async function findLayout(project,r,code){let c=media.filter(m=>m.kind==='Layout'&&(m.type||'').startsWith('image/')&&canonProj(m.project)===canonProj(project));if(!c.length||!sample)return null;
 const want=Object.entries(r).filter(([k])=>/category|type|area|bed|stage/i.test(k)).map(([k,v])=>k+': '+v).join('; ');let n=-1;
 try{const v=await sample.json('Pick the ONE brochure layout page that matches this unit. UNIT: '+want+'\nLAYOUT PAGES: '+JSON.stringify(c.map((m,i)=>({n:i,unit_type:m.unitType||'',bedrooms:m.bedrooms,area:m.area||'',desc:m.desc||''})))+'\nReply JSON only: {"page":<n, or -1 if none really matches>}',{modelTier:'quick',cache:false});n=+(v&&v.page)}catch(e){}
 if(!(n>=0&&n<c.length))return null;const m=c[n];const dec=decodeUnit(code);let pin=null;
 if(dec&&dec.kind==='apartment'&&isFinite(dec.apartment)&&isFinite(dec.floor)){try{const p=await locateApt(m,dec);if(p)pin={x:p.x,y:p.y,label:code,spot:'Apt '+dec.apartment}}catch(e){}}
 return{m,pin}}
const OPW=1240,OPH=1754,OBR='#7a1f2b',OGD='#a8834a',OBG='#f6f1e8',OLN='#d8cbb5';
function opg(){const c=document.createElement('canvas');c.width=OPW;c.height=OPH;const g=c.getContext('2d');g.fillStyle=OBG;g.fillRect(0,0,OPW,OPH);return{c,g}}
function ohead(g,k,t){g.textAlign='left';g.fillStyle=OGD;g.font='600 20px Arial, sans-serif';g.fillText(String(k).toUpperCase(),70,90);g.fillStyle=OBR;g.font='700 46px Georgia, serif';g.fillText(t,70,148);g.fillStyle=OGD;g.fillRect(70,166,90,4)}
function ofoot(g,n){g.strokeStyle=OLN;g.lineWidth=1;g.beginPath();g.moveTo(70,OPH-80);g.lineTo(OPW-70,OPH-80);g.stroke();g.fillStyle=OBR;g.font='18px Arial, sans-serif';g.textAlign='left';g.fillText('Palm Hills Developments',70,OPH-50);g.textAlign='right';g.fillText(String(n),OPW-70,OPH-50);g.textAlign='left'}
function owrap(g,t,x,y,w,lh){const ws=String(t||'').split(/\s+/);let line='';for(const wd of ws){const s=line?line+' '+wd:wd;if(g.measureText(s).width>w&&line){g.fillText(line,x,y);y+=lh;line=wd}else line=s}if(line){g.fillText(line,x,y);y+=lh}return y}
async function ofit(g,src,x,y,w,h,cover){try{const im=await loadImg(src);const s=cover?Math.max(w/im.naturalWidth,h/im.naturalHeight):Math.min(w/im.naturalWidth,h/im.naturalHeight);const dw=im.naturalWidth*s,dh=im.naturalHeight*s;g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.fillStyle='#fff';g.fillRect(x,y,w,h);g.drawImage(im,x+(w-dw)/2,y+(h-dh)/2,dw,dh);g.restore();return true}catch(e){return false}}
function obox(g,x,y,w,h,lab,val,sub,dark){g.fillStyle=dark?OBR:'#fff';g.fillRect(x,y,w,h);g.strokeStyle=dark?OBR:OLN;g.lineWidth=1.5;g.strokeRect(x,y,w,h);g.textAlign='left';g.fillStyle=dark?'#f0d3a6':OGD;g.font='600 15px Arial, sans-serif';g.fillText(String(lab).toUpperCase(),x+14,y+28);g.fillStyle=dark?'#fff':OBR;g.font='700 28px Georgia, serif';owrap(g,val,x+14,y+64,w-28,30);if(sub){g.fillStyle=dark?'#f3e6d6':'#6b655e';g.font='15px Arial, sans-serif';owrap(g,sub,x+14,y+h-30,w-28,18)}}
const blobURL=b=>URL.createObjectURL(b);
function bdGroup(t){t=String(t||'').toLowerCase();if(/town|twin|tow?nhouse/.test(t))return 'th';if(/villa|standalone|stand alone|family home|beach home|palace/.test(t))return 'villa';if(/chalet|cabin|water residence/.test(t))return 'chalet';if(/office|clinic|retail|commercial|shop/.test(t))return 'com';return 'apt'}
const BD_KW={apt:/apartment|residential building|storey building|building [a-e]\b|duplex|penthouse|loft/,villa:/villa|standalone/,th:/town ?house|twin/,chalet:/chalet|cabin|beach|sea/,com:/office|commercial|retail|clinic|mall/};
function bdRankPhotos(photos,r,code){try{const t=[rowVal(r,/categor/i),rowVal(r,/unit\s*type/i)].join(' ');const g=bdGroup(t);const bm=/-BL([A-Z])-/.exec(code||'');const bl=bm?bm[1].toLowerCase():null;
 const sc=m=>{const d=String(m.desc||m.name||'').toLowerCase();let s=0;if(/reference|landmark|burj|dubai|opera|cover|table of contents|location map|road map|school|sports|logo|developer|team|award/.test(d))s-=20;
  if(BD_KW[g].test(d))s+=6;for(const k in BD_KW)if(k!==g&&BD_KW[k].test(d)&&!BD_KW[g].test(d))s-=5;
  const mb=/building ([a-e])\b/.exec(d);if(mb&&bl){s+=mb[1]===bl?8:-3}if(/render|exterior|facade|façade|look and feel|official site/.test(d))s+=1;return s};
 const k=photos.map((m,i)=>({m,i,s:sc(m)}));k.sort((a,b)=>b.s-a.s||a.i-b.i);k.forEach((x,i)=>photos[i]=x.m)}catch(e){}}
async function buildOfferPages(project,r,o,st){const code=codeOf(r),pk=priceKey(r),pr=numOf(r[pk]),dec=decodeUnit(code),loc=unitLoc(code);const pages=[];const P=project||projOf(r)||'';
 const photos=media.filter(m=>m.kind==='Photo'&&canonProj(m.project)===canonProj(P)&&(m.type||'').startsWith('image/')).sort((a,b)=>(a.ts||0)-(b.ts||0));bdRankPhotos(photos,r,code);
 const today=odate(new Date());
 const cat=rowVal(r,/categor/i),ut=rowVal(r,/unit\s*type/i),bua=rowVal(r,/built\s*area/i),land=rowVal(r,/land\s*area/i),gard=rowVal(r,/garden|outdoor/i),roof=rowVal(r,/^roof\s*area/i),pent=rowVal(r,/penthouse/i),dl=rowVal(r,/planned\s*delivery/i)||rowVal(r,/delivery/i),fin=rowVal(r,/finishing\s*specs/i),stage=rowVal(r,/^stage$/i);
 const outdoor=[numOf(gard)?'Garden '+gard+' m²':'',numOf(roof)?'Roof '+roof+' m²':'',numOf(pent)?'Penthouse '+pent+' m²':'',numOf(land)?'Land '+land+' m²':''].filter(Boolean).join(' · ')||'—';
 const plan=planFor(P);const sp=plan&&pr?shiftPlan(plan):null;const pby=pricesByYears(P,pr);
 // 1 cover
 if(st)st.textContent='Preparing the offer… (1/5)';
 {const {c,g}=opg();ohead(g,'Unit offer · '+today,P);if(photos[0])await ofit(g,BD_BLOB(photos[0].assetId),70,195,OPW-140,560,true);
  let y=815;g.fillStyle=OGD;g.font='600 18px Arial, sans-serif';g.fillText([P,stage].filter(Boolean).join(' · ').toUpperCase(),70,y);y+=58;g.fillStyle=OBR;g.font='700 54px Georgia, serif';g.fillText(code,70,y);y+=40;
  g.fillStyle='#8a5a2b';g.font='600 22px Arial, sans-serif';y=owrap(g,[cat||ut,dec&&dec.text].filter(Boolean).join(' · '),70,y,OPW-140,28)+10;
  const bw=(OPW-140-36)/4;[['Built-up area',numOf(bua)?bua+' m²':'—',''],['Outdoor',outdoor.split(' · ')[0],outdoor.split(' · ').slice(1).join(' · ')],['Finishing',fin||'—',''],['Delivery',dl?dl.slice(0,10):'—','Planned']].forEach((b,i)=>obox(g,70+i*(bw+12),y,bw,130,b[0],b[1],b[2],false));y+=148;
  const yv=yearlyValues(P,pr);const pb=[['Price · full plan',pr?'EGP '+fmt(pr):'On request','Subject to confirmation']];pby.slice(0,1).forEach(x=>pb.push(['Price · '+(x.years?x.years+'-year plan':'cash'),'EGP '+fmt(x.price),x.discount+'% below full plan']));
  if(yv){pb.push(['First payment','EGP '+fmt(yv.down),yv.downPct.toFixed(1)+'% at booking']);if(yv.years[0])pb.push(['Paid in year 1','EGP '+fmt(yv.years[0].amount),yv.total_years+' years in total'])}
  const pw=(OPW-140-12*(pb.length-1))/pb.length;pb.forEach((b,i)=>obox(g,70+i*(pw+12),y,pw,140,b[0],b[1],b[2],true));y+=175;
  g.fillStyle=OGD;g.font='600 18px Arial, sans-serif';g.fillText('WHY THIS UNIT',70,y);y+=32;g.fillStyle='#2a2420';g.font='21px Arial, sans-serif';
  const why=String(o&&o.why_en||'').split('|').map(s=>s.trim()).filter(Boolean);if(loc)why.push('Location '+loc.score+'/5: '+(loc.tags||[]).join(', ')+(loc.why?' – '+loc.why:''));
  for(const w of why.slice(0,5)){y=owrap(g,'•  '+w,70,y,OPW-140,28)+4}
  y=Math.max(y+10,OPH-205);g.fillStyle=OBR;g.font='700 26px Georgia, serif';g.fillText('Ready to book? Our sales team will contact you.',70,y);
  g.fillStyle='#6b655e';g.font='16px Arial, sans-serif';const au=availMeta&&availMeta.updated?new Date(availMeta.updated):null;g.fillText('All prices are subject to confirmation at booking.'+(au&&!isNaN(au)?' Availability as of '+odate(au)+'.':''),70,y+34);
  ofoot(g,1);pages.push(c)}
 // 2 renders
 if(photos.length>1){const {c,g}=opg();ohead(g,P,'Facades & renders');const ph=photos.slice(1,3);const h=ph.length>1?(OPH-195-140-30)/2:OPH-195-140;for(let i=0;i<ph.length;i++)await ofit(g,BD_BLOB(ph[i].assetId),70,195+i*(h+30),OPW-140,h,true);ofoot(g,pages.length+1);pages.push(c)}
 // 3 master plan + close-up
 if(st)st.textContent='Preparing the offer… (2/5)';
 let fp=null;try{fp=await findPin(P,code)}catch(e){}
 if(fp){{const {c,g}=opg();ohead(g,'Location · zoom out','Master plan');let src;try{src=fp.p?blobURL(await markedImage(fp.m,[fp.p],[fp.p])):await planURL(fp.m)}catch(e){}if(src)await ofit(g,src,70,195,OPW-140,OPH-195-200,false);g.fillStyle='#6b655e';g.font='18px Arial, sans-serif';owrap(g,fp.p?'Red mark: '+code+(fp.approx?' (approximate, the sales team confirms the exact unit)':''):'Your sales team will confirm the exact unit location.',70,OPH-160,OPW-140,24);ofoot(g,pages.length+1);pages.push(c)}
  if(fp.p){const {c,g}=opg();ohead(g,'Location · close-up','Your building');try{await ofit(g,blobURL(await zoomImage(fp.m,fp.p)),70,195,OPW-140,OPW-140,false)}catch(e){}let y=195+OPW-140+50;g.fillStyle='#2a2420';g.font='21px Arial, sans-serif';
   if(dec)y=owrap(g,dec.text,70,y,OPW-140,28);if(loc)owrap(g,'Location '+loc.score+'/5 · '+(loc.tags||[]).join(', ')+(loc.why?' – '+loc.why:''),70,y+6,OPW-140,28);ofoot(g,pages.length+1);pages.push(c)}}
 // 4 layout
 if(st)st.textContent='Preparing the offer… (3/5)';
 let lay=null;try{lay=await findLayout(P,r,code)}catch(e){}
 if(lay){const {c,g}=opg();ohead(g,'Layout',lay.m.unitType||cat||'Unit layout');try{if(lay.pin){await ofit(g,blobURL(await zoomImage(lay.m,lay.pin)),70,195,(OPW-160)/2,(OPW-160)/2,false);await ofit(g,blobURL(await markedImage(lay.m,[lay.pin],[lay.pin])),70+(OPW-160)/2+20,195,(OPW-160)/2,(OPW-160)/2,false);await ofit(g,BD_BLOB(lay.m.assetId),70,195+(OPW-160)/2+30,OPW-140,OPH-195-(OPW-160)/2-30-140,false)}else await ofit(g,BD_BLOB(lay.m.assetId),70,195,OPW-140,OPH-195-160,false)}catch(e){}
  ofoot(g,pages.length+1);pages.push(c)}
 // 5 community
 if(photos.length>3){const {c,g}=opg();ohead(g,P,'Life in the community');const ph=photos.slice(3,7);const w=(OPW-160)/2,h=(OPH-195-160-20)/2;for(let i=0;i<ph.length;i++)await ofit(g,BD_BLOB(ph[i].assetId),70+(i%2)*(w+20),195+Math.floor(i/2)*(h+20),w,h,true);ofoot(g,pages.length+1);pages.push(c)}
 // 6 payment
 if(st)st.textContent='Preparing the offer… (4/5)';
 {const {c,g}=opg();ohead(g,'Company plan','Payment plan');let y=195;
  if(sp){const rows=sp.rows.filter(x=>!/maint/i.test(x.label)),mrows=sp.rows.filter(x=>/maint/i.test(x.label)),first=rows[0],last=rows[rows.length-1];const yrs=Math.ceil(((last.d-first.d)/(365.25*864e5))||0)||'';const bw=(OPW-140-24)/3;
   [['Unit price','EGP '+fmt(pr),''],['First payment','EGP '+fmt(first.frac*pr),(first.frac*100).toFixed(2)+'% on booking'],['Last payment',last.date,rows.length+' payments'+(yrs?' · ~'+yrs+' years':'')]].forEach((b,i)=>obox(g,70+i*(bw+12),y,bw,140,b[0],b[1],b[2],true));y+=175;
   if(pby.length){g.fillStyle='#2a2420';g.font='20px Arial, sans-serif';y=owrap(g,'Price by plan: full plan EGP '+fmt(pr)+' · '+pby.map(x=>(x.years?x.years+' years':'Cash')+' EGP '+fmt(x.price)+' (−'+x.discount+'%)').join(' · '),70,y,OPW-140,28)+14}
   const byY={};rows.forEach(x=>{const k=x.d.getFullYear();byY[k]=(byY[k]||0)+x.frac*pr});g.fillStyle=OGD;g.font='600 18px Arial, sans-serif';g.fillText('PAID PER CALENDAR YEAR',70,y+10);y+=26;const y0=y;
   g.fillStyle=OBR;g.fillRect(70,y,560,36);g.fillStyle='#fff';g.font='700 18px Arial, sans-serif';g.fillText('Year',84,y+24);g.textAlign='right';g.fillText('%',470,y+24);g.fillText('EGP',616,y+24);g.textAlign='left';y+=36;
   Object.keys(byY).sort().slice(0,22).forEach((k,i)=>{g.fillStyle=i%2?'#fff':'#efe7da';g.fillRect(70,y,560,32);g.fillStyle='#2a2420';g.font='18px Arial, sans-serif';g.fillText(k,84,y+22);g.textAlign='right';g.fillText((byY[k]/pr*100).toFixed(2)+'%',470,y+22);g.fillText(fmt(byY[k]),616,y+22);g.textAlign='left';y+=32});
   if(mrows.length){let my=y0;const mx=670,mw=OPW-70-mx;g.fillStyle=OGD;g.font='600 18px Arial, sans-serif';g.fillText('MAINTENANCE DEPOSIT',mx,my-16);g.fillStyle=OBR;g.fillRect(mx,my,mw,36);g.fillStyle='#fff';g.font='700 18px Arial, sans-serif';g.fillText('Date',mx+14,my+24);g.textAlign='right';g.fillText('%',mx+mw-150,my+24);g.fillText('EGP',mx+mw-14,my+24);g.textAlign='left';my+=36;
    mrows.forEach((x,i)=>{g.fillStyle=i%2?'#fff':'#efe7da';g.fillRect(mx,my,mw,32);g.fillStyle='#2a2420';g.font='18px Arial, sans-serif';g.fillText(x.date,mx+14,my+22);g.textAlign='right';g.fillText((x.frac*100).toFixed(2)+'%',mx+mw-150,my+22);g.fillText(fmt(x.frac*pr),mx+mw-14,my+22);g.textAlign='left';my+=32});
    const mt=mrows.reduce((a,x)=>a+x.frac,0);g.fillStyle='#2a2420';g.font='700 18px Arial, sans-serif';g.fillText('Total',mx+14,my+22);g.textAlign='right';g.fillText((mt*100).toFixed(2)+'%',mx+mw-150,my+22);g.fillText(fmt(mt*pr),mx+mw-14,my+22);g.textAlign='left'}
   const cov=rows.reduce((a,x)=>a+x.frac,0);g.fillStyle='#6b655e';g.font='16px Arial, sans-serif';owrap(g,'From the company payment sheet. Dates start from today ('+first.date+') as the booking date.'+(mrows.length?' Maintenance deposit is in addition to the unit price.':'')+' Subject to confirmation at booking.'+(Math.abs(cov-1)>0.02?' Installments cover '+(cov*100).toFixed(1)+'% of the price.':''),70,OPH-150,OPW-140,22)}
  else{g.fillStyle='#2a2420';g.font='24px Arial, sans-serif';y=owrap(g,pr?'Unit price: EGP '+fmt(pr)+' (subject to confirmation).':'',70,y+20,OPW-140,32);owrap(g,'The company payment sheet for this unit will be shared by our sales team.',70,y+10,OPW-140,32)}
  ofoot(g,pages.length+1);pages.push(c)}
 // 7 schedule
 if(sp){const rows=sp.rows.filter(x=>!/maint/i.test(x.label)),per=90;for(let s=0;s<rows.length;s+=per){const {c,g}=opg();ohead(g,'Payment schedule · page '+(s/per+1)+' of '+Math.ceil(rows.length/per),'Full payment schedule');const part=rows.slice(s,s+per);
   [0,1].forEach(col=>{const x=70+col*((OPW-140)/2+10),w=(OPW-140)/2-10;let y=195;g.fillStyle=OBR;g.fillRect(x,y,w,32);g.fillStyle='#fff';g.font='700 16px Arial, sans-serif';g.fillText('#',x+10,y+22);g.fillText('Date',x+60,y+22);g.textAlign='right';g.fillText('EGP',x+w-10,y+22);g.textAlign='left';y+=32;
    part.slice(col*45,col*45+45).forEach((x2,j)=>{const n=s+col*45+j+1;g.fillStyle=j%2?'#fff':'#efe7da';g.fillRect(x,y,w,28);g.fillStyle='#2a2420';g.font='15px Arial, sans-serif';g.fillText(String(n),x+10,y+19);g.fillText(x2.date,x+60,y+19);g.textAlign='right';g.fillText(fmt(x2.frac*pr),x+w-10,y+19);g.textAlign='left';y+=28})});
   if(s+per>=rows.length){g.fillStyle=OBR;g.font='700 22px Georgia, serif';{const tt=rows.reduce((a,x)=>a+x.frac*pr,0);g.fillText('Total unit price: EGP '+fmt(Math.abs(tt-pr)/pr<0.001?pr:tt),70,OPH-120)}}ofoot(g,pages.length+1);pages.push(c)}}
 if(st)st.textContent='Preparing the offer… (5/5)';return pages}
let jspdfP=null;function jspdf(){if(!jspdfP)jspdfP=loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js').then(()=>window.jspdf.jsPDF).catch(e=>{jspdfP=null;throw e});return jspdfP}
async function pagesToPDF(pages){const J=await jspdf();const doc=new J({unit:'pt',format:'a4',compress:true});pages.forEach((c,i)=>{if(i)doc.addPage();doc.addImage(c.toDataURL('image/jpeg',0.86),'JPEG',0,0,595.28,841.89)});return doc.output('blob')}
/* Broker Desk overrides */
var BD_VBY={},BD_CUR=null;
function pricesByYears(project,price){if(!price)return[];const k=Object.keys(BD_VBY).find(p=>canonProj(p)===canonProj(project));const v=k&&BD_VBY[k];if(!v||(v.only&&BD_CUR&&!v.only(BD_CUR)))return[];
 return Object.entries(v.y).map(([y,p])=>({years:+y,discount:p,price:Math.round(price*(1-p/100))})).sort((a,b)=>b.years-a.years)}
function bdRow(r){const o={'Unit Code':r.c,'Project':r.p,'Stage':r.s,'Category':r.k,'Unit Type':r.t,'Built Area':String(r.b),'Land Area':String(r.l),'Garden / Outdoor Area':String(r.g),'Roof Area':String(r.r),'Penthouse Area':String(r.ph),'Planned Delivery Date':r.d,'Finishing Specs':r.fin||''};
 if(r.p==='Badya')o['Unit Total with Finishing Price']=String(r.pr);else o['Grand Total']=String(r.pr);return o}
const _findLayout=findLayout;
findLayout=async function(project,r,code){let x=null;try{x=await _findLayout(project,r,code)}catch(e){}if(x)return x;
 const c=media.filter(m=>m.kind==='Layout'&&(m.type||'').startsWith('image/')&&canonProj(m.project)===canonProj(project));if(!c.length)return null;
 const cat=String(r.Category||'').toLowerCase().replace(/^[a-z0-9 ]+?-/,''),words=cat.split(/[^a-z0-9]+/).filter(w=>w.length>1&&!['typical','floor','the'].includes(w));
 let bestM=null,bs=0;for(const m of c){const t=((m.unitType||'')+' '+(m.desc||'')).toLowerCase();let sc=0;for(const w of words)if(t.includes(w))sc+=/^\d/.test(w)?0.5:1;if(sc>bs){bs=sc;bestM=m}}
 return bs>=1?{m:bestM,pin:null}:null};
window.PHOffer={
 init(o){avail=o.rows.map(bdRow);availMeta={updated:o.asOf+'T12:00:00'};media=o.media||[];plans=o.plans||{};BD_VBY=o.vby||{};knowledge=o.knowledge||''},
 setSample(s){sample=s},
 has(project){const P=canonProj(project);return{photos:media.filter(m=>m.kind==='Photo'&&canonProj(m.project)===P).length,masterPlan:media.some(m=>/master/i.test(m.kind)&&canonProj(m.project)===P),layouts:media.filter(m=>m.kind==='Layout'&&canonProj(m.project)===P).length,plan:!!planFor(project)}},
 async build(code,why,st,cur){const r=avail.find(x=>x['Unit Code']===code);if(!r)throw new Error('unit not found');BD_CUR=cur||null;try{return await buildOfferPages(r.Project,r,{why_en:why||''},st)}finally{BD_CUR=null}},
 pdf(pages){return pagesToPDF(pages)}
};
