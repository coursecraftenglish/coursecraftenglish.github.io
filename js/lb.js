/* tap a preview page to see it full size; without JS the link opens the image.
   Inside the dialog the picture links to the file itself, so phones can pinch-zoom it in a new tab. */
(function(){
  if(!window.HTMLDialogElement)return;
  var d=document.createElement('dialog');d.className='lb';
  d.innerHTML='<button type="button">Close</button><a class="full" target="_blank" rel="noopener"><img alt=""></a><p><span></span> <a class="open" target="_blank" rel="noopener">Open full size to zoom</a></p>';
  document.body.appendChild(d);
  var im=d.querySelector('img'),full=d.querySelector('a.full'),open=d.querySelector('a.open'),cap=d.querySelector('p span');
  d.querySelector('button').onclick=function(){d.close()};
  d.addEventListener('click',function(e){if(e.target===d)d.close()});
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[data-lb]');if(!a)return;
    e.preventDefault();var i=a.querySelector('img');
    im.src=a.href;im.alt=i?i.alt:'';full.href=a.href;open.href=a.href;cap.textContent=a.getAttribute('data-lb')+'.';d.showModal();
  });
})();
