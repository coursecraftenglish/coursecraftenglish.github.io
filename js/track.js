/* Outbound-click hook for TPT links (REVIEW_1 issue 21). Every TPT link has data-track="tpt:<product>:<place>".
   No counter is installed yet: a counter needs an analytics account, and that needs Omar's yes.
   When one is approved (e.g. GoatCounter), set window.ccTrack = function(name){...} in one small script
   and every click below is reported. Until then this does nothing and sends nothing. */
(function(){
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[data-track]');if(!a)return;
    var name=a.getAttribute('data-track');
    if(typeof window.ccTrack==='function'){try{window.ccTrack(name,a.href)}catch(err){}}
  },true);
})();
