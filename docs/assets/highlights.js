(() => {
 const grid=document.getElementById('living-home');
 if(!grid||!('IntersectionObserver' in window))return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const watch=new IntersectionObserver(entries=>{
  let order=0;
  for(const entry of entries){
   const card=entry.target;
   if(!entry.isIntersecting||entry.intersectionRatio<.14)continue;
   watch.unobserve(card);
   if(reduced.matches||card.matches(':focus-within')||entry.boundingClientRect.top<0)continue;
   card.style.setProperty('--delay',order++*105+'ms');
   card.classList.add('arriving');
   setTimeout(()=>card.classList.remove('arriving'),1250);
  }
 },{threshold:[0,.14]});
 for(const card of grid.querySelectorAll('.pick')){
  watch.observe(card);
  card.addEventListener('focusin',()=>card.classList.remove('arriving'));
 }
})();
