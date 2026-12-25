'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const titles = {home:'Overview',visitors:'Visitors',analytics:'Visitor analytics',settings:'Settings'};
  let tab = 'home', personId = '', page = 1, search = '', revision = 0;
  const number = value => Number(value).toLocaleString();
  const stamp = value => value ? new Date(value).toLocaleString('en-GB') : '—';
  const join = (...parts) => parts.filter(Boolean).join(' · ') || '—';
  function duration(value) {
    const s = Number(value);
    return s >= 3600 ? Math.floor(s/3600)+'h '+Math.floor(s%3600/60)+'m' : Math.floor(s/60)+'m '+s%60+'s';
  }
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function group(cls, ...children) {
    const node = el('div',null,cls);
    node.append(...children);
    return node;
  }
  const card = (title,...children) => group('card',el('h2',title),...children);
  const metrics = entries => group('metrics',...Object.entries(entries).map(([key,value]) =>
    group('metric card',el('span',key,'muted'),el('strong',value))));
  function chips(items) {
    return items.length ? group('',...items.map(v => el('span',v,'badge'))) : el('span','—','muted');
  }
  function table(headers,rows) {
    if (!rows.length) return el('p','No records yet.');
    const t = el('table'), head = t.createTHead().insertRow(), body = t.createTBody();
    headers.forEach(h => head.append(el('th',h)));
    for (const row of rows) {
      const tr = body.insertRow();
      for (const value of row) tr.insertCell().append(value instanceof Node ? value : String(value ?? '—'));
    }
    return group('scroll',t);
  }
  function aggregate(rows,key,field) {
    const counts = new Map();
    for (const row of rows) {
      const id = row[key];
      if (id) counts.set(id,(counts.get(id)||0)+(field ? Number(row[field]) : 1));
    }
    return Array.from(counts).sort((a,b)=>b[1]-a[1]);
  }
  function ranks(title,entries,format=number) {
    const panel = card(title);
    if (!entries.length) panel.append(el('p','No activity yet.'));
    for (const [key,count] of entries.slice(0,6)) {
      const bar = el('progress');
      bar.max = entries[0][1] || 1;
      bar.value = count;
      bar.setAttribute('aria-label',String(key));
      panel.append(group('rank',el('span',key),bar,el('span',format(count))));
    }
    return panel;
  }
  function chart(rows) {
    const lookup = new Map(rows.map(r=>[r.day,r]));
    const today = Date.now();
    const days = Array.from({length:365},(_,i)=>{
      const day = new Date(today-(364-i)*86400000).toISOString().slice(0,10);
      return lookup.get(day) || {day};
    });
    const select = el('select'), output = el('output',null,'gold'), slider = el('input');
    const labels = {visitors:'Visitors',clicks:'Clicks',views:'Tracked views',seconds:'Active time'};
    select.setAttribute('aria-label','Chart metric');
    for (const [key,label] of Object.entries(labels)) select.add(new Option(label,key));
    slider.type='range'; slider.id='day'; slider.min=0; slider.max=364; slider.value=364;
    slider.setAttribute('aria-label','Inspect day');
    function svg(tag,attrs) {
      const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
      for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
      return node;
    }
    const graph = svg('svg',{class:'chart',viewBox:'0 0 1000 200',preserveAspectRatio:'none','aria-hidden':'true'});
    const x = i => i*1000/364;
    function draw() {
      const values = days.map(day=>Number(day[select.value]||0));
      const max = Math.max(1,...values);
      const y = i => 194-188*values[i]/max;
      const marker = svg('circle',{r:5});
      graph.replaceChildren(...[6,53,100,147,194].map(h=>svg('line',{x1:0,x2:1000,y1:h,y2:h})),
        svg('path',{pathLength:1,d:'M'+values.map((_,i)=>x(i)+' '+y(i)).join(' L')}),marker);
      slider.oninput = () => {
        const i = Number(slider.value);
        marker.setAttribute('cx',x(i)); marker.setAttribute('cy',y(i));
        output.textContent = join(days[i].day,select.value==='seconds'?duration(values[i]):number(values[i])+' '+labels[select.value].toLowerCase());
        slider.setAttribute('aria-valuetext',output.textContent);
      };
      slider.oninput();
    }
    graph.onpointermove = e => {
      const rect = graph.getBoundingClientRect();
      slider.value = Math.round((e.clientX-rect.left)*364/rect.width);
      slider.oninput();
    };
    select.onchange = draw;
    draw();
    return group('card',group('row',el('h2','Last 365 days'),output,select),graph,slider,
      group('row muted',el('span',days[0].day),el('span','Daily activity · UTC'),el('span',days[364].day)));
  }
  function overview({totals,daily,units}) {
    $('home').replaceChildren(el('small','All time'),
      metrics({Visitors:number(totals.visitors),Favourites:number(totals.favourites),Clicks:number(totals.clicks),'Active time':duration(totals.seconds)}),
      chart(daily),group('grid',ranks('Floor views · 365 days',aggregate(units,'floor','views')),
        ranks('Time by unit · 365 days',aggregate(units,'unit','seconds'),duration)));
  }
  function directory({visitors,total}) {
    const rows = visitors.map(v=>{
      const name = el('button',v.name+' ↗','link');
      name.onclick = () => openTab('analytics',v.id);
      return [name,v.phone,chips(v.favourites)];
    });
    $('list').replaceChildren(table([tab==='analytics'?'Select a visitor':'Name','Mobile','Favourites'],rows));
    $('count').textContent = number(total)+' visitors · Page '+page;
    $('previous').disabled = page<=1;
    $('next').disabled = page*50>=total;
  }
  function detail({visitor:v,activity,favourites,history,visits,selections}) {
    const back = el('button','← All visitors','link');
    back.onclick = () => openTab('analytics');
    const floors = new Set([...activity,...selections,...visits.map(r=>r.context),v.initial_context].map(r=>r.floor).filter(Boolean));
    const clicks = aggregate(selections,'unit');
    const times = aggregate(activity,'unit','active_seconds');
    const events = [...history,...selections.map(r=>({...r,action:'Selected'}))].sort((a,b)=>b.occurred_at.localeCompare(a.occurred_at));
    const location = a => join(a.city,a.region,a.country);
    const sessions = new Map();
    for (const a of activity) {
      const visit = sessions.get(a.session_id) || {last:a.last_seen_at,seconds:0,clicks:0};
      visit.start = a.started_at;
      if (visit.last < a.last_seen_at) visit.last = a.last_seen_at;
      visit.seconds += Number(a.active_seconds);
      visit.clicks += Number(a.click_count);
      sessions.set(a.session_id,visit);
    }
    $('person').replaceChildren(group('row',back,el('span','Registered '+stamp(v.created_at),'muted')),
      group('row',el('h2',v.name),el('strong',v.phone,'mint')),
      metrics({'Clicks':number(v.total_clicks),'Active time':duration(v.total_active_seconds),
        'Most clicked unit':clicks[0]?.[0]??'—','Most time by unit':times[0]?.[1]?times[0][0]:'—'}),
      group('grid',card('Floors checked',chips([...floors].sort((a,b)=>a-b))),
        card('Favourites',chips(favourites.map(f=>f.unit)))),
      group('grid',ranks('Unit selections',clicks),ranks('Active time by unit',times,duration)),
      card('Sessions',el('p','Local times · Last seen is the latest recorded activity.'),
        table(['First activity','Last seen','Active time','Clicks'],Array.from(sessions.values(),
          s=>[stamp(s.start),stamp(s.last),duration(s.seconds),s.clicks]))),
      card('Browsing activity',
        table(['Started','Last seen','Page','Floor','Unit','Clicks','Active','Browser','Device','Location','Screen','Language','Time zone'],
          activity.map(a=>[stamp(a.started_at),stamp(a.last_seen_at),a.page,a.floor,a.unit,a.click_count,duration(a.active_seconds),
            [a.browser,a.browser_version].join(' '),join(a.device_type,a.operating_system),location(a),a.screen_width+' × '+a.screen_height,a.language,a.timezone]))),
      card('Selections & favourites',table(['Time','Action','Floor','Unit'],events.map(e=>[stamp(e.occurred_at),e.action,e.floor,e.unit]))),
      card('Visit history',table(['Time','Floor','Unit','Location','Language','Time zone','Browser details'],
        [{created_at:v.created_at,context:v.initial_context},...visits].sort((a,b)=>b.created_at.localeCompare(a.created_at))
          .map(({created_at,context:c})=>[stamp(created_at),c.floor,c.unit,location(c),c.language,c.timezone,c.browser]))));
  }

  async function api(action,method='GET',body) {
    const response = await fetch('/api/admin?action='+action,{method,cache:'no-store',
      headers:body?{'Content-Type':'application/json'}:{},body:JSON.stringify(body)});
    if (response.ok && action.startsWith('export')) return response.blob();
    const data = await response.json();
    if (!response.ok) throw Object.assign(new Error(data.error || 'Could not load data.'),{status:response.status});
    return data;
  }
  function status(message='',error=false) {
    $('status').textContent = message;
    $('status').classList.toggle('error',error);
  }
  function reset() {
    revision++;
    $('dashboard').hidden=true;
    $('login').hidden=false;
    $('search').value=search=personId='';
    page=1;
    for (const id of ['home','list','person','count','status']) $(id).replaceChildren();
    $('login-error').textContent='';
    $('password').value='';
  }
  function fail(error) {
    if (error.status===401) reset();
    else status(error.message,true);
  }
  async function openTab(next,id='',initial=false) {
    const ticket=++revision;
    tab=next;
    personId=id;
    const section=id?'person':next==='visitors'||next==='analytics'?'directory':next;
    $('title').textContent=titles[next];
    document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-current',b.dataset.tab===next?'page':'false'));
    for (const key of ['home','directory','person','settings']) $(key).hidden=key!==section;
    $('export').hidden=section==='settings'||section==='person';
    $('export').textContent=section==='directory'&&search?'Export results':'Export Excel';
    if (section==='settings') $('mode-form').reset();
    $('search').value=search;
    if (section==='directory') {
      $('list').replaceChildren();
      $('previous').disabled=$('next').disabled=true;
      $('count').textContent='';
    }
    if (section==='person') $('person').replaceChildren();
    status('Loading…');
    try {
      const action = id?'detail&id='+encodeURIComponent(id):section==='directory'?
        'directory&page='+page+'&search='+encodeURIComponent(search):section==='settings'?'settings':'overview';
      const result = await api(action);
      if (ticket!==revision) return;
      $('login').hidden=true;
      $('dashboard').hidden=false;
      status();
      if (section==='settings') $('mode-form').elements.mode.value=String(result.dimensionMode??dimensionDisplayMode);
      else if (section==='home') overview(result);
      else if (id) detail(result);
      else directory(result);
    } catch(error) {
      if (ticket===revision && !initial) fail(error);
    }
  }
  $('login-form').onsubmit=async event=>{
    event.preventDefault();
    revision++;
    const button = event.currentTarget.querySelector('button');
    button.disabled=true;
    button.textContent='Signing in…';
    $('login-error').textContent='';
    try {
      await api('login','POST',{password:$('password').value});
      $('password').value='';
      $('login').hidden=true;
      $('dashboard').hidden=false;
      openTab('home');
    } catch(error) { $('login-error').textContent=error.message; }
    finally { button.disabled=false; button.textContent='Sign in'; }
  };
  $('logout').onclick=async()=>{
    try { await api('logout','DELETE'); reset(); }
    catch(error) { fail(error); }
  };
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>openTab(b.dataset.tab));
  $('refresh').onclick=()=>openTab(tab,personId);
  $('search-form').onsubmit=e=>{
    e.preventDefault();
    search=$('search').value.trim(); page=1; openTab(tab);
  };
  $('next').onclick=()=>{page++;openTab(tab);};
  $('previous').onclick=()=>{page=Math.max(1,page-1);openTab(tab);};
  $('mode-form').onsubmit=async e=>{
    e.preventDefault();
    const ticket=++revision;
    const button=e.currentTarget.querySelector('button');
    button.disabled=true;
    try {
      const mode=Number(e.currentTarget.elements.mode.value);
      await api('settings','POST',{mode});
      if (ticket===revision) status('Saved. Desktop galleries use mode '+mode+' on the next page load.');
    } catch(error) { fail(error); }
    finally { button.disabled=false; }
  };
  $('export').onclick=async()=>{
    $('export').disabled=true;
    try {
      const file=await api('export&search='+encodeURIComponent(tab==='home'?'':search));
      if ($('dashboard').hidden) return;
      const link=el('a');
      link.href=URL.createObjectURL(file);
      link.download='mayfair-visitors.xlsx';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    } catch(error) { fail(error); }
    finally { $('export').disabled=false; }
  };
  openTab('home','',true);
})();
