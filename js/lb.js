/* tap a preview page to see it full size; without JS the link opens the image.
   Inside the dialog the picture links to the file itself, so phones can pinch-zoom it in a new tab.
   The dialog and its <img> are created on the first open, so the page never holds an <img> without a src (REVIEW_2 issue 26b). */
(function(){
  if(!window.HTMLDialogElement)return;
  var d,im,full,open,cap;
  function make(){
    d=document.createElement('dialog');d.className='lb';
    d.innerHTML='<button type="button">Close</button><a class="full" target="_blank" rel="noopener"></a><p><span></span> <a class="open" target="_blank" rel="noopener">Open full size to zoom</a></p>';
    full=d.querySelector('a.full');open=d.querySelector('a.open');cap=d.querySelector('p span');
    im=document.createElement('img');full.appendChild(im);
    d.querySelector('button').onclick=function(){d.close()};
    d.addEventListener('click',function(e){if(e.target===d)d.close()});
    document.body.appendChild(d);
  }
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[data-lb]');if(!a)return;
    e.preventDefault();if(!d)make();var i=a.querySelector('img');
    im.src=a.href;im.alt=i?i.alt:'';full.href=a.href;open.href=a.href;cap.textContent=a.getAttribute('data-lb')+'.';d.showModal();
  });
})();
