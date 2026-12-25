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
  let chartObserver;
  let range = 7, metric = 'visitors';
  function chart(rows) {
    const lookup = new Map(rows.map(r=>[r.day,r]));
    const labels = {visitors:'Visitors',clicks:'Clicks',views:'Tracked views',seconds:'Active time'};
    const select = el('select'), period = el('select'), output = el('output',null,'gold');
    select.setAttribute('aria-label','Chart metric');
    period.setAttribute('aria-label','Date range');
    for (const [key,label] of Object.entries(labels)) select.add(new Option(label,key));
    for (const n of [7,30,90,365]) period.add(new Option('Last '+n+' days',n));
    select.value=metric;
    period.value=range;
    function svg(tag,attrs) {
      const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
      return node;
    }
    const graph=svg('svg',{class:'chart',role:'slider',tabindex:0,'aria-valuemin':1});
    let selected=range-1;
    function draw() {
      const {width:w,height:h}=graph.getBoundingClientRect();
      if (!w || !h) return;
      const today=Date.now();
      const days=Array.from({length:range},(_,i)=>new Date(today-(range-1-i)*86400000).toISOString().slice(0,10));
      const values=days.map(day=>Number(lookup.get(day)?.[metric]||0));
      const bars=range<=30, left=58, bottom=h-32, right=w-24, height=bottom-18;
      const step=(right-left)/(bars?range:range-1);
      const max=Math.max(1,...values), ticks=Math.min(4,max), interval=Math.ceil(max/ticks);
      const x=i=>left+step*(i+(bars ? 0.5 : 0));
      const y=value=>bottom-height*value/(interval*ticks);
      const format=value=>metric==='seconds'?duration(value):number(value);
      const date=(i,year=false)=>new Date(days[i]).toLocaleDateString('en-GB',
        {timeZone:'UTC',day:'numeric',month:'short',year:year?'numeric':undefined});
      graph.replaceChildren();
      graph.setAttribute('aria-label',labels[metric]+' by day');
      graph.setAttribute('aria-valuemax',range);
      function label(text,x,y,anchor) {
        const node=svg('text',{x,y,'text-anchor':anchor});
        node.textContent=text;
        graph.append(node);
      }
      for(let i=0;i<=ticks;i++){
        const v=interval*i;
        graph.append(svg('line',{x1:left,x2:right,y1:y(v),y2:y(v)}));
        label(format(v),left-9,y(v)+4,'end');
      }
      const count=Math.min(range,Math.max(2,Math.floor((right-left)/68)));
      for(let i=0;i<count;i++){
        const k=Math.round(i*(range-1)/(count-1));
        label(date(k),x(k),bottom+22,'middle');
      }
      const series=svg('g',{class:'series'});
      if (bars) {
        const width=Math.min(58,step*.64);
        values.forEach((v,i)=>series.append(svg('rect',{class:'bar',x:x(i)-width/2,y:y(v),width,height:bottom-y(v),rx:Math.min(width/4,6)})));
      } else {
        const path='M'+values.map((v,i)=>x(i)+' '+y(v)).join(' L');
        series.append(svg('path',{d:path+' V'+bottom+' H'+left+' Z',fill:'#a2ebd01a'}),svg('path',{class:'trend',d:path}));
      }
      const guide=svg('line',{class:'guide',y1:18,y2:bottom}), point=svg('circle',{r:5});
      graph.append(series,guide,point);
      function inspect(index) {
        selected=Math.min(range-1,Math.max(0,index));
        const v=values[selected];
        guide.setAttribute('x1',x(selected));guide.setAttribute('x2',x(selected));
        point.setAttribute('cx',x(selected));point.setAttribute('cy',y(v));
        if (bars) Array.from(series.children).forEach((bar,i)=>bar.classList.toggle('selected',i===selected));
        output.textContent=join(date(selected,true),labels[metric]+' '+format(v));
        graph.setAttribute('aria-valuenow',selected+1);
        graph.setAttribute('aria-valuetext',output.textContent);
      }
      graph.onpointerdown=graph.onpointermove=e=>inspect(Math.round((e.clientX-graph.getBoundingClientRect().left-x(0))/step));
      graph.onkeydown=e=>{
        const keys={ArrowRight:selected+1,ArrowUp:selected+1,ArrowDown:selected-1,ArrowLeft:selected-1,Home:0,End:range-1};
        if(Object.hasOwn(keys,e.key)){e.preventDefault();inspect(keys[e.key]);}
      };
      inspect(selected);
    }
    select.onchange=()=>{metric=select.value;draw();};
    period.onchange=()=>{range=Number(period.value);selected=range-1;draw();};
    chartObserver=new ResizeObserver(draw);
    chartObserver.observe(graph);
    return group('card',group('row',el('h2','Daily activity'),group('chart-options',period,select)),
      graph,group('row',output,el('small','UTC')));
  }
  function overview({totals,daily,units}) {
    $('home').replaceChildren(el('small','All time'),
      metrics({Visitors:number(totals.visitors),Favourites:number(totals.favourites),Clicks:number(totals.clicks),'Active time':duration(totals.seconds)}),
      chart(daily),group('grid',ranks('Floor views · 365 days',aggregate(units,'floor','views')),
        ranks('Time by unit · 365 days',aggregate(units,'unit','seconds'),duration)));
  }
  function directory({visitors,total,totals}) {
    const analytics=tab==='analytics';
    if (analytics) total=Number(totals.visitors);
    const rows = visitors.map(v=>{
      const name = el('button',v.name+' ↗','link');
      name.onclick = () => openTab('analytics',v.id);
      if (analytics) return [name,el('strong',number(v.total_clicks),'mint'),duration(v.total_active_seconds),
        number(v.page_views),v.floors.join(', ')||'—',stamp(v.last_seen),join(v.browser,v.device),join(v.city,v.country)];
      return [name,v.phone,chips(v.favourites)];
    });
    const headers=analytics?['Visitor','Clicks','Active time','Views','Floors','Last seen','Browser & device','Location']:['Name','Mobile','Favourites'];
    $('list').replaceChildren(table(headers,rows));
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
    chartObserver?.disconnect();
    closeMenu();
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
    closeMenu();
    $('downloads').hidden=section==='settings'||section==='person';
    $('refresh').setAttribute('aria-busy','true');
    if (section==='home') chartObserver?.disconnect();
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
        (next==='analytics'?'list':'directory')+'&page='+page+'&search='+encodeURIComponent(search):section==='settings'?'settings':'overview';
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
    } finally {
      if(ticket===revision) $('refresh').setAttribute('aria-busy','false');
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
  $('contact').onclick=()=>{
    $('copy-status').textContent='';
    $('support').showModal();
  };
  $('close-support').onclick=()=>$('support').close();
  document.querySelectorAll('.copy').forEach(button=>button.onclick=async()=>{
    const link=button.parentElement.querySelector('a');
    try {
      await navigator.clipboard.writeText(link.textContent);
      $('copy-status').textContent=link.protocol==='mailto:'?'Email copied':'Number copied';
    } catch {
      window.getSelection().selectAllChildren(link);
      $('copy-status').textContent='Selected. Use your device’s Copy command.';
    }
  });
  function closeMenu(){
    $('formats').hidden=true;
    $('export').setAttribute('aria-expanded','false');
  }
  $('export').onclick=()=>{
    $('formats').hidden=!$('formats').hidden;
    $('export').setAttribute('aria-expanded',String(!$('formats').hidden));
  };
  document.addEventListener('click',e=>{if(!$('downloads').contains(e.target)) closeMenu();});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!$('formats').hidden){closeMenu();$('export').focus();}
  });
  document.querySelectorAll('[data-format]').forEach(button=>button.onclick=async()=>{
    const format=button.dataset.format;
    closeMenu();
    $('export').focus();
    $('export').disabled=true;
    try {
      const file=await api('export&format='+format+'&search='+encodeURIComponent(tab==='home'?'':search));
      if ($('dashboard').hidden) return;
      const link=el('a');
      link.href=URL.createObjectURL(file);
      link.download='mayfair-visitors.'+format;
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    } catch(error) { fail(error); }
    finally { $('export').disabled=false; }
  });
  openTab('home','',true);
})();
