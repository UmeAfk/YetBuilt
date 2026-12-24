'use strict';

window.MayfairCuration = (() => {
  let profile = null;
  let loadError = '';
  let gatePromise;
  let resolveGate;
  let dialog;
  let submitting = false;
  let closing;
  let currentUnit = null;
  let headerHeart;
  const page = document.querySelector('.stage')?.dataset.view;
  const protectedPage = page === 'plan' || page === 'gallery';

  async function request(method = 'GET', body) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch('/api/curation', {
        method, credentials: 'same-origin', signal: controller.signal,
        headers: body ? {'Content-Type':'application/json'} : {},
        body: body ? JSON.stringify(body) : undefined
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Please try again.');
      return result;
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('This is taking a little longer. Please try again.');
      throw error;
    } finally { clearTimeout(timeout); }
  }

  function context() {
    const params = new URLSearchParams(location.search);
    const floor = Number(params.get('floor'));
    let unit;
    if (plans[floor]?.[2].includes(params.get('area'))) unit = getPlanUnitNumber(floor, params.get('area'));
    return { language: navigator.language, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      screen: `${screen.width}×${screen.height}`, floor, unit };
  }

  function emitChange() {
    document.dispatchEvent(new CustomEvent('curation:changed'));
  }

  function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function heartIcon() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true');
    const path = document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d','M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z');
    svg.append(path); return svg;
  }

  function buildDialog() {
    if (dialog) return dialog;
    dialog = make('dialog', 'curation-dialog');
    dialog.id = 'curation-dialog';
    dialog.setAttribute('aria-labelledby', 'curation-title');
    dialog.addEventListener('close', () => {
      if (resolveGate) { resolveGate(Boolean(profile)); resolveGate = null; gatePromise = null; }
      if (protectedPage && !profile) location.assign('./');
    });
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      if (!submitting) closeDialog();
    });
    document.body.append(dialog);
    return dialog;
  }

  function closeDialog() {
    if (closing) return closing;
    if (!dialog?.open) return Promise.resolve();
    closing = (async () => {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        dialog.classList.add('is-closing');
        let timer;
        await Promise.race([
          Promise.allSettled(dialog.getAnimations().map(animation => animation.finished)),
          new Promise(resolve => { timer = setTimeout(resolve, 400); })
        ]);
        clearTimeout(timer);
      }
      dialog.close();
      dialog.classList.remove('is-closing');
    })().finally(() => { closing = null; });
    return closing;
  }

  function closeButton() {
    const close = make('button', 'curation-close', '×');
    close.type = 'button'; close.setAttribute('aria-label', 'Close favourites');
    close.addEventListener('click', () => { if (!submitting) closeDialog(); });
    return close;
  }

  function renderSignup() {
    const panel = buildDialog();
    panel.replaceChildren(closeButton());
    const heading = make('h2', 'curation-eyebrow curation-signup-title', 'A HOME, UNIQUELY YOURS');
    heading.id = 'curation-title'; panel.append(heading);
    const form = make('form', 'curation-form');
    form.noValidate = true;
    for (const [id, label, type, autocomplete] of [['name','Your name','text','name'],['phone','Mobile number','tel','tel']]) {
      const field = make('label', 'curation-field', label);
      const input = make('input');
      input.name = id; input.id = 'curation-' + id; input.type = type; input.autocomplete = autocomplete;
      input.required = true; input.maxLength = id === 'name' ? 100 : 12;
      input.setAttribute('aria-describedby', 'curation-error');
      if (id === 'name') {
        input.minLength = 2;
        input.addEventListener('input', () => input.removeAttribute('aria-invalid'));
        field.append(input);
      } else {
        input.inputMode = 'numeric'; input.autocomplete = 'tel-national'; input.placeholder = '9876 543 210';
        input.pattern = '[6-9][0-9]{3} [0-9]{3} [0-9]{3}';
        const phoneField = make('div', 'curation-phone');
        const prefix = make('span', 'curation-phone-prefix', '+91'); prefix.setAttribute('aria-hidden','true');
        input.setAttribute('aria-label', 'Indian mobile number, country code +91');
        phoneField.append(prefix, input); field.append(phoneField);
        input.addEventListener('input', () => {
          const digitPosition = input.value.slice(0, input.selectionStart ?? input.value.length).replace(/\D/g,'').length;
          input.value = MayfairContact.formatMobile(MayfairContact.nationalMobile(input.value) || input.value);
          let caret = 0, count = 0;
          while (caret < input.value.length && count < digitPosition) if (/\d/.test(input.value[caret++])) count++;
          input.setSelectionRange(caret, caret);
          input.removeAttribute('aria-invalid');
        });
        input.addEventListener('paste', event => {
          const pasted = event.clipboardData?.getData('text');
          if (!pasted) return;
          if (input.selectionStart !== 0 || input.selectionEnd !== input.value.length) return;
          event.preventDefault();
          const national = MayfairContact.nationalMobile(pasted);
          if (!national) {
            error.textContent = 'Paste a 10-digit Indian mobile number, with or without +91.';
            input.setAttribute('aria-invalid','true'); return;
          }
          input.value = MayfairContact.formatMobile(national);
          input.removeAttribute('aria-invalid'); error.textContent = '';
        });
        input.addEventListener('change', () => {
          // Handle browser/OS phone autofill as well as ordinary keyboard input.
          const national = MayfairContact.nationalMobile(input.value);
          if (national) input.value = MayfairContact.formatMobile(national);
        });
      }
      form.append(field);
    }
    const privacy = make('details', 'curation-privacy');
    privacy.id = 'curation-privacy';
    privacy.append(make('summary', '', 'How your details are used'));
    privacy.append(make('p', '', 'We store your name, mobile number, saved homes, plan visits, click counts and active time on the site, plus browser/device information, language, time zone, visit time and approximate city/country supplied by our host. This helps personalise your favourites and understand interest in Mayfair. We do not request your precise location. A cookie remembers your favourites for 90 days on this browser.'));
    privacy.append(make('p', '', 'Contact details are not verified and this is not a secure account: anyone using this browser can see its saved homes. You can delete your favourites and submitted details from “Favourites”. Saving favourites does not request a callback.'));
    const error = make('p', 'curation-error'); error.id = 'curation-error'; error.setAttribute('role','status');
    const submit = make('button', 'primary curation-submit', 'Explore & save favourites'); submit.type = 'submit';
    const notice = make('p', 'curation-notice', 'By continuing, you agree to saving your name, mobile number, favourites, click counts, active time and visit/device information, including approximate city/country, for your favourites and visitor insights.');
    form.append(error, submit, notice, privacy);
    form.addEventListener('submit', async event => {
      event.preventDefault(); if (submitting) return;
      const data = new FormData(form);
      const name = MayfairContact.normaliseName(data.get('name'));
      const phone = String(data.get('phone'));
      if (!MayfairContact.validName(name)) {
        error.textContent = 'Enter your name using letters, spaces, apostrophes or hyphens.';
        form.elements.name.setAttribute('aria-invalid','true'); form.elements.name.focus(); return;
      }
      if (!MayfairContact.validMobile(phone)) {
        error.textContent = 'Enter a valid 10-digit mobile number starting with 6, 7, 8 or 9. Repeated and obvious dummy numbers are not accepted.';
        form.elements.phone.setAttribute('aria-invalid','true'); form.elements.phone.focus(); return;
      }
      submitting = true; submit.disabled = true; submit.textContent = 'Preparing your favourites…'; error.textContent = '';
      try {
        const result = await request('POST', {name,phone:'+91'+MayfairContact.nationalMobile(phone),consent:true,context:context()});
        profile = result.profile; loadError = '';
        document.documentElement.classList.remove('curation-locked'); emitChange(); await closeDialog();
      } catch (failure) { error.textContent = failure.message; }
      finally { submitting = false; submit.disabled = false; submit.textContent = 'Explore & save favourites'; }
    });
    panel.append(form);
    if (loadError) error.textContent = loadError;
  }

  function findResidence(unit) {
    for (const floor of unlockedPlanFloors) for (const area of plans[floor][2]) {
      if (getPlanUnitNumber(floor, area) === unit) return { floor, area, label: getPlanUnitLabel(floor, area) };
    }
  }

  function renderCollection() {
    const panel = buildDialog(); panel.replaceChildren(closeButton());
    panel.append(make('p','curation-eyebrow','YOUR MAYFAIR FAVOURITES'));
    const heading = make('h2','',`${profile.name.split(' ')[0]}’s favourites.`); heading.id = 'curation-title'; panel.append(heading);
    panel.append(make('p','curation-copy','The homes you keep coming back to. Saved on this browser.'));
    const list = make('div','curation-saved');
    for (const unit of profile.favourites) {
      const residence = findResidence(unit); if (!residence) continue;
      const row = make('div','curation-saved-row');
      const link = make('a','',`Unit ${residence.label} · Floor ${residence.floor}`);
      link.href = 'floor-plan?' + new URLSearchParams({floor:residence.floor,area:residence.area});
      row.append(link); list.append(row);
    }
    if (!list.children.length) list.append(make('p','curation-empty','Tap a heart beside any available home to add it to your favourites.'));
    panel.append(list);
    const status = make('p','curation-error'); status.setAttribute('role','status'); panel.append(status);
    const remove = make('button','curation-delete','Delete my favourites & details'); remove.type = 'button';
    remove.addEventListener('click', async () => {
      if (!confirm('Delete your saved homes, contact details and visit information?')) return;
      remove.disabled = true;
      try {
        await request('DELETE'); profile = null; emitChange();
        await closeDialog();
      } catch (error) { status.textContent = error.message; remove.disabled = false; }
    });
    panel.append(remove);
  }

  const ready = request().then(result => { profile = result.profile; })
    .catch(error => { loadError = error.message; })
    .finally(() => emitChange());

  async function requireProfile() {
    await ready;
    if (profile) return true;
    if (gatePromise) return gatePromise;
    gatePromise = new Promise(resolve => { resolveGate = resolve; });
    renderSignup(); dialog.showModal(); return gatePromise;
  }

  async function recordVisit() {
    await ready;
    if (activityContext.floor !== context().floor) { flushActivity(); resetActivity(); }
    flushActivity();
    if (profile) request('PATCH',{action:'visit',context:context()}).catch(()=>{});
  }

  function createSaveButton(unit,label) {
    const button = make('button','unit-save'); button.type = 'button';
    const caption = make('span','favourite-caption');
    button.append(heartIcon(), caption);
    const update = () => {
      const saved = Boolean(profile?.favourites.includes(unit));
      button.setAttribute('aria-pressed',String(saved));
      button.setAttribute('aria-label',`${saved ? 'Remove' : 'Add'} unit ${label}${saved ? ' from' : ' to'} favourites`);
      button.title = saved ? 'Remove from favourites' : 'Add to favourites';
      caption.textContent = saved ? 'Favourited' : 'Favourite this unit';
    };
    update();
    // A page has only a few buttons. An abort signal prevents retaining old
    // floor buttons after navigation rebuilds the unit list.
    const controller = new AbortController();
    document.addEventListener('curation:changed',()=>{
      if (!button.isConnected) { controller.abort(); return; }
      update();
    },{signal:controller.signal});
    button.addEventListener('click',async()=>{
      if (!await requireProfile()) return;
      button.disabled = true;
      try {
        const result = await request('PATCH',{action:'favourite',unit,saved:!profile.favourites.includes(unit)});
        profile = result.profile; emitChange();
        if (dialog?.open && !resolveGate) renderCollection();
      } catch (error) {
        const notice = document.querySelector('#collection-status'); if (notice) notice.textContent = error.message;
      } finally { button.disabled = false; update(); }
    });
    return button;
  }

  document.addEventListener('DOMContentLoaded',async()=>{
    const button = make('button','collection-launch glass'); button.type = 'button';
    headerHeart = button;
    button.setAttribute('aria-label','Favourites'); button.title = 'Favourites';
    button.append(heartIcon());
    button.addEventListener('click',async()=>{
      if (!await requireProfile()) return;
      if (protectedPage) {
        if (!currentUnit) return;
        button.disabled = true;
        try {
          const result = await request('PATCH',{action:'favourite',unit:currentUnit,saved:!profile.favourites.includes(currentUnit)});
          profile = result.profile; emitChange();
        } catch (error) { document.querySelector('#collection-status').textContent = error.message; }
        finally { syncHeaderHeart(); }
        return;
      }
      renderCollection(); if (!dialog.open) dialog.showModal();
    });
    const inspector = document.querySelector('#inspector');
    const collapse = document.querySelector('.panel-toggle');
    if (collapse) {
      button.classList.add('panel-favourites');
      collapse.before(button);
    } else document.querySelector('main').append(button);
    const status = make('span','sr-only'); status.id = 'collection-status'; status.setAttribute('role','status'); document.body.append(status);
    if (page === 'gallery') {
      const params = new URLSearchParams(location.search), floor = Number(params.get('floor'));
      const area = params.get('type') === 'duplex' ? 'East' : params.get('area') || plans[floor]?.[2][0];
      if (plans[floor]?.[2].includes(area) && inspector) {
        setCurrentUnit(getPlanUnitNumber(floor,area));
      }
    }
    if (protectedPage && await requireProfile()) {
      document.documentElement.classList.remove('curation-locked'); recordVisit();
    }
    syncHeaderHeart();
  });

  function syncHeaderHeart() {
    if (!headerHeart || !protectedPage) return;
    const saved = Boolean(profile?.favourites.includes(currentUnit));
    headerHeart.disabled = !currentUnit;
    headerHeart.setAttribute('aria-pressed',String(saved));
    headerHeart.setAttribute('aria-label', currentUnit ? `${saved ? 'Remove' : 'Add'} unit ${currentUnit} ${saved ? 'from' : 'to'} favourites` : 'Select a unit to favourite');
    headerHeart.title = currentUnit ? saved ? 'Unfavourite unit' : 'Favourite unit' : 'Select a unit first';
  }
  function setCurrentUnit(unit) {
    if (unit !== currentUnit || activityContext.floor !== context().floor) { flushActivity(); currentUnit = unit; resetActivity(); }
    syncHeaderHeart();
  }
  document.addEventListener('curation:changed',syncHeaderHeart);

  let activityId = crypto.randomUUID(), clicks = 0, activeSeconds = 0, lastTick = performance.now(), lastInteraction = performance.now();
  let activityContext = context();
  let sessionId;
  try { sessionId = sessionStorage.getItem('mayfair-session') || crypto.randomUUID(); sessionStorage.setItem('mayfair-session',sessionId); }
  catch { sessionId = crypto.randomUUID(); }
  function resetActivity() { activityId = crypto.randomUUID(); clicks = 0; activeSeconds = 0; lastTick = performance.now(); activityContext = {...context(),unit:currentUnit}; }
  function tickActivity() {
    const now = performance.now();
    if (profile && document.visibilityState === 'visible' && document.hasFocus() && now-lastInteraction<60000)
      activeSeconds += Math.min(15,(now-lastTick)/1000);
    lastTick = now;
  }
  function flushActivity() {
    tickActivity();
    if (!profile) return;
    const info = activityContext;
    fetch('/api/curation',{method:'PATCH',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'activity',context:info,activity:{id:activityId,sessionId,page,
        clicks,seconds:Math.floor(activeSeconds),screenWidth:screen.width,screenHeight:screen.height}})}).catch(()=>{});
  }
  document.addEventListener('click',()=>{ if (profile) clicks++; lastInteraction=performance.now(); },{capture:true});
  for (const event of ['pointerdown','keydown','scroll']) document.addEventListener(event,()=>{lastInteraction=performance.now();},{passive:true});
  document.addEventListener('visibilitychange',flushActivity);
  window.addEventListener('pagehide',flushActivity);
  setInterval(()=>{tickActivity();flushActivity();},10000);
  return { requireProfile, createSaveButton, recordVisit, setCurrentUnit };
})();
