/* MOFEAD 039: production-only, low-volume Umami tracking. */
(()=>{
 'use strict';
 const HOST='mofead.com', ID='57854d9d-2b17-4b46-b437-3cbbe1763953';
 const disabled=()=>location.protocol!=='https:'||location.hostname!==HOST||navigator.globalPrivacyControl===true||[navigator.doNotTrack,window.doNotTrack,navigator.msDoNotTrack].some(v=>v==='1'||v==='yes');
 if(disabled()||window.__mofeadAnalyticsInstalled)return;
 window.__mofeadAnalyticsInstalled=true;
 const edition=document.documentElement.dataset.edition==='networking'||new URLSearchParams(location.search).get('networking')==='1'?'networking':'website';
 const mode=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches?'pwa':'browser';
 const channels=new Set(['linkedin','x','github','wechat','redbook','feishu']);
 const section=()=>document.getElementById('about-view')?.hidden===false?(edition==='networking'?'networking':'about'):'home';
 const channel=()=>channels.has(window.__mofead?.channel)?window.__mofead.channel:null;
 const keys=['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id'];
 function cleanURL(value,referrer=false){
  if(!value)return '';
  try{
   const u=new URL(value,location.origin);
   if(!['https:','http:'].includes(u.protocol))return '';
   if(referrer)return u.origin+'/';
   if(u.hostname!==HOST)return '';
   const p=new URLSearchParams();
   for(const k of keys){const v=u.searchParams.get(k);if(v&&/^[\p{L}\p{N} ._~:+/-]{1,100}$/u.test(v)&&!/\b\d{7,}\b/.test(v))p.set(k,v);}
   const hash=/^#(?:home|about(?:\/(?:linkedin|x|github|wechat|redbook|feishu))?)$/.test(u.hash)?u.hash:'';
   return u.pathname+(p.size?'?'+p.toString():'')+hash;
  }catch{return '';}
 }
 window.mofeadAnalyticsBeforeSend=(type,payload)=>{
  if(disabled()||type!=='event'||!payload||typeof payload!=='object')return false;
  const clean={...payload};
  if('url'in clean)clean.url=cleanURL(clean.url)||'/';
  if('referrer'in clean)clean.referrer=cleanURL(clean.referrer,true);
  delete clean.id;return clean;
 };
 let ready=false,failed=false;const pending=[];
 function transmit(name,data){try{Promise.resolve(window.umami.track(name,data)).catch(()=>{});}catch{}}
 function send(name,data={}){
  if(disabled()||failed)return;
  const details={edition,mode,...data};
  if(ready)transmit(name,details);else if(pending.length<32)pending.push([name,details]);
 }
 let current=section(),lastChannel=null,elapsed=0;
 let visibleSince=document.visibilityState==='visible'?performance.now():null;
 function flush(){
  const now=performance.now();
  if(visibleSince!==null){elapsed+=Math.max(0,now-visibleSince);visibleSince=document.visibilityState==='visible'?now:null;}
  const seconds=Math.floor(elapsed/1000);
  if(seconds>0){send('engagement_time',{section:current,seconds});elapsed-=seconds*1000;}
 }
 function viewEvent(){if(current!=='home')send(current==='networking'?'networking_view':'about_view');}
 function route(){
  const next=section(),ch=channel();
  if(next!==current){flush();elapsed=0;current=next;viewEvent();}
  if(ch&&ch!==lastChannel)send('social_qr_view',{channel:ch,section:current});
  lastChannel=ch;
 }
 viewEvent();route();
 if(mode==='pwa')send('pwa_launch',{section:current});
 addEventListener('hashchange',route);addEventListener('popstate',route);
 document.addEventListener('click',e=>{
  const t=e.target?.closest?.('a,button');if(!t)return;
  if(t.id==='open-profile'&&channel()){send('social_link_open',{channel:channel(),section:current});return;}
  if(t.id==='copy-link'&&channel()){send('social_link_copy',{channel:channel(),section:current});return;}
  if(edition==='networking'&&['horizontal','vertical'].includes(t.dataset.orientation)){
   if(t.matches('button.namecard-action'))send('namecard_view',{orientation:t.dataset.orientation,section:current});
   else if(t.id==='namecard-save')send('namecard_download',{orientation:t.dataset.orientation,section:current});
   else if(t.id==='namecard-share')send('namecard_share',{orientation:t.dataset.orientation,section:current});
   return;
  }
  if(t.matches('a.project-link')){
   const project=t.hostname==='simplygood.cn'?'simplygood':t.hostname==='maketap.app'?'maketap':null;
   if(project)send('project_link_click',{project,section:current});
  }
 },true);
 document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'){flush();visibleSince=null;}
  else if(visibleSince===null)visibleSince=performance.now();
 });
 addEventListener('pagehide',()=>{flush();visibleSince=null;});
 addEventListener('pageshow',e=>{if(e.persisted&&document.visibilityState==='visible'&&visibleSince===null)visibleSince=performance.now();});
 setInterval(()=>{if(document.visibilityState==='visible')flush();},60000);
 const tracker=document.createElement('script');
 tracker.src='https://cloud.umami.is/script.js';tracker.defer=true;
 tracker.dataset.websiteId=ID;tracker.dataset.domains=HOST;
 tracker.dataset.doNotTrack='true';tracker.dataset.beforeSend='mofeadAnalyticsBeforeSend';
 tracker.dataset.fetchCredentials='omit';
 tracker.addEventListener('load',()=>{
  ready=typeof window.umami?.track==='function';
  if(!ready){failed=true;pending.length=0;return;}
  if(!disabled())for(const [name,data] of pending.splice(0))transmit(name,data);
 },{once:true});
 tracker.addEventListener('error',()=>{failed=true;pending.length=0;},{once:true});
 document.head.appendChild(tracker);
})();
