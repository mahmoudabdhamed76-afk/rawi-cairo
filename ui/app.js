"use strict";
const $ = (selector) => document.querySelector(selector);
const icons = {
  plus:'<path d="M12 5v14M5 12h14"/>', x:'<path d="m6 6 12 12M18 6 6 18"/>',
  search:'<circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/>',
  headphones:'<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="12" width="4.5" height="8" rx="2"/><rect x="16.5" y="12" width="4.5" height="8" rx="2"/>',
  image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1"/><path d="m5 18 6-6 3 3 3-4 3 4"/>',
  play:'<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke-linejoin="round"/>',
  arrow:'<path d="m14 5-7 7 7 7"/>', save:'<path d="M6 4h12v17l-6-4-6 4z"/>'
};
function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">'+icons[name]+'</svg>';
}
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML=icon(el.dataset.icon));
const titles=['أولاد حارتنا','القاهرة الجديدة','بين القصرين','زقاق المدق','دعاء الكروان','موسم الهجرة إلى الشمال','عودة الروح','الأيام','العبث'];
const authors=['نجيب محفوظ','نجيب محفوظ','نجيب محفوظ','نجيب محفوظ','طه حسين','الطيب صالح','توفيق الحكيم','طه حسين',''];
const samples=titles.map((title,i)=>({id:'sample'+i,title,author:authors[i],cover:'/art/'+(i<4?'plate'+i:i),illustrated:i<4}));
const featured={id:'feature',title:'شوارع القاهرة',cover:'/art/panorama',illustrated:true};
const player=$('#player'), form=$('#form'), detail=$('#detail'), upload=$('#upload');
let books=[], page='home', searchOpen=false, selected=featured, utterance=null, failed=false;
let favorites=new Set();
try { favorites=new Set(JSON.parse(localStorage.getItem('favorites')||'[]')); }catch{}
function element(tag, cls, value) {
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(value) node.textContent=value;
  return node;
}
function artwork(book, showIcon) {
  const art=element('div','bookart'+(book.illustrated?' illustrated':''));
  const img=new Image(); img.src=book.cover; img.alt=''; img.loading='lazy'; art.append(img);
  if(book.illustrated) art.append(element('span','coverWords',book.title));
  if(showIcon){const dot=element('span','listenDot');dot.innerHTML=icon('headphones');art.append(dot);}
  return art;
}
function makeShelf(title, list, showAll=false) {
  const shelf=element('section','shelf'+(page==='home'&&!searchOpen?' homeShelf':''));
  const heading=element('div','heading');heading.append(element('h2','',title));
  if(showAll){const all=element('button','','عرض الكل');all.insertAdjacentHTML('beforeend',icon('arrow'));all.onclick=()=>navigate('library');heading.append(all);}
  shelf.append(heading);
  if(!list.length){
    shelf.append(element('p','empty',page==='saved'&&!searchOpen?'اضغط «حفظ» من صفحة الكتاب ليظهر هنا.':'لم نعثر على كتب تطابق البحث.'));
  }else{
    const grid=element('div','grid'+(list.length===4?' four':''));
    for(const book of list){
      const tile=element('button','tile');tile.append(artwork(book,true),element('b','',book.title),element('small','',book.author||(book.audio?'كتاب صوتي':'من مجلة القاهرة')));
      tile.onclick=()=>show(book);grid.append(tile);
    }
    shelf.append(grid);
  }
  $('#shelves').append(shelf);
}
function render(){
  const all=[...books,featured,...samples],query=$('#query').value.trim();
  $('#hero').hidden=page!=='home'||searchOpen;$('#searchArea').hidden=!searchOpen;
  $('#searchBtn').setAttribute('aria-expanded',String(searchOpen));
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',page===b.dataset.page?'page':'false'));
  $('#shelves').replaceChildren();
  if(page==='home'&&!searchOpen){
    if(books.length)makeShelf('أضيف حديثًا',books.slice(0,5),books.length>5);
    makeShelf('مختارات التحرير',samples.slice(0,4),true);makeShelf('من رفوف القاهرة',samples.slice(4));
  }else{
    const list=all.filter(b=>(page!=='saved'||favorites.has(b.id))&&(b.title+' '+(b.author||'')).includes(query));
    makeShelf(searchOpen?'نتائج البحث':page==='saved'?'الكتب المحفوظة':'المكتبة',list);
  }
  if(failed)$('#shelves').prepend(element('p','note','تعذّر تحميل الكتب المرفوعة. حدّث الصفحة لإعادة المحاولة.'));
}
function navigate(next){
  page=next;searchOpen=false;$('#query').value='';render();window.scrollTo(0,0);
}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>navigate(b.dataset.page));
$('#searchBtn').onclick=()=>{searchOpen=!searchOpen;$('#query').value='';render();if(searchOpen)$('#query').focus();};
$('#query').oninput=render;
function updateSave(){
  const saved=favorites.has(selected.id);
  $('#like').innerHTML=icon('save')+(saved?'محفوظ':'حفظ');$('#like').setAttribute('aria-pressed',String(saved));
}
function show(book){
  selected=book;$('#detailCover').replaceChildren(artwork(book,false));
  $('#detailCategory').textContent=book.audio?'كتاب صوتي':'من مختارات المجلة';
  $('#detailTitle').textContent=book.title;$('#author').textContent=book.author||'';
  $('#listen').innerHTML=icon('play')+(book.audio?'استماع':'اسمع المعاينة');
  $('#notice').textContent=book.audio?'':'معاينة تعريفية قصيرة بصوت الجهاز.';
  updateSave();detail.showModal();
}
$('#like').onclick=()=>{
  if(favorites.has(selected.id)) favorites.delete(selected.id); else favorites.add(selected.id);
  try{localStorage.setItem('favorites',JSON.stringify([...favorites]));}catch{}
  updateSave();render();
};
function preview(book){
  if(!window.speechSynthesis){$('#notice').textContent='المعاينة غير متاحة على هذا الجهاز.';return;}
  speechSynthesis.cancel();player.pause();
  utterance=new SpeechSynthesisUtterance(book.id==='feature'?'شوارع القاهرة. من رنين الترام عند أول الشارع، إلى ضوء المساء على الشرفات، لكل زاوية في المدينة حكاية.':book.title+'، '+(book.author||'من مختارات المجلة')+'. هذه معاينة تعريفية للكتاب.');
  utterance.lang='ar-EG';utterance.onerror=()=>{$('#notice').textContent='تعذّر تشغيل المعاينة الصوتية.';};speechSynthesis.speak(utterance);
}
$('#featured').onclick=()=>{show(featured);preview(featured);};
detail.addEventListener('close',()=>window.speechSynthesis?.cancel());
$('#listen').onclick=async()=>{
  if(!selected.audio){preview(selected);return;}
  if(player.getAttribute('src')!==selected.audio) player.src=selected.audio;
  $('#thumb').src=selected.cover;$('#playing').textContent=selected.title;$('#dock').hidden=false;
  try{await player.play();detail.close();}catch{$('#notice').textContent='تعذّر تشغيل التسجيل. جرّب من المشغّل.';}
};
$('#stop').onclick=()=>{player.pause();$('#dock').hidden=true;};
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#add').onclick=()=>upload.showModal();
function fileNames(){
  $('#coverName').textContent=form.elements.cover.files[0]?.name||'صورة حتى ٨ م.ب.';
  $('#audioName').textContent=form.elements.audio.files[0]?.name||'تسجيل حتى ٢٠٠ م.ب.';
}
form.onchange=fileNames;
form.onsubmit=e=>{
  e.preventDefault();
  const data=new FormData(form),out=form.querySelector('output'),bar=form.querySelector('progress'),btn=form.querySelector('button[type=submit]');
  if(data.get('audio').size>200*1024*1024||data.get('cover').size>8*1024*1024){out.textContent='حد الصوت ٢٠٠ ميجابايت والغلاف ٨ ميجابايت.';return;}
  const xhr=new XMLHttpRequest();xhr.open('POST','/api/books');xhr.setRequestHeader('X-Publisher-Key',data.get('password'));data.delete('password');
  btn.disabled=true;bar.hidden=false;bar.value=0;out.textContent='جارٍ رفع الكتاب…';
  xhr.upload.onprogress=e=>{if(e.lengthComputable)bar.value=100*e.loaded/e.total;};
  xhr.onload=()=>{
    if(xhr.status===201){books.unshift(JSON.parse(xhr.responseText));form.reset();fileNames();out.textContent='';upload.close();navigate('home');$('#shelves').scrollIntoView();}
    else out.textContent=xhr.status===401?'كلمة سر الناشر غير صحيحة.':xhr.responseText||'تعذّر النشر.';
  };
  xhr.onerror=()=>out.textContent='انقطع الاتصال. حاول مرة أخرى.';
  xhr.onloadend=()=>{btn.disabled=false;bar.hidden=true;};xhr.send(data);
};
render();
fetch('/api/books').then(r=>{if(!r.ok)throw Error();return r.json();}).then(rows=>{books=rows;render();}).catch(()=>{failed=true;render();});
