(() => {
 // Slide the sticky footer below the viewport, then let the page end catch up.
 const footer=document.getElementById('home-social');
 if(footer){
  const syncFooter=()=>{
   const bottom=-Math.min(Math.max(scrollY,0),footer.offsetHeight)+'px';
   if(footer.style.bottom!==bottom)footer.style.bottom=bottom;
  };
  for(const event of ['scroll','resize','pageshow','hashchange'])window.addEventListener(event,syncFooter,{passive:true});
  syncFooter();
 }
 const grid=document.getElementById('living-home');
 if(!grid||!('IntersectionObserver' in window))return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const watch=new IntersectionObserver(entries=>{
  let order=0;
  for(const entry of entries){
   const card=entry.target;
   if(!entry.isIntersecting)continue;
   watch.unobserve(card);
   if(reduced.matches||card.matches(':focus-within')||entry.boundingClientRect.top<0)continue;
   card.style.setProperty('--delay',order++*105+'ms');
   card.classList.add('arriving');
   setTimeout(()=>card.classList.remove('arriving'),1250);
  }
 });
 for(const card of grid.querySelectorAll('.pick')){
  watch.observe(card);
  card.addEventListener('focusin',()=>card.classList.remove('arriving'));
 }
})();
