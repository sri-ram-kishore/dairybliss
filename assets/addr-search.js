// ============================================================
//  Dairy Bliss — address search (replaces Google Places)
//  Uses Photon (photon.komoot.io): free, keyless, OpenStreetMap
//  data, built for search-as-you-type. Results are biased to our
//  North Bangalore delivery centre and boxed to Bangalore.
//
//  AddrSearch.attach(input, { onPick(place) })
//    place = { name, label, lat, lng, postcode }
// ============================================================
(function () {
  const ENDPOINT = 'https://photon.komoot.io/api/';
  const BIAS     = { lat: 13.1034, lon: 77.6073 };   // delivery centre
  const BBOX     = '77.30,12.75,77.95,13.35';        // greater Bangalore
  const MIN_CHARS = 3, DEBOUNCE_MS = 300, LIMIT = 5;

  const css = `
    .as-list { position: absolute; z-index: 10001; background: #fff;
      border: 1px solid #dfe3ea; border-radius: 10px; overflow: hidden;
      box-shadow: 0 8px 32px rgba(10,18,40,0.12); font: inherit; font-size: 14px; }
    .as-item { padding: 9px 14px; cursor: pointer; line-height: 1.35; }
    .as-item + .as-item { border-top: 1px solid #f0f2f6; }
    .as-item.is-active, .as-item:hover { background: #f6f4ef; }
    .as-name { font-weight: 600; color: #1c2f5c; }
    .as-sub  { color: #6b7a90; font-size: 12.5px; }
    .as-credit { padding: 4px 14px; font-size: 10.5px; color: #9aa5b5; text-align: right; }`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  function toPlace(f) {
    const p = f.properties || {};
    const [lng, lat] = f.geometry.coordinates;
    const name = p.name || [p.housenumber, p.street].filter(Boolean).join(' ');
    const parts = [p.street, p.district || p.locality, p.city, p.postcode]
      .filter((v, i, a) => v && v !== name && a.indexOf(v) === i);
    return { name, sub: parts.join(', '),
             label: [name].concat(parts).filter(Boolean).join(', '),
             lat, lng, postcode: p.postcode || null };
  }

  function attach(input, opts) {
    const list = document.createElement('div');
    list.className = 'as-list';
    list.style.display = 'none';
    document.body.appendChild(list);

    let results = [], active = -1, timer = null, ctrl = null;

    function position() {
      const r = input.getBoundingClientRect();
      list.style.left  = (r.left + window.scrollX) + 'px';
      list.style.top   = (r.bottom + window.scrollY + 4) + 'px';
      list.style.width = r.width + 'px';
    }
    function hide() { list.style.display = 'none'; active = -1; }
    function render() {
      if (!results.length) return hide();
      list.innerHTML = '';
      results.forEach((pl, i) => {
        const el = document.createElement('div');
        el.className = 'as-item' + (i === active ? ' is-active' : '');
        const n = document.createElement('div'); n.className = 'as-name'; n.textContent = pl.name;
        const s = document.createElement('div'); s.className = 'as-sub';  s.textContent = pl.sub;
        el.append(n, s);
        // mousedown, not click, so it lands before the input's blur
        el.addEventListener('mousedown', e => { e.preventDefault(); pick(i); });
        list.appendChild(el);
      });
      const credit = document.createElement('div');
      credit.className = 'as-credit';
      credit.textContent = '© OpenStreetMap contributors';
      list.appendChild(credit);
      position();
      list.style.display = 'block';
    }
    function pick(i) {
      const pl = results[i];
      if (!pl) return;
      input.value = pl.label;
      hide();
      opts.onPick && opts.onPick(pl);
    }
    async function search(q) {
      if (ctrl) ctrl.abort();
      ctrl = new AbortController();
      const url = ENDPOINT + '?q=' + encodeURIComponent(q) + '&limit=' + LIMIT +
                  '&lang=en&lat=' + BIAS.lat + '&lon=' + BIAS.lon + '&bbox=' + BBOX;
      try {
        const res  = await fetch(url, { signal: ctrl.signal });
        const data = await res.json();
        results = (data.features || []).filter(f => f.geometry).map(toPlace).filter(p => p.name);
      } catch (e) {
        if (e.name === 'AbortError') return;
        results = [];   // offline or service down: the field still takes free text
      }
      active = -1;
      if (document.activeElement === input) render();
    }

    input.addEventListener('input', () => {
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length < MIN_CHARS) { results = []; return hide(); }
      timer = setTimeout(() => search(q), DEBOUNCE_MS);
    });
    input.addEventListener('keydown', e => {
      if (list.style.display === 'none') return;
      if (e.key === 'ArrowDown') { active = Math.min(active + 1, results.length - 1); render(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { active = Math.max(active - 1, 0); render(); e.preventDefault(); }
      else if (e.key === 'Enter' && active >= 0) { pick(active); e.preventDefault(); }
      else if (e.key === 'Escape') { hide(); }
    });
    input.addEventListener('blur', () => setTimeout(hide, 150));
    window.addEventListener('resize', () => { if (list.style.display !== 'none') position(); });
    window.addEventListener('scroll', () => { if (list.style.display !== 'none') position(); }, true);
  }

  window.AddrSearch = { attach };
})();
