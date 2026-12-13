(() => {
  const $ = (s) => document.querySelector(s);
  const ALBUM_EMOJI = { couple: '💑', family: '👨‍👩‍👧', friends: '🧑‍🤝‍🧑', solo: '🎒' };
  const TOTAL_REGIONS = window.KOREA_REGIONS.features.length;
  // 한 사람이 한 지역에 올릴 수 있는 개수
  const LIMIT = { image: 10, video: 3 };
  const kindOf = (type) => (type?.startsWith('video') ? 'video' : 'image');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const state = {
    albums: [],
    album: null,
    memories: [],
    covers: new Map(), // 지역코드 -> { id, albumId, code, mediaId, own }
    selected: null, // { feature, latlng, fromSea }
    editing: null,
    pendingFiles: [],
    keptMedia: [],
    viewing: null,
  };

  // ---------- 지도 ----------
  const map = L.map('map', {
    zoomControl: false,
    minZoom: 6,
    maxZoom: 18,
    maxBounds: [[31.5, 122.5], [40, 133.5]],
    maxBoundsViscosity: 0.8,
    preferCanvas: true,
    // 처음 화면에서 한국이 화면에 꽉 차도록 확대 단계를 잘게
    zoomSnap: 0.25,
    zoomDelta: 0.5,
  });
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  // 배경 지도(도로·지명)는 쓰지 않는다. 바다는 단색, 주변 나라는 옅은 회색 윤곽만.
  map.attributionControl.setPrefix(false);
  map.attributionControl.addAttribution('경계: 행정안전부/통계청 (vuski/admdongkor) · 섬: &copy; OpenStreetMap · 주변 나라: Natural Earth');
  L.geoJSON(window.KOREA_NEIGHBORS, {
    interactive: false,
    style: { color: '#b4bcc4', weight: 0.8, opacity: 0.9, fill: false },
  }).addTo(map);
  // 처음 화면: 본토와 제주가 화면에 꽉 차게 (울릉도·독도는 옆으로 밀면 보인다)
  map.fitBounds([[33.15, 125.9], [38.6, 129.6]], { paddingTopLeft: [6, 6], paddingBottomRight: [6, 64] });

  const byCode = new Map();
  window.KOREA_REGIONS.features.forEach((f) => byCode.set(f.properties.code, f));
  const polysOf = (f) => (f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]);

  // 바다를 눌렀을 때 가장 가까운 지역을 찾기 위해, 섬(폴리곤 조각)마다 중심점을 미리 구한다.
  const partCenters = [];
  window.KOREA_REGIONS.features.forEach((f) => {
    polysOf(f).forEach((p) => {
      let x = 0, y = 0;
      const ring = p[0];
      ring.forEach((c) => { x += c[0]; y += c[1]; });
      partCenters.push({ code: f.properties.code, lng: x / ring.length, lat: y / ring.length });
    });
  });
  function nearestRegion(latlng) {
    let best = null, bestD = Infinity;
    const k = Math.cos((latlng.lat * Math.PI) / 180);
    for (const c of partCenters) {
      const d = ((c.lng - latlng.lng) * k) ** 2 + (c.lat - latlng.lat) ** 2;
      if (d < bestD) { bestD = d; best = c; }
    }
    return byCode.get(best.code);
  }

  // 지역 대표 위치: 가장 큰 땅(섬) 조각의 면적 중심. 섬 지역도 핀이 바다에 찍히지 않게 한다.
  function regionAnchor(f) {
    let best = null, bestA = -1;
    polysOf(f).forEach((p) => {
      const r = p[0];
      let a = 0;
      for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1];
      if (Math.abs(a) > bestA) { bestA = Math.abs(a); best = r; }
    });
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < best.length - 1; i++) {
      const [x0, y0] = best[i], [x1, y1] = best[i + 1];
      const k = x0 * y1 - x1 * y0;
      a += k; cx += (x0 + x1) * k; cy += (y0 + y1) * k;
    }
    return L.latLng(cy / (3 * a), cx / (3 * a));
  }

  const counts = () => {
    const m = new Map();
    state.memories.forEach((x) => m.set(x.region, (m.get(x.region) || 0) + 1));
    return m;
  };

  // 도마다 파스텔 색 (맞닿은 도끼리 다른 색). 추억이 생긴 지역은 코발트로 물든다
  const PASTEL = { peach: '#ffdccf', butter: '#ffedb8', mint: '#d6f0df', lilac: '#e6dcf6', pink: '#fbd7e6' };
  const SIDO_COLOR = {
    서울특별시: PASTEL.pink, 인천광역시: PASTEL.mint, 경기도: PASTEL.butter, 강원특별자치도: PASTEL.lilac,
    충청북도: PASTEL.peach, 충청남도: PASTEL.mint, 세종특별자치시: PASTEL.pink, 대전광역시: PASTEL.lilac,
    전북특별자치도: PASTEL.butter, 전남광주통합특별시: PASTEL.pink, 경상북도: PASTEL.pink, 대구광역시: PASTEL.butter,
    울산광역시: PASTEL.lilac, 부산광역시: PASTEL.peach, 경상남도: PASTEL.mint, 제주특별자치도: PASTEL.butter,
  };

  function regionStyle(f) {
    const code = f.properties.code;
    const n = state._counts?.get(code) || 0;
    const sel = state.selected?.feature === f;
    const has = n > 0 || state.covers.has(code);
    const fill = !has ? SIDO_COLOR[f.properties.sido] || PASTEL.butter : n < 2 ? '#b9c3ff' : n < 4 ? '#8494ff' : n < 8 ? '#4a63ff' : '#2340ff';
    // 지역 사이는 아래 경계선 레이어의 흰 선으로 나누고, 고른 지역만 코발트 테두리
    return {
      stroke: sel,
      color: '#2340FF',
      weight: 2.6,
      fillColor: fill,
      fillOpacity: 1,
    };
  }

  const layerByCode = new Map();
  const regionLayer = L.geoJSON(window.KOREA_REGIONS, {
    style: regionStyle,
    onEachFeature(f, layer) {
      layerByCode.set(f.properties.code, layer);
      layer.bindTooltip(`${f.properties.sido} ${f.properties.name}`, { sticky: true, className: 'region-tip' });
      layer.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        openRegion(f, e.latlng);
      });
      layer.on('mouseover', () => layer.setStyle({ stroke: true, weight: 2, color: '#2340FF' }));
      layer.on('mouseout', () => regionLayer.resetStyle(layer));
    },
  }).addTo(map);

  // 지역끼리 맞닿은 곳만 선: 시군구는 가는 베이지, 시도는 조금 굵게
  L.geoJSON(window.KOREA_LINES.sgg, { interactive: false, style: { color: '#ead2b4', weight: 1, opacity: 1 } }).addTo(map);
  L.geoJSON(window.KOREA_LINES.sido, { interactive: false, style: { color: '#dcb88f', weight: 1.8, opacity: 1 } }).addTo(map);

  // 이름표: 처음 화면부터 시군구 이름(원주), 10단계부터 읍면동(천북), 11단계부터 섬 이름
  // 이름이 겹치면 큰 지역 이름이 먼저 자리를 잡고 나머지는 숨긴다
  map.createPane('labels').style.zIndex = 450;
  map.getPane('labels').style.pointerEvents = 'none';
  const labelLayer = L.layerGroup().addTo(map);
  const sggAnchors = new Map();
  let placed = [];
  const addLabel = (lat, lng, text, cls) => {
    const pt = map.latLngToContainerPoint([lat, lng]);
    const w = text.length * (cls === 'sido' ? 15 : cls === 'sgg' ? 12 : 11) + 6, h = 16;
    const box = [pt.x - w / 2, pt.y - h / 2, pt.x + w / 2, pt.y + h / 2];
    if (placed.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) return;
    placed.push(box);
    L.marker([lat, lng], {
      pane: 'labels',
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: `map-label ${cls}`, html: `<span>${esc(text)}</span>`, iconSize: null }),
    }).addTo(labelLayer);
  };
  function drawLabels() {
    labelLayer.clearLayers();
    placed = [];
    const z = map.getZoom();
    const view = map.getBounds().pad(0.2);
    for (const f of regionsBySize) {
      const code = f.properties.code;
      if (!sggAnchors.has(code)) sggAnchors.set(code, regionAnchor(f));
      const p = sggAnchors.get(code);
      if (view.contains(p)) addLabel(p.lat, p.lng, shortName(f.properties.name), 'sgg');
    }
    if (z < 10) return;
    for (const [, name, lat, lng] of window.KOREA_PLACES) {
      if (view.contains([lat, lng])) addLabel(lat, lng, name.length > 2 ? name.replace(/[읍면]$/, '') : name, 'dong');
    }
    if (z < 11) return;
    for (const [, name, lat, lng, , , , , big] of window.KOREA_ISLANDS) {
      if ((!big && z < 13) || !view.contains([lat, lng])) continue;
      addLabel(lat, lng, name, 'island');
    }
  }
  // 짧은 이름: 원주시 → 원주, 홍천군 → 홍천, 수원시장안구 → 장안구 (중구·동구처럼 짧은 건 그대로)
  const shortName = (n) => {
    n = n.replace(/^.+시(?=.+구$)/, '');
    return n.length > 2 && /[시군]$/.test(n) ? n.slice(0, -1) : n;
  };
  // 큰 지역 이름이 먼저 자리를 잡도록 면적 순서
  const ringArea = (r) => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(a / 2); };
  const regionsBySize = window.KOREA_REGIONS.features
    .map((f) => [f, polysOf(f).reduce((s, p) => s + ringArea(p[0]), 0)])
    .sort((a, b) => b[1] - a[1])
    .map(([f]) => f);
  map.on('moveend', drawLabels);
  drawLabels();

  // 경계 데이터에 없는 아주 작은 섬이나 바다를 누르면: 가장 가까운 시군구로 연결
  map.on('click', (e) => openRegion(nearestRegion(e.latlng), e.latlng, true));

  const pinLayer = L.layerGroup().addTo(map);

  // ---------- 지도 위 사진 ----------
  // 지역마다 사진 한 장: 대표 사진, 없으면 그 지역 최신 추억의 첫 사진
  let pins = [];
  async function loadPins() {
    const codes = [...new Set([...state._counts.keys(), ...state.covers.keys()])];
    const list = await Promise.all(codes.map(async (code) => {
      const f = byCode.get(code);
      if (!f) return null;
      const cover = state.covers.get(code);
      let url = cover ? await mediaUrl(cover.mediaId) : null;
      if (!url) {
        const latest = state.memories
          .filter((m) => m.region === code)
          .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
        for (const m of latest) if ((url = await thumbUrl(m))) break;
      }
      return { code, f, url, n: state._counts.get(code) || 0, at: regionAnchor(f) };
    }));
    pins = list.filter(Boolean).sort((a, b) => b.n - a.n); // 추억 많은 지역이 더미 맨 위
    layoutPins();
  }
  // 멀리 볼수록 사진을 작게, 그래도 겹치면 사진 더미 하나로 묶는다
  function layoutPins() {
    pinLayer.clearLayers();
    const z = map.getZoom();
    const size = z < 7.5 ? 34 : z < 8.5 ? 42 : 50;
    const groups = [];
    for (const p of pins) {
      const pt = map.latLngToContainerPoint(p.at);
      const g = groups.find((g) => Math.abs(g.pt.x - pt.x) < size * 1.15 && Math.abs(g.pt.y - pt.y) < size * 1.45);
      if (g) g.items.push(p);
      else groups.push({ pt, items: [p] });
    }
    for (const g of groups) {
      const top = g.items[0];
      const n = g.items.reduce((s, p) => s + p.n, 0);
      const more = g.items.length - 1;
      const name = shortName(top.f.properties.name) + (more ? ` 외 ${more}` : '');
      const tilt = ((parseInt(top.code, 10) % 7) - 3) * 1.5; // 사진마다 살짝 다르게 기울이기
      const back = more ? '<s class="pp-back b1"></s>' + (more > 1 ? '<s class="pp-back b2"></s>' : '') : '';
      const icon = L.divIcon({
        className: `photo-pin s${size}`,
        html: `${back}<div class="pp-card" style="--tilt:${tilt}deg">${top.url ? `<img src="${top.url}" alt="">` : '<i>♡</i>'}<span>${esc(name)}</span></div>${n ? `<b>${n}</b>` : ''}`,
        iconSize: [size, Math.round(size * 1.28)],
        iconAnchor: [size / 2, Math.round(size * 0.64)],
      });
      L.marker(top.at, { icon, title: g.items.map((p) => p.f.properties.name).join(', '), riseOnHover: true })
        .on('click', () => {
          if (!more) return openRegion(top.f, top.at);
          // 더미를 누르면 묶인 지역들이 보이게 확대
          map.fitBounds(L.latLngBounds(g.items.map((p) => p.at)).pad(0.4), { maxZoom: Math.max(z + 1.5, 9) });
        })
        .addTo(pinLayer);
    }
  }
  map.on('zoomend', layoutPins);

  function refreshMap() {
    state._counts = counts();
    regionLayer.setStyle(regionStyle);
    loadPins();
    $('#stats').innerHTML = `<b>${state._counts.size}</b> / ${TOTAL_REGIONS} 지역 · 추억 <b>${state.memories.length}</b>개`;
  }

  // ---------- 미디어 URL 캐시 ----------
  const urlCache = new Map();
  async function mediaUrl(id) {
    if (urlCache.has(id)) return urlCache.get(id);
    const rec = await DB.getMedia(id);
    if (!rec) return null;
    const url = URL.createObjectURL(rec.blob);
    urlCache.set(id, url);
    return url;
  }
  async function thumbUrl(m) {
    const img = (m.media || []).find((x) => kindOf(x.type) === 'image');
    return img ? mediaUrl(img.id) : null;
  }

  // ---------- 개수 제한: 한 사람당 한 지역에 사진 10장, 영상 3개 ----------
  function usage(code, author, excludeMemoryId) {
    const u = { image: 0, video: 0 };
    state.memories.forEach((m) => {
      if (m.region !== code || m.id === excludeMemoryId || (m.author || '').trim() !== author) return;
      (m.media || []).forEach((x) => u[kindOf(x.type)]++);
    });
    return u;
  }

  // ---------- 지역 팝업 ----------
  const pop = $('#regionPop');
  const card = $('#rpCard');
  const svg = $('#rpSvg');

  // 지역 경계를 SVG 경로로 바꾼다 (위도에 맞춰 가로를 줄여 실제 모양과 비슷하게)
  function regionShape(f) {
    const polys = polysOf(f);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    polys.forEach((p) => p[0].forEach(([x, y]) => {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }));
    const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
    const w = (x1 - x0) * k, h = y1 - y0;
    const s = 1000 / Math.max(w, h);
    const d = polys
      .map((p) => p.map((ring) => 'M' + ring.map(([x, y]) => `${((x - x0) * k * s).toFixed(1)} ${((y1 - y) * s).toFixed(1)}`).join('L') + 'Z').join(''))
      .join('');
    return { d, W: w * s, H: h * s };
  }

  async function drawShape(f) {
    const { d, W, H } = regionShape(f);
    const pad = Math.max(W, H) * 0.04;
    svg.setAttribute('viewBox', `${-pad} ${-pad} ${W + pad * 2} ${H + pad * 2}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg._shape = { W, H, pad };
    const cover = state.covers.get(f.properties.code);
    const url = cover ? await mediaUrl(cover.mediaId) : null;
    svg.innerHTML = `
      <defs>
        <clipPath id="rpClip"><path d="${d}" fill-rule="evenodd"/></clipPath>
        <linearGradient id="rpGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#F6F1E7"/><stop offset="1" stop-color="#E9E1D2"/>
        </linearGradient>
      </defs>
      <path d="${d}" fill="url(#rpGrad)" fill-rule="evenodd"/>
      ${url ? `<image href="${url}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" clip-path="url(#rpClip)"/>` : ''}
      <path d="${d}" fill="none" fill-rule="evenodd" stroke="#2340FF" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    $('#coverBtn').textContent = url ? '대표 사진 바꾸기' : '＋ 대표 사진 넣기';
    pop.classList.toggle('has-cover', !!url);
  }

  // 지도 위 지역의 화면 위치 → 팝업 속 지역 모양 위치로 옮기는 변환값 (FLIP 애니메이션)
  function flyTransform(f) {
    const layer = layerByCode.get(f.properties.code);
    const b = layer.getBounds();
    const mr = map.getContainer().getBoundingClientRect();
    const p1 = map.latLngToContainerPoint(b.getNorthWest());
    const p2 = map.latLngToContainerPoint(b.getSouthEast());
    const src = { left: mr.left + p1.x, top: mr.top + p1.y, w: p2.x - p1.x };
    const r = svg.getBoundingClientRect();
    const { W, H, pad } = svg._shape;
    const vbW = W + pad * 2, vbH = H + pad * 2;
    const s = Math.min(r.width / vbW, r.height / vbH);
    const offX = (r.width - vbW * s) / 2 + pad * s;
    const offY = (r.height - vbH * s) / 2 + pad * s;
    const k = Math.max(src.w / (W * s), 0.02);
    const tx = src.left - r.left - k * offX;
    const ty = src.top - r.top - k * offY;
    return `translate(${tx}px, ${ty}px) scale(${k})`;
  }

  const EASE = 'cubic-bezier(.2,.85,.25,1)';
  let popOpen = false;

  async function openRegion(feature, latlng, fromSea = false) {
    const prev = state.selected?.feature;
    state.selected = { feature, latlng, fromSea };
    [prev, feature].forEach((f) => f && regionLayer.resetStyle(layerByCode.get(f.properties.code)));
    $('#hint').hidden = true;
    $('#rpSido').textContent = feature.properties.sido;
    $('#rpTitle').innerHTML = esc(feature.properties.name) + (fromSea ? ' <small>인근 섬·바다</small>' : '');
    await drawShape(feature);
    renderRegion();
    const first = !popOpen;
    pop.hidden = false;
    popOpen = true;
    if (!first) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    svg.animate([{ transform: flyTransform(feature) }, { transform: 'none' }], { duration: 620, easing: EASE });
    card.animate([{ backgroundColor: 'rgba(255,253,249,0)', boxShadow: '0 0 0 rgba(0,0,0,0)' }, {}], { duration: 420, easing: 'ease-out' });
    card.querySelectorAll('.rp-body, .rp-close, .rp-cover-btn').forEach((el) =>
      el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 260, easing: 'ease-out', fill: 'backwards' }));
    $('#rpBackdrop').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
  }

  async function closeRegion() {
    if (!popOpen) return;
    popOpen = false;
    const f = state.selected?.feature;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (f && !reduce) {
      card.querySelectorAll('.rp-body, .rp-close, .rp-cover-btn').forEach((el) =>
        el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' }));
      card.animate([{}, { backgroundColor: 'rgba(255,253,249,0)', boxShadow: '0 0 0 rgba(0,0,0,0)' }], { duration: 300, fill: 'forwards' });
      $('#rpBackdrop').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: 'forwards' });
      await svg.animate([{ transform: 'none' }, { transform: flyTransform(f) }], { duration: 460, easing: EASE, fill: 'forwards' }).finished;
    }
    pop.hidden = true;
    pop.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    state.selected = null;
    if (f) regionLayer.resetStyle(layerByCode.get(f.properties.code));
  }
  $('#rpClose').onclick = closeRegion;
  $('#rpBackdrop').onclick = closeRegion;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && popOpen && !document.querySelector('dialog[open]')) closeRegion();
  });

  async function renderRegion() {
    const code = state.selected.feature.properties.code;
    const list = state.memories
      .filter((m) => m.region === code)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    // 사람별 사용량
    const authors = [...new Set(list.map((m) => (m.author || '').trim()).filter(Boolean))];
    $('#rpQuota').innerHTML = authors
      .map((a) => {
        const u = usage(code, a);
        return `<span class="chip"><b>${esc(a)}</b> 사진 ${u.image}/${LIMIT.image} · 영상 ${u.video}/${LIMIT.video}</span>`;
      })
      .join('');

    const box = $('#memoryList');
    if (!list.length) {
      box.innerHTML = `<div class="empty">아직 이곳의 추억이 없어요.<br>한 사람당 사진 ${LIMIT.image}장, 영상 ${LIMIT.video}개까지 남길 수 있어요.</div>`;
      return;
    }
    box.innerHTML = '';
    for (const m of list) {
      const el = document.createElement('button');
      el.className = 'memory-card';
      const thumb = await thumbUrl(m);
      const nPhoto = (m.media || []).filter((x) => kindOf(x.type) === 'image').length;
      const nVideo = (m.media || []).filter((x) => kindOf(x.type) === 'video').length;
      el.innerHTML = `
        <div class="thumb">${thumb ? `<img src="${thumb}" alt="">` : nVideo ? '🎬' : '📝'}</div>
        <div class="info">
          <div class="t">${esc(m.title)}</div>
          <div class="d">${esc(m.date)}${m.author ? ' · ' + esc(m.author) : ''}</div>
          <div class="c">${[nPhoto && `사진 ${nPhoto}`, nVideo && `영상 ${nVideo}`].filter(Boolean).join(' · ')}</div>
        </div>`;
      el.onclick = () => openView(m);
      box.appendChild(el);
    }
  }

  // ---------- 대표 사진 ----------
  const coverDialog = $('#coverDialog');
  const coverKey = (code) => `${state.album.id}:${code}`;

  async function openCover() {
    const f = state.selected.feature;
    const code = f.properties.code;
    $('#coverPlace').textContent = `${f.properties.sido} ${f.properties.name}`;
    const current = state.covers.get(code);
    const grid = $('#coverGrid');
    grid.innerHTML = '';
    const photos = [];
    state.memories
      .filter((m) => m.region === code)
      .forEach((m) => (m.media || []).forEach((x) => kindOf(x.type) === 'image' && photos.push(x.id)));
    if (current?.own) photos.unshift(current.mediaId);
    if (!photos.length) grid.innerHTML = '<div class="empty">아직 이곳에 올린 사진이 없어요. 새 사진을 올려보세요.</div>';
    for (const id of photos) {
      const url = await mediaUrl(id);
      if (!url) continue;
      const b = document.createElement('button');
      b.className = 'cover-item' + (current?.mediaId === id ? ' on' : '');
      b.innerHTML = `<img src="${url}" alt="">`;
      b.onclick = () => setCover(code, id, current?.own && current.mediaId === id);
      grid.appendChild(b);
    }
    $('#coverRemove').hidden = !current;
    coverDialog.showModal();
  }

  async function setCover(code, mediaId, own) {
    const old = state.covers.get(code);
    if (old?.own && old.mediaId !== mediaId) await DB.deleteMedia([old.mediaId]);
    await DB.putCover({ id: coverKey(code), albumId: state.album.id, code, mediaId, own: !!own });
    await loadCovers();
    coverDialog.close();
    await drawShape(state.selected.feature);
    refreshMap();
  }

  $('#coverBtn').onclick = openCover;
  $('#coverClose').onclick = () => coverDialog.close();
  $('#coverFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image')) return;
    const id = DB.uid();
    await DB.putMedia({ id, blob: file, type: file.type });
    await setCover(state.selected.feature.properties.code, id, true);
  });
  $('#coverRemove').onclick = async () => {
    const code = state.selected.feature.properties.code;
    const old = state.covers.get(code);
    if (old?.own) await DB.deleteMedia([old.mediaId]);
    await DB.deleteCover(coverKey(code));
    await loadCovers();
    coverDialog.close();
    await drawShape(state.selected.feature);
    refreshMap();
  };

  async function loadCovers() {
    const list = await DB.listCovers(state.album.id);
    // 추억에서 고른 대표 사진인데 그 추억이 지워졌으면 대표 사진도 정리
    const alive = new Set(state.memories.flatMap((m) => (m.media || []).map((x) => x.id)));
    state.covers = new Map();
    for (const c of list) {
      if (!c.own && !alive.has(c.mediaId)) { await DB.deleteCover(c.id); continue; }
      state.covers.set(c.code, c);
    }
  }

  // ---------- 추억 작성/수정 ----------
  const memoryDialog = $('#memoryDialog');
  const form = $('#memoryForm');
  const formCode = () => (state.editing ? state.editing.region : state.selected.feature.properties.code);

  // 지금 폼 기준 이 사람의 사용량 (저장된 다른 추억 + 남겨둔 기존 파일 + 새로 고른 파일)
  function formUsage() {
    const author = form.author.value.trim();
    const u = usage(formCode(), author, state.editing?.id);
    [...state.keptMedia, ...state.pendingFiles].forEach((x) => u[kindOf(x.type)]++);
    return { author, u };
  }
  function renderFormQuota() {
    const { author, u } = formUsage();
    $('#formQuota').textContent = author
      ? `${author}님 · 이곳에 사진 ${u.image}/${LIMIT.image}장 · 영상 ${u.video}/${LIMIT.video}개`
      : `한 사람당 사진 ${LIMIT.image}장 · 영상 ${LIMIT.video}개까지`;
    $('#formQuota').classList.toggle('over', u.image > LIMIT.image || u.video > LIMIT.video);
  }

  function openForm(memory = null) {
    state.editing = memory;
    state.pendingFiles = [];
    state.keptMedia = memory ? [...(memory.media || [])] : [];
    form.reset();
    const f = byCode.get(formCode());
    $('#formTitle').textContent = memory ? '추억 수정하기' : '추억 남기기';
    $('#formPlace').textContent = `📍 ${f.properties.sido} ${f.properties.name}`;
    form.title.value = memory?.title || '';
    form.date.value = memory?.date || new Date().toISOString().slice(0, 10);
    form.author.value = memory?.author || localStorage.getItem('lastAuthor') || '';
    form.note.value = memory?.note || '';
    $('#authorList').innerHTML = [...new Set(state.memories.map((m) => m.author).filter(Boolean))]
      .map((a) => `<option value="${esc(a)}">`).join('');
    renderPreview();
    renderFormQuota();
    memoryDialog.showModal();
  }

  $('#addMemoryBtn').onclick = () => openForm();
  $('#formCancel').onclick = () => memoryDialog.close();
  form.author.addEventListener('input', renderFormQuota);

  form.files.addEventListener('change', () => {
    const picked = [...form.files.files];
    form.files.value = '';
    const { author, u } = formUsage();
    if (!author) {
      alert('누가 올리는지 먼저 적어주세요. 한 사람당 사진 10장, 영상 3개까지 올릴 수 있어요.');
      form.author.focus();
      return;
    }
    const skipped = { image: 0, video: 0 };
    for (const file of picked) {
      if (!/^(image|video)\//.test(file.type)) continue;
      const k = kindOf(file.type);
      if (u[k] >= LIMIT[k]) { skipped[k]++; continue; }
      u[k]++;
      state.pendingFiles.push(file);
    }
    if (skipped.image || skipped.video) {
      const parts = [];
      if (skipped.image) parts.push(`사진 ${skipped.image}장`);
      if (skipped.video) parts.push(`영상 ${skipped.video}개`);
      alert(`${author}님은 이 지역에 사진 ${LIMIT.image}장, 영상 ${LIMIT.video}개까지 올릴 수 있어요.\n넘친 것(${parts.join(', ')})은 빼고 담았어요.`);
    }
    renderPreview();
    renderFormQuota();
  });

  async function renderPreview() {
    const box = $('#formPreview');
    box.innerHTML = '';
    const add = (src, isVideo, onRemove) => {
      const d = document.createElement('div');
      d.className = 'pv';
      d.innerHTML = isVideo ? `<video src="${src}" muted></video><i>🎬</i>` : `<img src="${src}" alt="">`;
      const x = document.createElement('button');
      x.type = 'button';
      x.textContent = '✕';
      x.onclick = onRemove;
      d.appendChild(x);
      box.appendChild(d);
    };
    for (const m of state.keptMedia) {
      add(await mediaUrl(m.id), kindOf(m.type) === 'video', () => {
        state.keptMedia = state.keptMedia.filter((k) => k !== m);
        renderPreview();
        renderFormQuota();
      });
    }
    state.pendingFiles.forEach((file) => {
      if (!file._url) file._url = URL.createObjectURL(file);
      add(file._url, kindOf(file.type) === 'video', () => {
        state.pendingFiles = state.pendingFiles.filter((p) => p !== file);
        renderPreview();
        renderFormQuota();
      });
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { author, u } = formUsage();
    if (u.image > LIMIT.image || u.video > LIMIT.video) {
      alert(`${author}님은 이 지역에 사진 ${LIMIT.image}장, 영상 ${LIMIT.video}개까지 올릴 수 있어요. 지금 사진 ${u.image}장, 영상 ${u.video}개예요.`);
      return;
    }
    const saveBtn = form.querySelector('[type=submit]');
    saveBtn.disabled = true;
    saveBtn.textContent = '저장 중…';
    try {
      const old = state.editing;
      const newMedia = [];
      for (const file of state.pendingFiles) {
        const id = DB.uid();
        await DB.putMedia({ id, blob: file, type: file.type });
        newMedia.push({ id, type: file.type, name: file.name });
      }
      if (old) {
        const removed = (old.media || []).filter((m) => !state.keptMedia.includes(m));
        if (removed.length) await DB.deleteMedia(removed.map((m) => m.id));
      }
      const sel = state.selected;
      const memory = {
        id: old?.id || DB.uid(),
        albumId: state.album.id,
        region: old?.region || sel.feature.properties.code,
        lat: old?.lat ?? sel.latlng.lat,
        lng: old?.lng ?? sel.latlng.lng,
        title: form.title.value.trim(),
        date: form.date.value,
        author,
        note: form.note.value.trim(),
        media: [...state.keptMedia, ...newMedia],
        createdAt: old?.createdAt || Date.now(),
        updatedAt: Date.now(),
      };
      localStorage.setItem('lastAuthor', author);
      await DB.putMemory(memory);
      await loadMemories();
      memoryDialog.close();
      if (popOpen && state.selected?.feature.properties.code === memory.region) {
        await drawShape(state.selected.feature);
        renderRegion();
      }
    } catch (err) {
      alert('저장하지 못했어요: ' + err.message);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = '저장';
    }
  });

  // ---------- 추억 보기 ----------
  const viewDialog = $('#viewDialog');
  async function openView(m) {
    state.viewing = m;
    const f = byCode.get(m.region);
    $('#viewPlace').textContent = `${f.properties.sido} ${f.properties.name}`;
    $('#viewTitle').textContent = m.title;
    $('#viewMeta').textContent = [m.date, m.author].filter(Boolean).join(' · ');
    $('#viewNote').textContent = m.note || '';
    const g = $('#viewGallery');
    g.innerHTML = '';
    for (const x of m.media || []) {
      const url = await mediaUrl(x.id);
      if (!url) continue;
      const el = document.createElement(kindOf(x.type) === 'video' ? 'video' : 'img');
      el.src = url;
      if (el.tagName === 'VIDEO') { el.controls = true; el.playsInline = true; }
      else el.onclick = () => window.open(url, '_blank');
      g.appendChild(el);
    }
    g.hidden = !g.children.length;
    viewDialog.showModal();
  }
  $('#viewClose').onclick = () => viewDialog.close();
  viewDialog.addEventListener('close', () => viewDialog.querySelectorAll('video').forEach((v) => v.pause()));
  $('#viewEdit').onclick = () => {
    viewDialog.close();
    openForm(state.viewing);
  };
  $('#viewDelete').onclick = async () => {
    if (!confirm(`'${state.viewing.title}' 추억을 삭제할까요? 사진과 영상도 함께 지워져요.`)) return;
    await DB.deleteMemory(state.viewing);
    viewDialog.close();
    await loadMemories();
    if (popOpen) {
      await drawShape(state.selected.feature);
      renderRegion();
    }
  };

  // ---------- 앨범 ----------
  async function loadAlbums(selectId) {
    state.albums = (await DB.listAlbums()).sort((a, b) => a.createdAt - b.createdAt);
    if (!state.albums.length) {
      const a = { id: DB.uid(), name: '우리의 추억', type: 'couple', createdAt: Date.now() };
      await DB.putAlbum(a);
      state.albums = [a];
    }
    const id = selectId || localStorage.getItem('albumId');
    state.album = state.albums.find((a) => a.id === id) || state.albums[0];
    localStorage.setItem('albumId', state.album.id);
    const sel = $('#albumSelect');
    sel.innerHTML = '';
    state.albums.forEach((a) => {
      const o = document.createElement('option');
      o.value = a.id;
      o.textContent = `${ALBUM_EMOJI[a.type] || '📒'} ${a.name}`;
      sel.appendChild(o);
    });
    sel.value = state.album.id;
    document.body.dataset.theme = state.album.type;
    await loadMemories();
  }

  async function loadMemories() {
    state.memories = await DB.listMemories(state.album.id);
    await loadCovers();
    refreshMap();
  }

  $('#albumSelect').onchange = async (e) => {
    await closeRegion();
    await loadAlbums(e.target.value);
  };

  const albumDialog = $('#albumDialog');
  $('#newAlbumBtn').onclick = () => { $('#albumForm').reset(); albumDialog.showModal(); };
  $('#albumCancel').onclick = () => albumDialog.close();
  $('#albumForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const a = { id: DB.uid(), name: fd.get('name').trim(), type: fd.get('type'), createdAt: Date.now() };
    await DB.putAlbum(a);
    albumDialog.close();
    await closeRegion();
    await loadAlbums(a.id);
  });

  // ---------- 메뉴: 내보내기 / 가져오기 ----------
  const menu = $('#menu');
  $('#menuBtn').onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; };
  document.addEventListener('click', () => (menu.hidden = true));

  const blobToDataUrl = (blob) =>
    new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.readAsDataURL(blob);
    });

  menu.addEventListener('click', async (e) => {
    const act = e.target.dataset.act;
    if (!act) return;
    menu.hidden = true;
    if (act === 'export') {
      const ids = new Set();
      state.memories.forEach((m) => (m.media || []).forEach((x) => ids.add(x.id)));
      state.covers.forEach((c) => ids.add(c.mediaId));
      const media = [];
      for (const id of ids) {
        const rec = await DB.getMedia(id);
        if (rec) media.push({ id, type: rec.type, data: await blobToDataUrl(rec.blob) });
      }
      const out = {
        app: 'korea-memory-map', version: 2,
        album: state.album, memories: state.memories, covers: [...state.covers.values()], media,
      };
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' }));
      a.download = `OOM_${state.album.name}_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
    } else if (act === 'import') {
      $('#importFile').click();
    } else if (act === 'rename') {
      const name = prompt('새 앨범 이름', state.album.name);
      if (name?.trim()) {
        await DB.putAlbum({ ...state.album, name: name.trim() });
        await loadAlbums(state.album.id);
      }
    } else if (act === 'delete') {
      if (!confirm(`'${state.album.name}' 앨범과 안의 추억 ${state.memories.length}개를 모두 삭제할까요?`)) return;
      await closeRegion();
      await DB.deleteAlbum(state.album.id);
      localStorage.removeItem('albumId');
      await loadAlbums();
    }
  });

  // 같은 앨범 파일을 가져오면 추억이 합쳐진다 (상대방이 보낸 파일로 서로의 추억을 모으기)
  $('#importFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.app !== 'korea-memory-map') throw new Error('OOM에서 내보낸 파일이 아니에요');
      const existing = state.albums.find((a) => a.id === data.album.id);
      if (!existing) await DB.putAlbum(data.album);
      for (const m of data.media) {
        const blob = await (await fetch(m.data)).blob();
        await DB.putMedia({ id: m.id, blob, type: m.type });
      }
      for (const m of data.memories) await DB.putMemory({ ...m, albumId: data.album.id });
      for (const c of data.covers || []) await DB.putCover({ ...c, albumId: data.album.id, id: `${data.album.id}:${c.code}` });
      await closeRegion();
      await loadAlbums(data.album.id);
      alert(`${existing ? '기존 앨범에 합쳤어요' : '새 앨범을 가져왔어요'}: 추억 ${data.memories.length}개`);
    } catch (err) {
      alert('가져오지 못했어요: ' + err.message);
    }
  });

  // ---------- 검색 ----------
  // 시군구 256곳 + 섬 1,431곳(예: 안도) + 읍면동 3,559곳(예: 천북면) + 우리 추억. 그래도 없으면 OpenStreetMap에서 장소를 찾는다.
  const search = $('#search');
  const results = $('#searchResults');
  const norm = (s) => s.replace(/\s/g, '');
  const placeLabel = (code, name) => {
    const f = byCode.get(code);
    return { sub: `${f.properties.sido} ${f.properties.name}`, name };
  };

  // 점이 어느 시군구 안에 있는지 (섬 포함). 경계 밖(바다, 아주 작은 섬)이면 가장 가까운 시군구
  function regionAt(latlng) {
    const x = latlng.lng, y = latlng.lat;
    const inRing = (ring) => {
      let inside = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i], [xj, yj] = ring[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    };
    for (const [code, layer] of layerByCode) {
      if (!layer.getBounds().contains(latlng)) continue;
      const f = byCode.get(code);
      if (polysOf(f).some((p) => inRing(p[0]) && !p.slice(1).some(inRing))) return f;
    }
    return nearestRegion(latlng);
  }

  // 고른 장소로 지도를 옮기고 표시한 뒤, "여기에 추억 남기기"를 띄운다
  let placeMarker = null;
  function showPlace({ lat, lng, bounds, title, sub, region }) {
    results.hidden = true;
    search.value = '';
    search.blur();
    if (bounds) map.fitBounds(bounds, { padding: [60, 60], maxZoom: 13 });
    else map.setView([lat, lng], 13);
    placeMarker?.remove();
    const box = document.createElement('div');
    box.className = 'place-pop';
    box.innerHTML = `<small>${esc(sub)}</small><b>${esc(title)}</b>`;
    const btn = document.createElement('button');
    btn.className = 'primary';
    btn.textContent = '＋ 여기에 추억 남기기';
    btn.onclick = () => {
      placeMarker?.remove();
      openRegion(region, L.latLng(lat, lng));
    };
    box.appendChild(btn);
    placeMarker = L.marker([lat, lng], {
      icon: L.divIcon({ className: 'place-pin', html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] }),
    })
      .addTo(map)
      .bindPopup(box, { closeButton: true, offset: [0, -6] })
      .openPopup();
  }

  function addResult(sub, name, onClick) {
    const b = document.createElement('button');
    b.innerHTML = `<small>${esc(sub)}</small> <span>${esc(name)}</span>`;
    b.onclick = onClick;
    results.appendChild(b);
  }

  search.addEventListener('input', () => {
    const raw = search.value.trim();
    const q = norm(raw);
    if (!q) { results.hidden = true; return; }
    results.innerHTML = '';

    const regionHits = window.KOREA_REGIONS.features
      .filter((f) => norm(f.properties.sido + f.properties.name).includes(q))
      .slice(0, 8);
    regionHits.forEach((f) =>
      addResult(f.properties.sido, f.properties.name, () => {
        results.hidden = true;
        search.value = '';
        map.fitBounds(layerByCode.get(f.properties.code).getBounds(), { padding: [60, 60], animate: false });
        openRegion(f, regionAnchor(f));
      }));

    // 섬: 이름이 검색어로 시작하는 곳, 그중 큰 섬을 먼저
    const islandHits = window.KOREA_ISLANDS
      .filter((p) => p[1].includes(q))
      .sort((a, b) => ((b[1] === q) - (a[1] === q)) || (b[1].startsWith(q) - a[1].startsWith(q)) || ((b[6] - b[4]) * (b[7] - b[5]) - (a[6] - a[4]) * (a[7] - a[5])))
      .slice(0, 8);
    islandHits.forEach(([code, name, lat, lng, s, w, n, e]) => {
      const { sub } = placeLabel(code, name);
      addResult(`${sub} · 섬`, name, () =>
        showPlace({ lat, lng, bounds: [[s, w], [n, e]], title: name, sub, region: byCode.get(code) }));
    });

    // 읍면동: 이름이 검색어로 시작하는 곳을 먼저
    const placeHits = window.KOREA_PLACES
      .filter((p) => p[1].includes(q))
      .sort((a, b) => (b[1].startsWith(q) ? 1 : 0) - (a[1].startsWith(q) ? 1 : 0))
      .slice(0, Math.max(4, 14 - regionHits.length - islandHits.length));
    placeHits.forEach(([code, name, lat, lng, s, w, n, e]) => {
      const { sub } = placeLabel(code, name);
      addResult(sub, name, () =>
        showPlace({ lat, lng, bounds: [[s, w], [n, e]], title: name, sub, region: byCode.get(code) }));
    });

    state.memories
      .filter((m) => (m.title + (m.note || '')).includes(raw))
      .slice(0, 6)
      .forEach((m) =>
        addResult('추억', m.title, () => {
          results.hidden = true;
          search.value = '';
          map.setView([m.lat, m.lng], Math.max(map.getZoom(), 11), { animate: false });
          openView(m);
        }));

    if (!results.children.length) results.insertAdjacentHTML('beforeend', '<div class="none">행정구역 이름 중에는 없어요</div>');

    // 섬, 해수욕장, 마을처럼 행정구역이 아닌 이름은 OpenStreetMap에서 찾는다 (누를 때만 요청)
    const more = document.createElement('button');
    more.className = 'more';
    more.textContent = `'${raw}' 장소 더 찾기 (섬·해변·마을)`;
    more.onclick = (ev) => { ev.stopPropagation(); findOnline(raw, more); };
    results.appendChild(more);
    results.hidden = false;
  });

  async function findOnline(q, btn) {
    btn.disabled = true;
    btn.textContent = '찾는 중…';
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=kr&limit=8&accept-language=ko&q=${encodeURIComponent(q)}`;
      const list = await (await fetch(url)).json();
      btn.remove();
      results.querySelector('.none')?.remove();
      if (!list.length) {
        results.insertAdjacentHTML('beforeend', '<div class="none">장소를 찾지 못했어요</div>');
        return;
      }
      list.forEach((p) => {
        const lat = +p.lat, lng = +p.lon;
        const region = regionAt(L.latLng(lat, lng));
        const sub = `${region.properties.sido} ${region.properties.name}`;
        const title = p.name || p.display_name.split(',')[0];
        const bb = p.boundingbox?.map(Number);
        addResult(sub, title, () =>
          showPlace({ lat, lng, bounds: bb && [[bb[0], bb[2]], [bb[1], bb[3]]], title, sub, region }));
      });
    } catch (err) {
      btn.disabled = false;
      btn.textContent = '찾지 못했어요. 다시 시도';
    }
  }

  search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') results.querySelector('button')?.click();
    if (e.key === 'Escape') { results.hidden = true; search.blur(); }
  });
  results.addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', (e) => { if (e.target !== search) results.hidden = true; });

  // 브라우저가 저장 공간을 임의로 비우지 않도록 요청
  navigator.storage?.persist?.();

  loadAlbums();
})();
