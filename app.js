(() => {
  'use strict';
  const $ = (selector, base=document) => base.querySelector(selector);
  const all = (selector, base=document) => Array.from(base.querySelectorAll(selector));
  const two = number => String(number).padStart(2, '0');
  const pressed = (button, yes) => button.setAttribute('aria-pressed',String(yes));
  const video = $('video');
  let timeout;
  function message(text) {
    clearTimeout(timeout);
    $('#notice').textContent = text;
    timeout = setTimeout(() => { $('#notice').textContent = ''; }, 3400);
  }
  // The navigation stays reachable in every chapter, including the offline version.
  const header = $('#mast'), menu = $('.menu'), links = all('#navigation a');
  const sections = links.map(a => $(a.hash));
  function closeMenu() {
    header.classList.remove('menu-open');
    menu.setAttribute('aria-expanded','false');
    menu.setAttribute('aria-label','開啟選單');
  }
  menu.onclick = () => {
    if (header.classList.contains('menu-open')) return closeMenu();
    header.classList.add('menu-open');
    menu.setAttribute('aria-expanded','true');
    menu.setAttribute('aria-label','關閉選單');
  };
  document.addEventListener('click', e => { if (!menu.contains(e.target)) closeMenu(); });
  document.addEventListener('focusin', e => { if (!header.contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && header.classList.contains('menu-open')) { closeMenu(); menu.focus(); }
  });
  function observePosition() {
    header.classList.toggle('scrolled', window.scrollY > 40);
    let section = 0;
    sections.forEach((node,i) => {
      if (node.getBoundingClientRect().top <= Math.max(100, window.innerHeight * .3)) section=i;
    });
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight-3) section=sections.length-1;
    links.forEach((link,i) => {
      if (i===section) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll',observePosition,{passive:true});
  addEventListener('resize',observePosition);
  observePosition();
  const lights = $('.lights');
  const points = [[6,53,3],[35,17,3],[56,54,5],[64,73,5],[43,34,4],[71,62,3],[94,54,5],[83,41,2],[47,73,6],[39,70,4],[12,79,6],[4,38,4],[52,56,4],[30,82,3],[95,84,5],[75,87,6],[53,27,2],[89,68,4],[17,65,3],[62,46,2],[47,49,2],[22,88,3],[44,95,5],[95,30,3],[32,75,4],[65,96,3],[87,76,3],[55,80,3]];
  const portrait = matchMedia('(max-aspect-ratio:10/11)');
  function positionLights(){
    lights.innerHTML='';
    points.forEach(([x,y,size],i)=>{
      const node = document.createElement('i');
      if(portrait.matches && y < 52) x = x < 50 ? 5 + x/7 : 81 + x/7;
      node.style.cssText='top:'+y+'%;left:'+x+'%;width:'+size+'px;height:'+size+'px;--d:'+(3+i%7*.62)+'s;--a:-'+(1+i%9*2.3)+'s';
      lights.append(node);
    });
  }
  positionLights();
  portrait.addEventListener('change',positionLights);
  $('#listen').onclick = async () => {
    if(!video.paused) video.pause();
    const before = window.farmSound.on;
    if(!await window.farmSound.toggle() && !before) message('瀏覽器無法播放夜聲，請確認音訊設定。');
  };
  window.addEventListener('farm-audio',e=>{
    pressed($('#listen'),e.detail);
    $('#listen-label').textContent=e.detail ? '關閉夜聲':'開啟夜聲';
  });
  const questButtons = all('[data-open-quest]');
  const launchQuest = () => {video.pause();window.openQuest();};
  questButtons.forEach(btn => btn.onclick = launchQuest);
  function questLabels() {
    questButtons.forEach(btn => $('span',btn).textContent=window.questLabel());
  }
  addEventListener('quest-change',questLabels);
  questLabels();

  // Paired recordings have different edits. Time codes are only for the narrated cuts.
  let station=0, live=false, cueIndex=-1, pendingTime=null;
  let localClip=null, loadingClip=null;
  // A simple local HTTP service may not support byte ranges. For this case only,
  // use a seekable object URL for the active video. Direct disk playback stays native.
  async function bufferForSeek(){
    const controller = new AbortController();
    loadingClip=controller;
    const original=video.src;
    try{
      const response=await fetch(original,{signal:controller.signal});
      if(!response.ok)throw new Error('Video unavailable');
      const clip=await response.blob();
      if(loadingClip!==controller || video.src!==original || pendingTime===null)return;
      const resume=!video.paused;
      localClip=URL.createObjectURL(clip);
      video.src=localClip;
      if(resume)play();
      else video.load();
    }catch(error){
      if(error.name!=='AbortError')message('這個瀏覽器無法跳轉，請用影片控制列調整時間。');
    }finally{
      if(loadingClip===controller)loadingClip=null;
    }
  }
  function seekToCue(){
    if(pendingTime===null || video.readyState<1)return;
    const ranges=video.seekable;
    for(let i=0;i<ranges.length;i++){
      if(ranges.start(i)<=pendingTime && ranges.end(i)>=pendingTime){
        video.currentTime=pendingTime;
        pendingTime=null;
        return;
      }
    }
    if(!localClip && !loadingClip && /^https?:/.test(video.src) && video.readyState>=2){
      bufferForSeek();
    }
  }
  for(const event of ['loadedmetadata','progress','canplay','loadeddata','playing','canplaythrough','timeupdate']){
    video.addEventListener(event,seekToCue);
  }
  const clock = n => two(Math.floor(n/60))+':'+two(Math.floor(n%60));
  const play = () => {
    video.play().catch(err => { if(err.name !== 'AbortError') message('請確認資料包已完整解壓，並以瀏覽器開啟影片。'); });
  };
  $('#start-film').onclick=play;
  video.addEventListener('play',()=>{$('#start-film').hidden=true;});
  video.addEventListener('ended',()=>{$('#start-film').hidden=false;});
  function showTimeline(active){
    pressed($('#timeline'),active); pressed($('#read'),!active);
    $('#words').hidden=active;
    $('#cues').hidden=!active;
  }
  $('#read').onclick=()=>showTimeline(false);
  $('#timeline').onclick=()=>showTimeline(true);
  const stations = $('#stations');
  GUIDES.forEach((guide,i) => {
    const button = document.createElement('button');
    button.className='station';
    button.innerHTML='<span>'+two(i+1)+'</span>'+guide.title+'<time></time>';
    button.onclick=()=>{
      if(i!==station) showStation(i,live);
      const film=$('#film'), bounds=film.getBoundingClientRect();
      if(matchMedia('(max-width:990px)').matches || bounds.top<header.offsetHeight || bounds.bottom>innerHeight){
        film.scrollIntoView({block:'start'});
      }
    };
    stations.append(button);
  });
  function setSource(original){
    pendingTime=null;
    if(loadingClip)loadingClip.abort();
    if(localClip)URL.revokeObjectURL(localClip);
    loadingClip=localClip=null;
    live=original;
    const data=GUIDES[station];
    video.pause();
    video.poster='assets/media/'+data.id+'.jpg';
    video.setAttribute('aria-label',data.title+'，'+(live?'現場原音版':'旁白版'));
    video.src='assets/media/'+data.id+(live?'-live':'')+'.mp4';
    $('#film').classList.toggle('vertical',MEDIA[data.id].width<MEDIA[data.id].height);
    video.load();
    $('#start-film').hidden=false;
    $('#start-film').setAttribute('aria-label','播放'+video.getAttribute('aria-label'));
    cueIndex=-1;
    all('.cue').forEach(b=>b.removeAttribute('aria-current'));
    all('.station').forEach((button,i)=>{
      const t=MEDIA[GUIDES[i].id];
      $('time',button).textContent=clock(live?t.liveSeconds:t.seconds);
      pressed(button,i===station);
    });
    all('[data-version]').forEach(btn=>pressed(btn,(btn.dataset.version==='live')===live));
    if(live) showTimeline(false);
  }
  all('[data-version]').forEach(btn=>btn.onclick=()=>{
    const original=btn.dataset.version==='live';
    if(original===live) return;
    const playing=!video.paused;
    setSource(original);
    if(playing) play();
  });
  function showStation(index,original=false){
    station=index;
    const data=GUIDES[station];
    $('#current-title').innerHTML='<span>'+two(index+1)+'</span>'+data.title;
    $('#current-intro').textContent=data.intro;
    $('#words').innerHTML=data.paragraphs.map(p=>'<p>'+p+'</p>').join('');
    $('#ask').textContent=data.question;
    $('#get-script').href='assets/texts/'+data.id+'.docx';
    $('#get-script').download=data.title+'_導覽文本.docx';
    $('#cues').innerHTML='<p>點選段落會播放旁白版對應片段。</p>';
    data.cues.forEach((cue,i)=>{
      const btn = document.createElement('button');
      btn.className='cue';
      btn.innerHTML='<time>'+clock(cue.time)+'</time><span>'+cue.text+'</span>';
      btn.onclick=()=>{
        if(live) { setSource(false);showTimeline(true); }
        pendingTime=cue.time;
        seekToCue();
        play();
        if($('#film').getBoundingClientRect().top < header.offsetHeight) $('#film').scrollIntoView({block:'start'});
      };
      $('#cues').append(btn);
    });
    setSource(original);
    showTimeline(false);
  }
  video.addEventListener('timeupdate',()=>{
    if(live) return;
    let active=-1;
    GUIDES[station].cues.forEach((cue,i)=>{ if(cue.time<=video.currentTime+.05)active=i; });
    if(cueIndex===active)return;
    cueIndex=active;
    all('.cue').forEach((el,i)=>{
      if(i===active) el.setAttribute('aria-current','true');
      else el.removeAttribute('aria-current');
    });
  });
  showStation(0);
  function visit(index){
    showStation(index);
    $('#film').scrollIntoView({block:'start'});
    $('#start-film').focus({preventScroll:true});
  }
  // Landmarks point to groups of related stories rather than precise filming coordinates.
  const map=$('#map-dialog'), note=$('#field-note');
  [map,note].forEach(dialog=>{
    $('.close-note',dialog).onclick=()=>dialog.close();
    dialog.addEventListener('click',e=>{
      const b=dialog.getBoundingClientRect();
      if(e.target===dialog && (e.clientX < b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom)) dialog.close();
    });
  });
  const places=[['舟山路',[0,7]],['磯永吉小屋',[5,6,10]],['農業試驗場',[1,2,3,4,8,9]]];
  const markers=all('[data-point]');
  const groups=places.map(([name,list],i)=>{
    const d=document.createElement('details');
    d.innerHTML='<summary>'+name+'</summary>';
    list.forEach(n=>{
      const b=document.createElement('button');
      b.textContent=two(n+1)+'　'+GUIDES[n].title;
      b.onclick=()=>{map.close();visit(n)};
      d.append(b);
    });
    $('#locations').append(d);
    d.addEventListener('toggle',()=>{
      if(d.open) selectPlace(i);
      else pressed(markers[i],false);
    });
    return d;
  });
  function selectPlace(index){
    groups.forEach((group,i)=>{
      group.open=i===index;
      pressed(markers[i],i===index);
    });
  }
  markers.forEach((b,i)=>b.onclick=()=>selectPlace(i));
  $('.open-map').onclick=()=>{
    video.pause();
    selectPlace(places.findIndex(([,list])=>list.includes(station)));
    map.showModal();
    map.scrollTop=0;
  };

  // Each field card corresponds to one sixteenth of the supplied campus map.
  const key='ntu-night-farm.cards.v1';
  let seen=new Set(), card=0, back=false;
  try{
    const old=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(old)) seen=new Set(old.filter(n=>Number.isInteger(n)&&n>=0&&n<16));
  } catch{}
  const board=$('#board');
  const source=n=>'assets/cards/'+two(n+1)+'.png';
  const slice=n=>(n%4)*100/3+'% '+Math.floor(n/4)*100/3+'%';
  CARDS.forEach((data,i)=>{
    const tile=document.createElement('button');
    tile.className='tile';
    tile.style.setProperty('--pos',slice(i));
    tile.innerHTML='<em>'+two(i+1)+'</em><img loading="lazy" src="'+source(i)+'" alt=""><b>'+data.name.split('（')[0].replace('？','')+'</b><span class="slice"></span>';
    tile.onclick=()=>openCard(i);
    board.append(tile);
  });
  function renderBoard(){
    const mapMode=board.classList.contains('turned');
    $('#show-map span').textContent=mapMode?'返回圖卡':'查看拼圖';
    pressed($('#show-map'),mapMode);
    $('#progress').textContent=seen.size===16 ? '拼圖完成，十五張卡與你的選擇。' : '已翻閱 '+seen.size+' / 16 張'+(mapMode?'，點選灰色區塊補上色彩。':'');
    all('.tile').forEach((t,i)=>{
      t.classList.toggle('seen',seen.has(i));
      t.setAttribute('aria-label',two(i+1)+' '+CARDS[i].name+(seen.has(i)?'，已翻閱':'，未翻閱'));
    });
  }
  $('#show-map').onclick=()=>{board.classList.toggle('turned');renderBoard();};
  $('#draw-card').onclick=()=>{
    const remaining=CARDS.map((_,i)=>i).filter(n=>!seen.has(n));
    openCard(remaining.length?remaining[Math.floor(Math.random()*remaining.length)]:Math.floor(Math.random()*16));
  };
  $('#clear-cards').onclick=()=>{
    if(!seen.size)return message('目前沒有翻卡紀錄。');
    if(!confirm('確定要清除已翻閱的圖卡紀錄嗎？解謎紀錄會保留。'))return;
    seen.clear();
    try{localStorage.removeItem(key);}catch{}
    board.classList.remove('turned');
    renderBoard();
    message('翻卡紀錄已清除。');
  };
  function openCard(n){
    video.pause();
    card=(n+CARDS.length)%CARDS.length;
    back=false;
    const last=seen.size===15&&!seen.has(card);
    seen.add(card);
    try{localStorage.setItem(key,JSON.stringify([...seen]));}catch{}
    if(last) board.classList.add('turned');
    renderBoard();
    fillNote();
    if(!note.open) note.showModal();
    note.scrollTop=0;
  }
  window.addEventListener('farm-role',e=>{
    if(Number.isInteger(e.detail) && e.detail>=0 && e.detail<15) openCard(e.detail);
  });
  function fillNote(){
    const data=CARDS[card];
    const top='<p class="section-label">夜訪圖鑑　'+two(card+1)+' / 16</p><h2 id="note-heading">'+data.name+'</h2>';
    const inside=$('#note-inner');
    if(back){
      inside.innerHTML=top+'<div class="map-cut" style="--pos:'+slice(card)+'" role="img" aria-label="手繪地圖的第 '+(card+1)+' 塊拼圖"></div><p class="quote">'+data.question+'</p><p class="small">每張圖卡都是一片拼圖。你已讀過 '+seen.size+' 張，翻開其餘卡片，就能拼出彩色校園。</p><button class="download">回到校園拼圖</button>';
      if(seen.size===16) $('.small',inside).textContent='地圖拼好了。少了其中一張，你最想找回哪個角落？';
      $('button',inside).onclick=()=>{note.close();board.classList.add('turned');renderBoard();board.scrollIntoView({block:'center'});};
    } else {
      inside.innerHTML=top+'<img src="'+source(card)+'" alt="'+data.name+'版畫"><p class="quote">「'+data.quote+'」</p><p>'+data.story+'</p><p class="task"><strong>今晚的觀察任務</strong>'+data.task+'</p>';
      if(card===15){
        const b=document.createElement('button');
        b.className='download';
        b.textContent=window.questLabel();
        b.onclick=()=>{note.close();launchQuest();};
        inside.append(b);
      } else if(data.guide!==undefined){
        const videos=[].concat(data.guide);
        const related=document.createElement('div');
        related.className='related-films';
        if(videos.length>1) related.innerHTML='<strong>觀看導覽</strong>';
        videos.forEach(i=>{
          const b=document.createElement('button');
          b.className='download';
          b.textContent=(videos.length>1?two(i+1)+'　':'觀看導覽・')+GUIDES[i].title;
          b.onclick=()=>{note.close();visit(i);};
          related.append(b);
        });
        inside.append(related);
      }
    }
    $('#flip').textContent=back?'翻回正面':'翻到背面';
    note.scrollTop=0;
  }
  $('#previous').onclick=()=>openCard(card-1);
  $('#next').onclick=()=>openCard(card+1);
  $('#flip').onclick=()=>{back=!back;fillNote();};
  note.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight') openCard(card+1);
    if(e.key==='ArrowLeft') openCard(card-1);
  });
  renderBoard();

  function readPoem(n){
    all('#poems button').forEach((btn,i)=>pressed(btn,i===n));
    $('#poem-name').textContent=POEMS[n][0];
    $('#poem-body').textContent=POEMS[n][1];
  }
  POEMS.forEach(([title],n)=>{
    const btn=document.createElement('button');
    btn.textContent=title;
    btn.onclick=()=>readPoem(n);
    $('#poems').append(btn);
  });
  readPoem(0);
})();
