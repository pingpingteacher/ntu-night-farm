(function () {
  'use strict';
  const {nodes, edges, rounds, result} = window.FARM;
  const dialog = document.getElementById('quest');
  const $ = selector => dialog.querySelector(selector);
  const all = selector => [...dialog.querySelectorAll(selector)];
  const key = 'ntu-night-farm.ecoquest.v2';
  const titles = ['農場關係網','一枚保護幣','看不見的壓力','田裡的記憶','共享田埂','寫給未來','最後一問','我的農場角色'];
  const actions = ['確認移除','投出保護幣','確認做法','封存記憶','確認安排','蓋上郵戳','看看我的角色','下載夜訪手記'];
  const steps = ['移除','保護','介入','辨認','決定','留下'];
  const years = [2026,2030,2035,2040], counts = [87,72,55,31];
  const traces = [
    [1,12,46,'水路','水流在田邊留下細小的溝紋。'],
    [2,30,75,'稻穗','收割過的田，泥裡還藏著一層稻稈。'],
    [0,50,45,'老屋','木窗上的刻痕，記下了小屋被使用的日子。'],
    [9,70,75,'夜行足跡','泥地上的一串腳印，是誰趁著夜色經過？'],
    [8,88,46,'昆蟲','草溝邊飛起的微光，讓人記起這裡曾經多暗。']
  ];
  const stampArt = [8,1,2,0,4,12,7];
  const blank = () => ({step:0,answers:Array(6).fill(null),year:0,found:[],letter:'',thought:''});
  const valid = (n,length) => Number.isInteger(n) && n >= 0 && n < length;
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (!data || !valid(data.step,8) || !valid(data.year,4) ||
          !Array.isArray(data.answers) || data.answers.length!==6 ||
          !Array.isArray(data.found) || data.found.some(i=>!valid(i,traces.length)) ||
          ![data.letter,data.thought].every(t=>typeof t==='string'&&t.length<=180)) return blank();
      data.found = [...new Set(data.found)];
      for(let i=0;i<6;i++) {
        if(data.answers[i]===null && i>=data.step) continue;
        if(!valid(data.answers[i],(rounds[i]||nodes).length)) return blank();
      }
      if((data.step>2&&data.year!==3)||(data.step>3&&data.found.length<3)) return blank();
      return data;
    } catch { return blank(); }
  }
  let s = read();
  function save() {
    try {localStorage.setItem(key,JSON.stringify(s));} catch {}
    window.dispatchEvent(new Event('quest-change'));
  }
  window.questLabel = () => s.step===7 ? '查看我的角色' : s.step || s.answers[0]!==null ? '繼續解謎' : '開始解謎';
  const pic = i => `<span class="q-pic" aria-hidden="true" style="--at:${i%5*25}% ${[0,49,98.65][Math.floor(i/5)]}%"></span>`;
  const icon = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
  const num = n => String(n).padStart(2,'0');
  const lead = (title,hint) => `<div class="q-lead"><h2 id="quest-title" tabindex="-1">${title}</h2><p>${hint}</p></div>`;
  function network(cols) {
    const x = i => ((i%cols+.5)/cols*100).toFixed(2);
    const y = i => ((Math.floor(i/cols)+.5)*cols/15*100).toFixed(2);
    return `<svg class="q-web q-web-${cols}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${edges.map(([a,b],i)=>
      `<line data-edge="${i}" x1="${x(a)}" x2="${x(b)}" y1="${y(a)}" y2="${y(b)}"/>`).join('')}</svg>`;
  }
  function grid() {
    const protect = s.step===1;
    return (protect ? lead('一枚保護幣，你會投給誰？','十五個角色都回來了。點選其中一個，看看這枚保護幣能用在哪裡。') :
      lead('少了一個角色，會影響誰？','點選一幅水彩圖，試著移除一個角色。沿著連線找出受影響的鄰居，確認前都能改選。')) +
      `<div class="q-pair"><div class="q-garden ${protect?'q-night':''}">
        ${protect?'':network(5)+network(3)}
        ${nodes.map((n,i)=>`<button data-pick="${i}" class="q-node">${pic(i)}<span>${n.name}</span></button>`).join('')}
      </div><div class="q-book" aria-live="polite"></div></div>
      <p class="q-caption">${protect?'投出前，可以再點選其他角色，比較不同的保護方式。':'連線表示農場裡的生態、研究與生活關係，位置為示意。'}</p>`;
  }
  function showNode(i) {
    const protect = s.step===1;
    const near = edges.filter(pair=>pair.includes(i)).map(([a,b])=>a===i?b:a);
    all('.q-node').forEach((el,n)=>el.classList.toggle('q-near',!protect && near.includes(n)));
    all('[data-edge]').forEach(el=>el.classList.toggle('q-cut',edges[+el.dataset.edge].includes(i)));
    const n = nodes[i];
    $('.q-book').innerHTML = n ? `<div class="q-heading">${pic(i)}<div><small>${protect?'優先保護':'試著移除'}　${num(i+1)}</small><h3>${n.name}</h3></div></div>
      <p>${n.desc}</p><div class="q-ink"><strong>${protect?n.action:'少了它，會有什麼改變？'}</strong>
      <p>${protect?n.benefit:n.effect}</p></div>${protect?'':`<p class="q-neighbors">牽動了${near.map(j=>nodes[j].name).join('、')}</p>`}` :
      `<div class="q-intro">${pic(protect?8:1)}<strong>${protect?'今晚，先照顧誰？':'從一條水圳想起'}</strong><p>${protect?'有些生命需要一小片黑暗，有些需要乾淨的水。你想先照顧誰的需要？':'如果水不再流進農場，除了田裡的稻子，還有誰會失去安身的地方？'}</p></div>`;
  }
  function options() {
    return `<div class="q-choices" hidden><div class="q-options">${rounds[s.step].map((item,i)=>
      `<button data-pick="${i}"><strong>${item.label}</strong><span>${item.detail}</span></button>`).join('')}</div>
      <p class="q-feedback" role="status"></p></div>`;
  }
  function trend() {
    return lead('螢火蟲愈來愈少，該怎麼做？','把時間軸移到 2040 年，看看草溝邊的變化，再選擇一種做法。') +
      `<div class="q-trend"><div class="q-chart">
        <div class="q-axis" aria-label="模擬觀察數量"><svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points="0,13 100,28 200,45 300,69"/></svg>
        ${counts.map((n,i)=>`<span style="left:${100*i/3}%;top:${100-n}%">${n}</span>`).join('')}</div>
        <input type="range" id="q-time" aria-label="觀察年份" min="0" max="3" step="1" value="${s.year}">
        <div class="q-ticks">${years.map((year,i)=>`<button data-year="${i}">${year}</button>`).join('')}</div></div>
        <div class="q-pressure" aria-live="polite"></div></div>
        <p class="q-caption">教學模擬，數量與環境變化均為假設情境。</p>` + options();
  }
  function showTrend() {
    const t=s.year;
    $('#q-time').value=t;
    $('#q-time').setAttribute('aria-valuetext',`${years[t]} 年，${counts[t]} 隻`);
    all('.q-ticks button').forEach((el,i)=>el.setAttribute('aria-pressed',i===t));
    all('.q-axis span').forEach((el,i)=>el.classList.toggle('q-now',i===t));
    $('.q-pressure').innerHTML=`<div>${years[t]} 年　觀察到 <b>${counts[t]}</b> 隻</div><p>${[
      '天一暗，水邊就有點點微光。草溝旁的步道多了幾盞新燈。',
      '步道亮到深夜。入夏後，夜裡的氣溫也比往年高。',
      '除了夜溫和照明，水質也出現變化，水草間的微光更少了。',
      '燈光、夜溫與水質都變了。新的道路又把連續的草溝切成了幾段。'
    ][t]}</p>`;
  }
  function excavation() {
    return lead('田裡留下了哪些記憶？','從土層中點出至少三個痕跡，再選一種你最想保存的記憶。')+
      `<div class="q-dig"><div class="q-earth">${traces.map(([img,x,y,label],i)=>
        `<button data-trace="${i}" aria-label="尋找${label}" style="left:${x}%;top:${y}%">${pic(img)}</button>`).join('')}</div>
        <div class="q-findings" aria-live="polite"></div></div>` + options();
  }
  function showTraces() {
    all('[data-trace]').forEach((el,i)=>{
      const found = s.found.includes(i);
      el.setAttribute('aria-pressed',found);
      el.setAttribute('aria-label',(found?'已找到':'尋找')+traces[i][3]);
    });
    const count = s.found.length;
    $('.q-findings').innerHTML = `<strong>已找到 ${count} / 5</strong>　${count?traces[s.found[count-1]][4]:'從泥土裡的一道水痕開始吧。'}
      <p>${count?s.found.map(i=>traces[i][3]).join('、')+'　':''}${count<3?`還差 ${3-count} 個痕跡。`:'可以選擇要保存的記憶了。'}</p>`;
  }
  function sharing() {
    const walker = `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="42" cy="15" r="7"/><path d="m25 15 34-3M32 13l3-9 13-1 4 9M40 24l-7 22 16 9 6 17m-21-26-6 15-13 10m6-30 19-17 10 13 11-2M63 28l-3 44M31 24q-13-9-15 10"/></svg>`;
    return lead('同一條田埂，誰能自在地走過？','選一種安排，看看哪些農場鄰居會優先得到活動空間。')+
      `<div class="q-actors">${[-1,7,11,13,9].map((n,i)=>`<div style="--delay:${i*.8}s">${n<0?walker:pic(n)}<span>${n<0?'人':nodes[n].name}</span></div>`).join('')}</div>`+options();
  }
  function showActors(i) {
    const groups = [[0],[1,2,3,4],[0,1,2,3,4],[0,4],[2,3],[0,1,2,3,4]];
    $('.q-actors').classList.toggle('q-cycle',i===5);
    all('.q-actors > div').forEach((el,n)=>el.classList.toggle('q-active',!!groups[i]?.includes(n)));
  }
  function writing(field,label,hint) {
    return `<div class="q-writing"><label for="q-${field}">${label}（選填）</label>
      <small>${s[field].length} / 180</small>
      <textarea id="q-${field}" data-field="${field}" rows="3" maxlength="180" placeholder="${hint}"></textarea></div>`;
  }
  const stamp = i => `<span class="q-stamp">${pic(stampArt[i])}<strong>${rounds[5][i].label}</strong></span>`;
  function postcard() {
    return lead('一百年後，你希望農場還有什麼？','從七枚水彩郵票裡選一枚，貼在寫給 2126 年的明信片上。')+
      `<div class="q-stamps">${stampArt.map((_,i)=>`<button data-pick="${i}" title="${rounds[5][i].detail}">${stamp(i)}</button>`).join('')}</div>
       <div class="q-post"><div><h3>給 2126 年的臺大農場</h3>
       <p class="q-mail" role="status"></p></div><div class="q-stamped" aria-hidden="true"></div>
       ${writing('letter','想留給未來的話','一百年後，走過這條田埂的你……')}</div>
       <p class="q-caption">明信片保存在你的夜訪手記中，不會寄出。</p>`;
  }
  function question() {
    return `<div class="q-pond"><p>夜深了，沿著水圳再走一小段。</p>
      <h2 id="quest-title" tabindex="-1">如果另一種生命也想繼續住在臺大農場，我們願意為牠改變多少自己的生活？</h2></div>` +
      writing('thought','我的想法','下次走過草溝，我想試著……') +
      `<p class="q-caption">留白也可以。你的文字只留在這台裝置，不會影響角色配對。</p>`;
  }
  const choices = () => s.answers.map((a,i)=>i<2?(i?'守護':'移除')+nodes[a].name:rounds[i][a].label);
  function outcome() {
    const i=result(s.answers), n=nodes[i];
    return `<div class="q-result"><div class="q-portrait">${pic(i)}<span>臺大農場　${num(i+1)} / 15</span></div>
      <div><p>今晚，和你的選擇最接近的是</p><h2 id="quest-title" tabindex="-1">${n.name}</h2>
      <h3>${n.tag}</h3><p>${n.reading}</p>
      <button data-action="card">翻開${n.name}圖卡　→</button></div></div>
      <div class="q-recap">${choices().map((label,j)=>`<div><small>${num(j+1)}　${steps[j]}</small>${j<2?nodes[s.answers[j]].name:label}</div>`).join('')}</div>
      <p class="q-caption" role="status">下載手記，收藏你的角色水彩畫、六次選擇和寫給未來的話。</p>`;
  }
  const unlocked = () => (s.step!==2||s.year===3)&&(s.step!==3||s.found.length>=3);
  const ready = () => s.step>=6 || (unlocked() && s.answers[s.step]!==null);
  function sync() {
    const q=s.step, a=s.answers[q];
    all('[data-pick]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.pick===a));
    if(q<2) showNode(a);
    if(q===2) showTrend();
    if(q===3) showTraces();
    if(q===4) showActors(a);
    if(q>=2 && q<=4) {
      $('.q-choices').hidden=!unlocked();
      $('.q-feedback').textContent=rounds[q][a]?.feedback||'';
    }
    if(q===5) {
      $('.q-stamped').innerHTML=a===null?'貼郵票處':stamp(a);
      $('.q-mail').textContent=rounds[q][a]?.feedback||'挑一枚郵票，留下一個心願。';
    }
    $('.q-next').disabled=!ready();
  }
  function paint() {
    const q = s.step;
    const pages=[grid,grid,trend,excavation,sharing,postcard,question,outcome];
    dialog.dataset.step=q;
    dialog.innerHTML=`<div class="q-top"><img src="assets/art/firefly.svg" alt=""><span>${titles[q]}</span>
      <div class="q-progress" aria-hidden="true">${steps.map((_,i)=>`<i class="${i<=q?'lit':''}"></i>`).join('')}</div>
      <small>${q<6?num(q+1)+' / 06':'六關完成'}</small>
      <button data-action="close" aria-label="關閉解謎">${icon('cross')}</button></div>
      <div class="q-scroll">${pages[q]()}</div>
      <div class="q-nav"><button data-action="back" ${q?'':'hidden'}>上一步</button>
      <button data-action="reset">重新開始</button>
      <button class="q-next" data-action="next">${q===7?icon('download'):''}${actions[q]}${q<7?'　→':''}</button></div>
      <div class="q-reset" hidden><p>清除這次的選擇和文字，從第一關開始？</p>
      <button data-action="cancel">取消</button><button data-action="clear">清除重玩</button></div>`;
    const field=$('[data-field]');
    if(field) field.value=s[field.dataset.field];
    sync();
    if(!dialog.open) dialog.showModal();
    $('#quest-title').focus({preventScroll:true});
    $('.q-scroll').scrollTop=0;
    dialog.scrollTop=0;
  }
  function move(step) {
    s.step=step;
    save();
    paint();
  }
  function resetPrompt(on) {
    $('.q-reset').hidden=!on;
    $('.q-nav').hidden=on;
    $('.q-scroll').inert=on;
    $(on?'[data-action="cancel"]':'[data-action="reset"]').focus();
  }
  dialog.addEventListener('cancel',event=>{
    if(!$('.q-reset').hidden) {event.preventDefault();resetPrompt(false);}
  });
  dialog.addEventListener('input',event=>{
    const el=event.target;
    if(el.id==='q-time') {
      s.year=+el.value;
      sync();
    } else if(el.dataset.field) {
      s[el.dataset.field]=el.value;
      $('.q-writing small').textContent=`${el.value.length} / 180`;
    } else return;
    save();
  });
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button) return;
    const {pick,trace,year,action}=button.dataset;
    if(pick!==undefined && unlocked()) {
      s.answers[s.step]=+pick;
      save();
      sync();
      const note=$('.q-book, .q-feedback, .q-mail');
      if(note && note.getBoundingClientRect().bottom>$('.q-scroll').getBoundingClientRect().bottom)
        note.scrollIntoView({block:'nearest',behavior:'instant'});
    } else if(trace!==undefined) {
      s.found=s.found.filter(i=>i!==+trace).concat(+trace);
      save();
      sync();
    } else if(year!==undefined) {
      s.year=+year;
      save();
      sync();
    } else if(action==='close') dialog.close();
    else if(action==='back') move(s.step-1);
    else if(action==='reset') resetPrompt(true);
    else if(action==='cancel') resetPrompt(false);
    else if(action==='clear') { s=blank(); move(0); }
    else if(action==='card') {
      dialog.close();
      window.dispatchEvent(new CustomEvent('farm-role',{detail:result(s.answers)}));
    } else if(action==='next' && ready()) {
      if(s.step<7) move(s.step+1);
      else {
        const notes={index:result(s.answers),choices:choices(),stamp:rounds[5][s.answers[5]].label,letter:s.letter,thought:s.thought};
        try {
          if(!window.saveKeepsake(notes)) throw new Error();
          $('.q-caption').textContent='已啟動下載。打開「我的十五分之一」檔案，就能離線閱讀或列印手記。';
        } catch {
          $('.q-caption').textContent='無法建立手記，請確認資料包已完整解壓縮，或換用其他瀏覽器。';
        }
      }
    }
  });
  window.openQuest=paint;
})();
