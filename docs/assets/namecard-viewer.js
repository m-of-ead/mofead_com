/* MOFEAD 040: in-app name card viewer, no navigation to raw image. */
(()=>{
 'use strict';
 const dialog=document.getElementById('namecard-viewer');
 if(!dialog)return;
 const img=document.getElementById('namecard-preview'),close=document.getElementById('namecard-close'),share=document.getElementById('namecard-share'),download=document.getElementById('namecard-save'),status=document.getElementById('namecard-status'),title=document.getElementById('namecard-viewer-title'),hint=document.getElementById('namecard-hint');
 const tr=(en,zh)=>document.documentElement.lang.startsWith('zh')?zh:en;
 const labels={horizontal:['Horizontal','横版'],vertical:['Vertical','竖版']};
 let active=null,file=null,objectURL=null,origin=null,request=null,previousOverflow='',sharing=false;
 const supportsDownload='download' in document.createElement('a');
 const opened=()=>dialog.hasAttribute('open');
 function tell(en,zh){status.textContent=tr(en,zh);}
 function shareable(f){try{return !!(f&&typeof navigator.share==='function'&&navigator.canShare?.({files:[f]}));}catch{return false;}}
 function setActions(){
  const canShare=shareable(file);
  share.hidden=!canShare;share.disabled=!file||sharing;
  download.hidden=!supportsDownload;download.disabled=!file||sharing;
  for(const b of [share,download])b.dataset.orientation=active||'';
  hint.textContent=canShare?tr('Choose Save Image or a sharing app. You can also press and hold the image.','选择存储图像或分享应用，也可长按图片。'):tr('Download the PNG or press and hold the image.','下载 PNG 图片，或长按图片保存。');
 }
 function release(){
  request?.abort();request=null;file=null;
  const url=objectURL;objectURL=null;if(url)setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 function finish(){
  release();active=null;sharing=false;img.removeAttribute('src');img.hidden=true;
  document.body.style.overflow=previousOverflow;
  if(origin?.isConnected)origin.focus({preventScroll:true});
  origin=null;
 }
 function dismiss(){
  if(!opened())return;
  if(typeof dialog.close==='function')dialog.close();else{dialog.removeAttribute('open');finish();}
 }
 async function open(button){
  if(!window.__mofead?.networking)return;
  const orientation=button.dataset.orientation;
  if(!Object.hasOwn(labels,orientation))return;
  const url=new URL(button.dataset.src,location.href);
  if(url.origin!==location.origin||!url.pathname.endsWith('/assets/namecards/'+orientation+'.png'))return;
  release();active=orientation;origin=button;previousOverflow=document.body.style.overflow;sharing=false;
  title.textContent=tr('Name Card — '+labels[orientation][0],'数字名片 · '+labels[orientation][1]);
  img.alt=tr(labels[orientation][0]+' name card',labels[orientation][1]+'数字名片');
  img.hidden=false;img.src=url.href;tell('Loading image…','正在加载图片…');setActions();
  if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  document.body.style.overflow='hidden';close.focus({preventScroll:true});
  const controller=new AbortController();request=controller;
  try{
   const response=await fetch(url.href,{signal:controller.signal,credentials:'same-origin'});
   if(!response.ok)throw Error('image');
   const blob=await response.blob();
   if(blob.type!=='image/png'||blob.size<100)throw Error('image');
   if(request!==controller||!opened())return;
   file=new File([blob],'MofEAD-Namecard-'+orientation+'.png',{type:'image/png'});
   objectURL=URL.createObjectURL(file);
   status.textContent='';setActions();
  }catch(e){
   if(request!==controller||!opened())return;
   tell('Image file unavailable. Try reopening, or press and hold the image.','暂时无法读取原图，请重新打开或长按图片保存。');
   setActions();
  }
 }
 document.querySelectorAll('button.namecard-action').forEach(b=>b.addEventListener('click',()=>open(b)));
 close.addEventListener('click',dismiss);
 dialog.addEventListener('close',finish);
 dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
 addEventListener('hashchange',dismiss);
 addEventListener('pagehide',dismiss);
 share.addEventListener('click',()=>{
  if(!opened()||sharing||!shareable(file))return;
  sharing=true;setActions();status.textContent='';
  // The complete File is prepared before the click, preserving transient user activation.
  let result;
  try{result=navigator.share({files:[file]});}
  catch(e){sharing=false;setActions();tell('Sharing unavailable. Try Download or press and hold.','无法分享，请尝试下载或长按图片。');return;}
  const shown=active;
  Promise.resolve(result).catch(e=>{
   if(opened()&&active===shown&&e?.name!=='AbortError')tell('Sharing unavailable. Try Download or press and hold.','无法分享，请尝试下载或长按图片。');
  }).finally(()=>{if(opened()&&active===shown){sharing=false;setActions();}});
 });
 download.addEventListener('click',()=>{
  if(!opened()||!file||!objectURL||!supportsDownload||sharing)return;
  const a=document.createElement('a');a.href=objectURL;a.download=file.name;a.style.display='none';
  dialog.appendChild(a);a.click();a.remove();
  tell('Download requested. You can also press and hold the image.','已请求下载，也可长按图片保存。');
 });
})();
