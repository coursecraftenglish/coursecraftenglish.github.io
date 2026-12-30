/* tap a preview page to see it full size; without JS the link opens the image */
(function(){
  if(!window.HTMLDialogElement)return;
  var d=document.createElement('dialog');d.className='lb';
  d.innerHTML='<button type="button">Close</button><img alt=""><p></p>';
  document.body.appendChild(d);
  var im=d.querySelector('img'),cap=d.querySelector('p');
  d.querySelector('button').onclick=function(){d.close()};
  d.addEventListener('click',function(e){if(e.target===d)d.close()});
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[data-lb]');if(!a)return;
    e.preventDefault();var i=a.querySelector('img');
    im.src=a.href;im.alt=i?i.alt:'';cap.textContent=a.getAttribute('data-lb');d.showModal();
  });
})();
