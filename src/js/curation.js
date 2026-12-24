'use strict';

window.MayfairCuration = (() => {
  let profile = null;
  let loadError = '';
  let gatePromise;
  let resolveGate;
  let dialog;
  let submitting = false;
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

  function buildDialog() {
    if (dialog) return dialog;
    dialog = make('dialog', 'curation-dialog');
    dialog.id = 'curation-dialog';
    dialog.setAttribute('aria-labelledby', 'curation-title');
    dialog.addEventListener('close', () => {
      if (resolveGate) { resolveGate(Boolean(profile)); resolveGate = null; gatePromise = null; }
      if (protectedPage && !profile) location.assign('./');
    });
    dialog.addEventListener('cancel', event => { if (submitting) event.preventDefault(); });
    document.body.append(dialog);
    return dialog;
  }

  function closeButton() {
    const close = make('button', 'curation-close', '×');
    close.type = 'button'; close.setAttribute('aria-label', 'Close collection');
    close.addEventListener('click', () => { if (!submitting) dialog.close(); });
    return close;
  }

  function renderSignup() {
    const panel = buildDialog();
    panel.replaceChildren(closeButton());
    panel.append(make('p', 'curation-eyebrow', 'A HOME, UNIQUELY YOURS'));
    const heading = make('h2', '', 'Curate your Mayfair.'); heading.id = 'curation-title';
    panel.append(heading, make('p', 'curation-copy', 'Explore the details. Save the homes that feel like you. Keep your favourites together on this browser.'));
    const form = make('form', 'curation-form');
    for (const [id, label, type, autocomplete] of [['name','Your name','text','name'],['phone','Mobile number','tel','tel']]) {
      const field = make('label', 'curation-field', label);
      const input = make('input');
      input.name = id; input.id = 'curation-' + id; input.type = type; input.autocomplete = autocomplete;
      input.required = true; input.maxLength = id === 'name' ? 100 : 35;
      if (id === 'name') input.minLength = 2;
      else { input.inputMode = 'tel'; input.placeholder = '+91 98765 43210'; }
      field.append(input); form.append(field);
    }
    const privacy = make('details', 'curation-privacy');
    privacy.append(make('summary', '', 'Your details, thoughtfully handled'));
    privacy.append(make('p', '', 'We store your name, mobile number, saved homes and plan visits, plus browser/device information, language, time zone, visit time and approximate city/country supplied by our host. This helps personalise your collection and understand interest in Mayfair. We do not request your precise location. A cookie remembers your collection for 90 days on this browser.'));
    privacy.append(make('p', '', 'Contact details are not verified and this is not a secure account: anyone using this browser can see its saved homes. You can delete your collection and submitted details from “Your collection”. No callback is requested unless you choose it below.'));
    form.append(privacy);
    for (const [name, text, required] of [
      ['consent','I agree to my details and visit information being used to create my collection as described above.',true],
      ['callback','I’d like a callback about my favourite homes. (Optional)',false]
    ]) {
      const label = make('label', 'curation-check');
      const input = make('input'); input.type = 'checkbox'; input.name = name; input.required = required;
      label.append(input, make('span','',text)); form.append(label);
    }
    const error = make('p', 'curation-error'); error.id = 'curation-error'; error.setAttribute('role','status');
    const submit = make('button', 'primary curation-submit', 'Create my collection & explore'); submit.type = 'submit';
    form.append(error, submit, make('p','curation-footnote','A considered shortlist. A little closer to home.'));
    form.addEventListener('submit', async event => {
      event.preventDefault(); if (submitting) return;
      const data = new FormData(form);
      const name = String(data.get('name')).trim(), phone = String(data.get('phone')).trim();
      if (name.length < 2 || !/^\+?\d{8,15}$/.test(phone.replace(/[\s().-]/g,''))) {
        error.textContent = 'Please enter your name and a valid mobile number, including country code if outside India.'; return;
      }
      submitting = true; submit.disabled = true; submit.textContent = 'Preparing your collection…'; error.textContent = '';
      try {
        const result = await request('POST', {name,phone,consent:data.has('consent'),callback:data.has('callback'),context:context()});
        profile = result.profile; loadError = '';
        document.documentElement.classList.remove('curation-locked'); emitChange(); dialog.close();
      } catch (failure) { error.textContent = failure.message; }
      finally { submitting = false; submit.disabled = false; submit.textContent = 'Create my collection & explore'; }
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
    panel.append(make('p','curation-eyebrow','YOUR MAYFAIR COLLECTION'));
    const heading = make('h2','',`${profile.name.split(' ')[0]}’s shortlist.`); heading.id = 'curation-title'; panel.append(heading);
    panel.append(make('p','curation-copy','The homes you keep coming back to. Saved on this browser.'));
    const list = make('div','curation-saved');
    for (const unit of profile.favourites) {
      const residence = findResidence(unit); if (!residence) continue;
      const row = make('div','curation-saved-row');
      const link = make('a','',`Unit ${residence.label} · Floor ${residence.floor}`);
      link.href = 'floor-plan?' + new URLSearchParams({floor:residence.floor,area:residence.area});
      row.append(link, createSaveButton(unit,residence.label)); list.append(row);
    }
    if (!list.children.length) list.append(make('p','curation-empty','Tap a heart beside any available home to start your collection.'));
    panel.append(list);
    const status = make('p','curation-error'); status.setAttribute('role','status'); panel.append(status);
    const remove = make('button','curation-delete','Delete my collection & details'); remove.type = 'button';
    remove.addEventListener('click', async () => {
      if (!confirm('Delete your saved homes, contact details and visit information?')) return;
      remove.disabled = true;
      try {
        await request('DELETE'); profile = null; emitChange();
        if (protectedPage) location.assign('./'); else dialog.close();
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
    if (profile) request('PATCH',{action:'visit',context:context()}).catch(()=>{});
  }

  function createSaveButton(unit,label) {
    const button = make('button','unit-save'); button.type = 'button';
    const update = () => {
      const saved = Boolean(profile?.favourites.includes(unit));
      button.textContent = saved ? '♥' : '♡'; button.setAttribute('aria-pressed',String(saved));
      button.setAttribute('aria-label',`${saved ? 'Remove' : 'Save'} unit ${label}${saved ? ' from' : ' to'} your collection`);
      button.title = saved ? 'Saved to your collection' : 'Save this home';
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
    const button = make('button','collection-launch','♡ Your collection'); button.type = 'button';
    button.addEventListener('click',async()=>{
      if (!await requireProfile()) return;
      renderCollection(); if (!dialog.open) dialog.showModal();
    });
    const inspector = document.querySelector('#inspector');
    if (protectedPage && inspector) inspector.append(button);
    else document.querySelector('main').append(button);
    const status = make('span','sr-only'); status.id = 'collection-status'; status.setAttribute('role','status'); document.body.append(status);
    if (page === 'gallery') {
      const params = new URLSearchParams(location.search), floor = Number(params.get('floor'));
      const area = params.get('type') === 'duplex' ? 'East' : params.get('area') || plans[floor]?.[2][0];
      if (plans[floor]?.[2].includes(area)) button.before(createSaveButton(getPlanUnitNumber(floor,area),getPlanUnitLabel(floor,area)));
    }
    if (protectedPage && await requireProfile()) {
      document.documentElement.classList.remove('curation-locked'); recordVisit();
    }
  });
  return { requireProfile, createSaveButton, recordVisit };
})();
