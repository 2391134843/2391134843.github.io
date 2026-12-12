// Optional, consent-based content statistics. Only a fixed vocabulary of
// daily counts is accepted. No URL, visitor/session key, or event timestamps.
(() => {
  'use strict';
  if (location.origin !== 'https://2391134843.github.io' || window !== top) return;
  const status = document.getElementById('reading-status');
  function permitted() {
    try {
      return !navigator.globalPrivacyControl && !['1','yes'].includes(navigator.doNotTrack) &&
        window.doNotTrack !== '1' && navigator.msDoNotTrack !== '1' &&
        sessionStorage.getItem('blog:skip') !== '1' && sessionStorage.getItem('blog:reading') === 'opt-in-v1';
    } catch { return false; }
  }

  const areas = ['research','news','publications','service','awards','internships','talks'];
  const items = new Map();
  let timer, headings, papers, previous = 0, started = 0;
  const visible = () => document.visibilityState === 'visible';
  function entry(id) {
    if (!items.has(id)) items.set(id,{run:0,total:0,sent:0,last:0,seen:false,again:false,pendingAgain:false,clicked:false});
    return items.get(id);
  }
  function measure(id, now, delta) {
    const s = entry(id);
    if (s.last && now - s.last > 1600) {
      s.returning = s.total > 0 && now - s.last >= 4000;
      s.run = 0;
    }
    s.last = now;
    const before = s.run;
    s.run += delta;
    if (s.run < 3000) return;
    s.total += before < 3000 ? s.run : delta;
    if (s.returning && !s.again) {
      s.again = true;
      s.pendingAgain = true;
    }
  }
  function flush() {
    if (!permitted()) return;
    const totals = [];
    for (const [key,s] of items) {
      if (s.clicked && !s.seen) {
        totals.push([key,1,0,0]);
        s.seen = true;
        continue;
      }
      const delta = Math.min(120,Math.floor(s.total/1000)-s.sent);
      if (delta < 1 && !s.pendingAgain) continue;
      totals.push([key, s.seen ? 0 : 1, delta, s.pendingAgain ? 1 : 0]);
      s.sent += delta;
      s.seen = true;
      s.pendingAgain = false;
    }
    if (!totals.length) return;
    fetch('https://111.228.28.218/api/reading-summary',{
      method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,
      body:JSON.stringify({consent:'opt-in-v1',totals}),
    }).catch(()=>{});
  }
  function sample() {
    if (!permitted() || !visible()) return sync();
    const now = performance.now();
    const delta = now - previous;
    previous = now;
    if (delta > 0 && delta <= 1600) {
      // Attribute a single section at the middle of the viewport. Several
      // publication entries can be visible together and are counted separately.
      const line = Math.min(innerHeight * .5, document.documentElement.scrollHeight - scrollY);
      let section = 'profile';
      for (const el of headings) if (el.getBoundingClientRect().top <= line) section=el.id;
      measure(section, now, delta);
      for (const el of papers) {
        const {top,bottom,height} = el.getBoundingClientRect();
        if (height > 0 && Math.min(innerHeight,bottom)-Math.max(0,top) >= height/2) {
          measure(el.id.slice(6), now, delta);
        }
      }
    }
    if (now - started >= 30000) { flush(); started=now; }
  }
  function click(event) {
    if (!event.isTrusted || !permitted() || !visible()) return;
    let kind;
    const toggle=event.target.closest?.('#news-toggle');
    if (toggle?.getAttribute('aria-expanded')==='true') kind='more';
    const link=event.target.closest?.('a[href]');
    if (link && ['https:','http:'].includes(link.protocol)) {
      const host=link.hostname.replace(/^www\./,'');
      if (host==='scholar.google.com' && link.searchParams.get('user')==='i8vyw3QAAAAJ') {
        kind=link.closest('#publications') ? 'full' : 'scholar';
      } else if (host==='orcid.org') kind='orcid';
      else if (host==='researchgate.net') kind='researchgate';
      else if (host==='arxiv.org') kind='arxiv';
      else if (host==='github.com') kind='code';
      else if (/\.pdf$/i.test(link.pathname)) kind='pdf';
    }
    if (kind) entry(kind).clicked=true;
  }
  function pause() {
    clearInterval(timer);
    timer=null;
    document.removeEventListener('click', click);
    if (permitted()) flush();
    else { items.clear(); status.hidden=true; }
    for (const s of items.values()) { s.run=0; s.last=0; s.returning=false; }
  }
  function sync() {
    const enabled=permitted();
    status.hidden=!enabled;
    if (!enabled || !visible()) return pause();
    if (timer) return;
    headings=areas.map(id=>document.getElementById(id)).filter(Boolean);
    papers=document.querySelectorAll('li[id^="paper-"]');
    previous=started=performance.now();
    timer=setInterval(sample,1000);
    document.addEventListener('click', click);
  }
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pageshow',sync);
  window.addEventListener('pagehide',pause);
  sync();
})();
