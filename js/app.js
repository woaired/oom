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
  // 배경 지도(도로·지명)는 쓰지 않는다. 바다는 실제 수심으로 칠한 그림(sea.js), 주변 나라는 옅은 회색 윤곽만.
  map.attributionControl.setPrefix(false);
  map.attributionControl.addAttribution('경계: 행정안전부/통계청 (vuski/admdongkor) · 섬: &copy; OpenStreetMap · 주변 나라: Natural Earth · 바다 깊이: NOAA ETOPO1');
  L.geoJSON(window.KOREA_NEIGHBORS, {
    interactive: false,
    style: { color: '#b4bcc4', weight: 0.8, opacity: 0.9, fill: false },
  }).addTo(map);
  // 처음 화면: 본토와 제주가 화면에 꽉 차게 (울릉도·독도는 옆으로 밀면 보인다)
  map.fitBounds([[33.15, 125.9], [38.6, 129.6]], { paddingTopLeft: [6, innerWidth <= 720 ? 46 : 6], paddingBottomRight: [6, 64] });
  if (window.initSea) window.initSea(map);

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
  // 겹쳐보기: 지역마다 추억이 가장 많은 앨범
  function dominantAlbums() {
    const per = new Map();
    state.memories.forEach((x) => {
      const o = per.get(x.region) || {};
      o[x.albumId] = (o[x.albumId] || 0) + 1;
      per.set(x.region, o);
    });
    const dom = new Map();
    per.forEach((o, code) => dom.set(code, Object.entries(o).sort((a, b) => b[1] - a[1])[0][0]));
    return dom;
  }

  // 도마다 파스텔 색 (맞닿은 도끼리 다른 색). 추억이 생긴 지역은 코발트로 물든다
  const PASTEL = { peach: '#ffdccf', butter: '#ffedb8', mint: '#d6f0df', lilac: '#e6dcf6', pink: '#fbd7e6' };
  const SIDO_COLOR = {
    서울특별시: PASTEL.pink, 인천광역시: PASTEL.mint, 경기도: PASTEL.butter, 강원특별자치도: PASTEL.lilac,
    충청북도: PASTEL.peach, 충청남도: PASTEL.mint, 세종특별자치시: PASTEL.pink, 대전광역시: PASTEL.lilac,
    전북특별자치도: PASTEL.butter, 전남광주통합특별시: PASTEL.pink, 경상북도: PASTEL.pink, 대구광역시: PASTEL.butter,
    울산광역시: PASTEL.lilac, 부산광역시: PASTEL.peach, 경상남도: PASTEL.mint, 제주특별자치도: PASTEL.butter,
  };

  // 짧은 도 이름 (도장, 카드에 쓰는 이름)
  const SIDO_SHORT = {
    서울특별시: '서울', 부산광역시: '부산', 대구광역시: '대구', 인천광역시: '인천', 대전광역시: '대전', 울산광역시: '울산',
    세종특별자치시: '세종', 경기도: '경기', 강원특별자치도: '강원', 충청북도: '충북', 충청남도: '충남', 전북특별자치도: '전북',
    전남광주통합특별시: '전남광주', 경상북도: '경북', 경상남도: '경남', 제주특별자치도: '제주',
  };
  const sidoShort = (s) => SIDO_SHORT[s] || s.replace(/(특별자치도|특별자치시|특별시|광역시|도)$/, '');
  const SIDO_TOTAL = {};
  window.KOREA_REGIONS.features.forEach((f) => (SIDO_TOTAL[f.properties.sido] = (SIDO_TOTAL[f.properties.sido] || 0) + 1));
  const SIDO_ORDER = Object.keys(SIDO_SHORT).filter((s) => SIDO_TOTAL[s]).concat(Object.keys(SIDO_TOTAL).filter((s) => !SIDO_SHORT[s]));
  // 도별로 채운 지역 수
  function sidoProgress(visited = state._counts) {
    const per = {};
    SIDO_ORDER.forEach((s) => (per[s] = { t: SIDO_TOTAL[s], v: 0 }));
    visited.forEach((_, code) => { const f = byCode.get(code); if (f) per[f.properties.sido].v++; });
    return per;
  }
  const doneSidos = () => new Set(Object.entries(sidoProgress()).filter(([, p]) => p.v === p.t).map(([s]) => s));

  // 모든 앨범 겹쳐보기: 앨범마다 색 하나
  const ALL = '__all__';
  const ALBUM_COLORS = ['#2340ff', '#ff5a3c', '#12a072', '#e39a00', '#9b4dff', '#ff4f9a'];
  const albumColor = (id) => ALBUM_COLORS[Math.max(0, state.albums.findIndex((a) => a.id === id)) % ALBUM_COLORS.length];
  const tint = (hex, t) => {
    const n = parseInt(hex.slice(1), 16);
    const m = (c) => Math.round(255 + (c - 255) * t);
    return `rgb(${m(n >> 16)},${m((n >> 8) & 255)},${m(n & 255)})`;
  };
  // 지역 색: 추억 없으면 도별 파스텔, 있으면 코발트(겹쳐보기에서는 앨범 색)로 진해진다
  function fillOf(f, n, has) {
    const code = f.properties.code;
    if (!has) return SIDO_COLOR[f.properties.sido] || PASTEL.butter;
    if (state.overlay) {
      const c = albumColor(state._dom?.get(code) || state.covers.get(code)?.albumId);
      return tint(c, n < 2 ? 0.38 : n < 4 ? 0.62 : 1);
    }
    return n < 2 ? '#93a1ff' : n < 4 ? '#6b7fff' : n < 8 ? '#4a63ff' : '#2340ff';
  }

  function regionStyle(f) {
    const code = f.properties.code;
    const n = state._counts?.get(code) || 0;
    const sel = state.selected?.feature === f;
    const has = n > 0 || state.covers.has(code);
    const fill = fillOf(f, n, has);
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
  // 이름표는 한 번 만든 것을 다시 쓰고, 화면에서 빠진 것만 뗀다 (움직일 때마다 새로 만들면 휴대폰이 버벅인다)
  const labelCache = new Map();
  const DOKDO = [37.2417, 131.8669];
  let shown = new Set();
  const addLabel = (lat, lng, text, cls) => {
    const pt = map.latLngToContainerPoint([lat, lng]);
    const w = text.length * (cls === 'sido' ? 15 : cls === 'sgg' ? 12 : 11) + 6, h = 16;
    const box = [pt.x - w / 2, pt.y - h / 2, pt.x + w / 2, pt.y + h / 2];
    if (placed.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) return;
    placed.push(box);
    const key = `${cls}|${lat}|${lng}|${text}`;
    let mk = labelCache.get(key);
    if (!mk) {
      mk = L.marker([lat, lng], {
        pane: 'labels',
        interactive: false,
        keyboard: false,
        icon: L.divIcon({ className: `map-label ${cls}`, html: `<span>${esc(text)}</span>`, iconSize: null }),
      });
      labelCache.set(key, mk);
    }
    shown.add(mk);
  };
  function drawLabels() {
    const before = shown;
    shown = new Set();
    placed = [];
    drawLabelsInner();
    before.forEach((mk) => shown.has(mk) || labelLayer.removeLayer(mk));
    shown.forEach((mk) => before.has(mk) || labelLayer.addLayer(mk));
  }
  function drawLabelsInner() {
    const z = map.getZoom();
    const view = map.getBounds().pad(0.2);
    // 독도는 아주 작아서 멀리서는 땅이 안 보인다: 어느 배율에서나 점과 이름을 맨 먼저 놓는다
    if (view.contains(DOKDO)) addLabel(DOKDO[0], DOKDO[1], '독도', 'dokdo');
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
  // 짧은 이름: 원주시 → 원주, 홍천군 → 홍천, 서울특별시 → 서울 (두 글자 이름은 그대로)
  const shortName = (n) => {
    n = n.replace(/(특별시|광역시)$/, '');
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

  // 우리 땅 독도: 화면 밖에 있으면 지도 오른쪽에 '울릉도·독도' 작은 상자를 띄우고, 누르면 그쪽으로 간다
  const dokdoBox = document.createElement('button');
  dokdoBox.className = 'dokdo-box';
  dokdoBox.type = 'button';
  dokdoBox.innerHTML = '<svg viewBox="0 0 40 22" aria-hidden="true"><path d="M4 9c1-4 6-6 9-4s3 7-1 9-9-1-8-5z" fill="#f6e6c4" stroke="#dcb88f"/><circle cx="31" cy="14" r="2.2" fill="#f6e6c4" stroke="#dcb88f"/><circle cx="35.5" cy="13" r="1.8" fill="#f6e6c4" stroke="#dcb88f"/></svg><span>울릉도·독도</span>';
  map.getContainer().appendChild(dokdoBox);
  L.DomEvent.disableClickPropagation(dokdoBox);
  dokdoBox.onclick = () => map.flyToBounds([[37.2, 130.75], [37.58, 131.95]], { padding: [30, 30], duration: 1.2 });
  const dokdoCheck = () => (dokdoBox.hidden = map.getBounds().contains(DOKDO));
  map.on('moveend', dokdoCheck);
  dokdoCheck();

  // 경계 데이터에 없는 아주 작은 섬이나 바다를 누르면: 가장 가까운 시군구로 연결
  map.on('click', (e) => openRegion(nearestRegion(e.latlng), e.latlng, true));

  const wishLayer = L.layerGroup().addTo(map);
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
    state._dom = state.overlay ? dominantAlbums() : null;
    regionLayer.setStyle(regionStyle);
    loadPins();
    drawWishes();
    renderLegend();
    $('#stats').innerHTML = `<b>${state._counts.size}</b> / ${TOTAL_REGIONS} 지역 · 추억 <b>${state.memories.length}</b>개 <i>기록 보기</i>`;
  }

  // 겹쳐보기 범례: 앨범 색과 채운 지역 수
  function renderLegend() {
    const box = $('#legend');
    box.hidden = !state.overlay;
    if (!state.overlay) return;
    const n = {};
    state._dom.forEach((id) => (n[id] = (n[id] || 0) + 1));
    box.innerHTML = state.albums
      .map((a) => `<span><i style="background:${albumColor(a.id)}"></i>${esc(a.name)} <b>${n[a.id] || 0}곳</b></span>`)
      .join('');
  }

  // ---------- 알림 ----------
  let toastTimer;
  function toast(html, ms = 3600) {
    const t = $('#toast');
    t.innerHTML = html;
    t.hidden = false;
    t.classList.remove('show');
    void t.offsetWidth;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), ms);
  }
  // 저장 뒤: 도 하나를 다 채웠으면 도장 알림
  function celebrate(prevDone) {
    const fresh = [...doneSidos()].filter((s) => !prevDone.has(s));
    if (fresh.length) {
      toast(fresh.map((s) => `<span class="seal-mini">${esc(sidoShort(s))}</span>`).join('') +
        `<b>${fresh.map(sidoShort).join(', ')} 도장 완성!</b><br>${fresh.length > 1 ? '모두' : ''} 빠짐없이 다 채웠어요`, 5000);
    }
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
  function usage(code, author, excludeMemoryId, albumId) {
    const u = { image: 0, video: 0 };
    state.memories.forEach((m) => {
      if (m.region !== code || m.id === excludeMemoryId || (m.author || '').trim() !== author) return;
      if (albumId && m.albumId !== albumId) return;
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

  // 지역 카드 배경: 특산품 캐릭터가 둘레에 흩어져 있다 (특산품 자료가 있는 지역만)
  // 네 모서리 + 지역 모양이 길쭉하면 양옆 가운데, 넓적하면 위아래 가운데 (지역 모양과 안 겹치게)
  const DECO_CORNER = [[3, 5, 68, -12], [70, 3, 60, 10], [5, 72, 60, 12], [75, 70, 66, -10]];
  const DECO_TALL = [[1, 38, 56, 9], [80, 37, 62, -8]];
  const DECO_WIDE = [[40, 3, 58, 8], [38, 73, 56, -9]];
  function drawSpecialty(f) {
    const sp = window.SPECIALTY?.of(f.properties.code, f);
    const shape = $('#rpShape');
    shape.style.background = sp ? sp.bg : '';
    shape.classList.toggle('has-spec', !!sp);
    const { W, H } = svg._shape;
    const pref = [...DECO_CORNER.slice(0, 2), ...(W > H * 1.15 ? [...DECO_WIDE, ...DECO_TALL] : [...DECO_TALL, ...DECO_WIDE]), ...DECO_CORNER.slice(2)];
    const keys = sp ? [...new Set(sp.items.map(([k]) => k))].slice(0, 6) : []; // 같은 그림은 한 번만
    const n = keys.length;
    $('#rpDeco').innerHTML = sp
      ? keys.map((key, i) => {
          const [x, y, s, r] = pref[[0, 1, 2, 3, 6, 7][i]];
          return `<span class="deco" style="left:${x}%;top:${y}%;--s:${s};--r:${r}deg;animation-delay:${-i * 0.7}s">${window.SPECIALTY.ART[key]}</span>`;
        }).join('')
      : '';
    // 카드가 화면에 뜬 뒤, 지역 모양에 가려지는 캐릭터는 덜 겹치는 빈자리로 옮긴다
    if (n) requestAnimationFrame(() => {
      // 지역 모양이 지도에서 날아오는 중이면, 다 날아온 자리 기준으로 잰다
      const anims = svg.getAnimations(), at = anims.map((a) => a.currentTime);
      anims.forEach((a) => (a.currentTime = a.effect.getComputedTiming().endTime));
      const path = svg.querySelector(':scope > path'), ctm = svg.getScreenCTM(), box = shape.getBoundingClientRect();
      anims.forEach((a, i) => (a.currentTime = at[i]));
      if (!path?.isPointInFill || !ctm || !box.width) return;
      const inv = ctm.inverse();
      const cover = ([x, y]) => {
        const sz = parseFloat(getComputedStyle($('#rpDeco .deco')).width) || 60;
        const x0 = box.left + box.width * x / 100, y0 = box.top + box.height * y / 100;
        let hit = 0;
        for (const fx of [0.2, 0.5, 0.8]) for (const fy of [0.2, 0.5, 0.8]) {
          const p = new DOMPoint(x0 + sz * fx, y0 + sz * fy).matrixTransform(inv);
          if (path.isPointInFill(p)) hit++;
        }
        return hit;
      };
      const free = pref.map((sl, k) => ({ sl, k, c: cover(sl) }));
      const taken = new Set();
      $('#rpDeco').querySelectorAll('.deco').forEach((el, i) => {
        const want = free[[0, 1, 2, 3, 6, 7][i]];
        const best = want.c === 0 && !taken.has(want.k) ? want
          : free.filter((o) => !taken.has(o.k)).sort((a, b) => a.c - b.c || a.k - b.k)[0];
        taken.add(best.k);
        if (best !== want) { el.style.left = best.sl[0] + '%'; el.style.top = best.sl[1] + '%'; }
      });
    });
    const box = $('#rpSpec');
    box.hidden = !sp;
    box.innerHTML = sp
      ? sp.items.map(([key, name, desc]) =>
          `<span class="rs-chip" title="${esc(desc)}"><i>${window.SPECIALTY.ART[key]}</i><b>${esc(name.startsWith(sp.name + ' ') ? name.slice(sp.name.length + 1) : name)}</b></span>`).join('')
      : '';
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
    const sp = sidoProgress()[feature.properties.sido];
    $('#rpSido').textContent = `${feature.properties.sido} · ${sp.t}곳 중 ${sp.v}곳 채움`;
    $('#coverBtn').hidden = state.overlay;
    $('#wishRow').hidden = state.overlay;
    $('#rpTitle').innerHTML = esc(feature.properties.name) + (fromSea ? ' <small>인근 섬·바다</small>' : '');
    await drawShape(feature);
    drawSpecialty(feature);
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
    renderWish();

    // 사람별 사용량 (겹쳐보기에서는 앨범마다 달라서 생략)
    const authors = state.overlay ? [] : [...new Set(list.map((m) => (m.author || '').trim()).filter(Boolean))];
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
          <div class="d">${state.overlay ? albumTag(m.albumId) : ''}${esc(m.date)}${m.author ? ' · ' + esc(m.author) : ''}</div>
          <div class="c">${[nPhoto && `사진 ${nPhoto}`, nVideo && `영상 ${nVideo}`].filter(Boolean).join(' · ')}</div>
        </div>`;
      el.onclick = () => openView(m);
      box.appendChild(el);
    }
  }

  const albumTag = (id) => {
    const a = state.albums.find((x) => x.id === id);
    return a ? `<span class="atag" style="--c:${albumColor(id)}">${esc(a.name)}</span>` : '';
  };

  // ---------- 가고 싶은 곳 (찜) ----------
  // 앨범 안에 지역코드별로 찜한 사람 이름을 저장한다: album.wishes = { 코드: ['지민', '민수'] }
  const wishesOf = (code) => state.album?.wishes?.[code] || [];
  const visitedCode = (code) => state._counts?.has(code) || state.covers.has(code);
  function whoAmI() {
    let n = localStorage.getItem('lastAuthor');
    if (!n) {
      n = prompt('누가 찜하나요? 이름을 적어주세요 (예: 지민)')?.trim();
      if (n) localStorage.setItem('lastAuthor', n);
    }
    return n || null;
  }
  function renderWish() {
    if (state.overlay || !state.selected) return;
    const code = state.selected.feature.properties.code;
    const list = wishesOf(code);
    const mine = list.includes(localStorage.getItem('lastAuthor'));
    const again = state._counts?.has(code);
    const btn = $('#wishBtn');
    btn.textContent = `${mine ? '♥' : '♡'} ${again ? '또 가고 싶어요' : '가고 싶어요'}`;
    btn.classList.toggle('on', mine);
    const me = localStorage.getItem('lastAuthor');
    $('#wishMe').textContent = me ? `나: ${me}` : '';
    $('#wishWho').innerHTML = !list.length ? ''
      : list.length > 1 ? `<b>${list.map(esc).join(' · ')}</b> 모두 가고 싶어 해요`
      : `<b>${esc(list[0])}</b>님이 가고 싶어 해요`;
  }
  async function toggleWish() {
    const who = whoAmI();
    if (!who) return;
    const f = state.selected.feature;
    const code = f.properties.code;
    const wishes = { ...(state.album.wishes || {}) };
    const set = new Set(wishes[code] || []);
    const adding = !set.has(who);
    adding ? set.add(who) : set.delete(who);
    if (set.size) wishes[code] = [...set];
    else delete wishes[code];
    state.album = { ...state.album, wishes };
    state.albums = state.albums.map((a) => (a.id === state.album.id ? state.album : a));
    await DB.putAlbum(state.album);
    renderWish();
    drawWishes();
    const others = [...set].filter((n) => n !== who);
    if (adding && others.length) {
      toast(`<b>${others.map(esc).join(', ')}</b>님도 가고 싶어 했어요<br>같이 가고 싶은 곳: <b>${esc(shortName(f.properties.name))}</b>`, 5000);
    }
  }
  $('#wishBtn').onclick = toggleWish;
  // 이 기기를 쓰는 사람 바꾸기 (앱에서는 카카오 로그인으로 대신한다)
  $('#wishMe').onclick = () => {
    const n = prompt('지금 이 기기를 쓰는 사람 이름', localStorage.getItem('lastAuthor') || '')?.trim();
    if (n) { localStorage.setItem('lastAuthor', n); renderWish(); }
  };
  // 아직 안 가본 찜한 지역에 작은 하트. 둘 이상이 찜하면 코발트 하트
  function drawWishes() {
    wishLayer.clearLayers();
    if (state.overlay || !state.album) return;
    Object.entries(state.album.wishes || {}).forEach(([code, list]) => {
      const f = byCode.get(code);
      if (!f || !list.length || visitedCode(code)) return;
      const both = list.length > 1;
      L.marker(regionAnchor(f), {
        icon: L.divIcon({ className: `wish-pin${both ? ' both' : ''}`, html: '<span>♥</span>', iconSize: [20, 20], iconAnchor: [10, 25] }),
        title: `${f.properties.name} · ${list.join(', ')} 가고 싶어 함`,
      }).on('click', () => openRegion(f, regionAnchor(f))).addTo(wishLayer);
    });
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
    const list = state.overlay ? await DB.listAllCovers() : await DB.listCovers(state.album.id);
    // 추억에서 고른 대표 사진인데 그 추억이 지워졌으면 대표 사진도 정리
    const alive = new Set(state.memories.flatMap((m) => (m.media || []).map((x) => x.id)));
    const ids = new Set(state.albums.map((a) => a.id));
    state.covers = new Map();
    for (const c of list) {
      if (!c.own && !alive.has(c.mediaId)) { if (!state.overlay) await DB.deleteCover(c.id); continue; }
      if (state.overlay && (!ids.has(c.albumId) || state.covers.has(c.code))) continue;
      state.covers.set(c.code, c);
    }
  }

  // ---------- 추억 작성/수정 ----------
  const memoryDialog = $('#memoryDialog');
  const form = $('#memoryForm');
  const formCode = () => (state.editing ? state.editing.region : state.selected.feature.properties.code);
  const formAlbumId = () => state.editing?.albumId || (state.overlay ? $('#formAlbum').value : state.album.id);

  // 지금 폼 기준 이 사람의 사용량 (저장된 다른 추억 + 남겨둔 기존 파일 + 새로 고른 파일)
  function formUsage() {
    const author = form.author.value.trim();
    const u = usage(formCode(), author, state.editing?.id, formAlbumId());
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
    $('#formAlbumRow').hidden = !state.overlay || !!memory;
    $('#formAlbum').innerHTML = state.albums.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
    $('#authorList').innerHTML = [...new Set(state.memories.map((m) => m.author).filter(Boolean))]
      .map((a) => `<option value="${esc(a)}">`).join('');
    renderPreview();
    renderFormQuota();
    memoryDialog.showModal();
  }

  $('#addMemoryBtn').onclick = () => openForm();
  $('#formCancel').onclick = () => memoryDialog.close();
  form.author.addEventListener('input', renderFormQuota);
  $('#formAlbum').addEventListener('change', renderFormQuota);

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
        albumId: formAlbumId(),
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
      const prevDone = doneSidos();
      await DB.putMemory(memory);
      await loadMemories();
      celebrate(prevDone);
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
    $('#viewPost').hidden = !(m.media || []).some((x) => kindOf(x.type) === 'image');
    viewDialog.showModal();
  }
  $('#viewClose').onclick = () => viewDialog.close();
  $('#viewPost').onclick = () => openCard('post', state.viewing);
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

  // 예전에 구(수원시장안구, 강남구…)로 저장한 추억·대표 사진·찜을 지금 지역(수원시, 서울특별시…)으로 옮긴다
  async function moveOldCodes() {
    const MOVE = window.KOREA_CODE_MOVE || {};
    const to = (c) => MOVE[c] || c;
    for (const m of await DB.listAllMemories()) if (MOVE[m.region]) await DB.putMemory({ ...m, region: to(m.region) });
    const covers = await DB.listAllCovers();
    const ids = new Set(covers.map((c) => c.id));
    for (const c of covers) {
      if (!MOVE[c.code]) continue;
      const id = `${c.albumId}:${to(c.code)}`;
      if (!ids.has(id)) { await DB.putCover({ ...c, id, code: to(c.code) }); ids.add(id); }
      await DB.deleteCover(c.id);
    }
    for (const a of await DB.listAlbums()) {
      if (!Object.keys(a.wishes || {}).some((c) => MOVE[c])) continue;
      const wishes = {};
      for (const [c, list] of Object.entries(a.wishes)) wishes[to(c)] = [...new Set([...(wishes[to(c)] || []), ...list])];
      await DB.putAlbum({ ...a, wishes });
    }
  }

  // ---------- 앨범 ----------
  async function loadAlbums(selectId) {
    state.albums = (await DB.listAlbums()).sort((a, b) => a.createdAt - b.createdAt);
    if (!state.albums.length) {
      const a = { id: DB.uid(), name: '우리의 추억', type: 'couple', createdAt: Date.now() };
      await DB.putAlbum(a);
      state.albums = [a];
    }
    const id = selectId || localStorage.getItem('albumId');
    state.overlay = id === ALL && state.albums.length > 1;
    state.album = state.overlay ? null : state.albums.find((a) => a.id === id) || state.albums[0];
    localStorage.setItem('albumId', state.overlay ? ALL : state.album.id);
    const sel = $('#albumSelect');
    sel.innerHTML = '';
    state.albums.forEach((a) => {
      const o = document.createElement('option');
      o.value = a.id;
      o.textContent = `${ALBUM_EMOJI[a.type] || '📒'} ${a.name}`;
      sel.appendChild(o);
    });
    if (state.albums.length > 1) {
      const o = document.createElement('option');
      o.value = ALL;
      o.textContent = '🗺 모든 앨범 겹쳐보기';
      sel.appendChild(o);
    }
    sel.value = state.overlay ? ALL : state.album.id;
    document.body.dataset.theme = state.overlay ? 'all' : state.album.type;
    document.body.classList.toggle('overlay', state.overlay);
    await loadMemories();
  }

  async function loadMemories() {
    if (state.overlay) {
      const ids = new Set(state.albums.map((a) => a.id));
      state.memories = (await DB.listAllMemories()).filter((m) => ids.has(m.albumId));
    } else state.memories = await DB.listMemories(state.album.id);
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
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    menu.hidden = true;
    if (act === 'card') return openCard('map');
    if (act === 'me') return openJoin(profile() ? 2 : 1);
    if (state.overlay) return alert('위에서 앨범을 하나 골라주세요. 겹쳐보기에서는 보기만 할 수 있어요.');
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
      await moveOldCodes();
      await closeRegion();
      await loadAlbums(data.album.id);
      alert(`${existing ? '기존 앨범에 합쳤어요' : '새 앨범을 가져왔어요'}: 추억 ${data.memories.length}개`);
    } catch (err) {
      alert('가져오지 못했어요: ' + err.message);
    }
  });

  // ---------- 검색 ----------
  // 지역 167곳 + 섬 1,431곳(예: 안도) + 읍면동 3,559곳(예: 천북면) + 우리 추억. 그래도 없으면 OpenStreetMap에서 장소를 찾는다.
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

  // ---------- 사진 한꺼번에 가져오기 ----------
  // 사진 속 촬영 정보(EXIF)에서 위치·날짜를 읽는다. JPEG와 HEIC 모두 'Exif' 표시 뒤에 같은 구조가 들어 있다.
  function parseTiff(b, t) {
    const le = b[t] === 0x49;
    if (!le && b[t] !== 0x4d) return null;
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const u16 = (o) => dv.getUint16(t + o, le);
    const u32 = (o) => dv.getUint32(t + o, le);
    if (u16(2) !== 42) return null;
    const ifd = (o) => {
      const out = {};
      const n = u16(o);
      for (let i = 0; i < n; i++) {
        const e = o + 2 + i * 12;
        out[u16(e)] = { count: u32(e + 4), at: e + 8 };
      }
      return out;
    };
    const ascii = (en) => {
      const off = en.count > 4 ? u32(en.at) : en.at;
      let str = '';
      for (let i = 0; i < en.count - 1; i++) str += String.fromCharCode(b[t + off + i]);
      return str;
    };
    const rationals = (en) => {
      const off = u32(en.at), r = [];
      for (let i = 0; i < en.count; i++) { const den = u32(off + i * 8 + 4); r.push(den ? u32(off + i * 8) / den : 0); }
      return r;
    };
    const res = {};
    const ifd0 = ifd(u32(4));
    try {
      const ex = ifd0[0x8769] ? ifd(u32(ifd0[0x8769].at)) : {};
      const dt = ex[0x9003] || ex[0x9004] || ifd0[0x0132];
      const m = dt && ascii(dt).match(/^(\d{4}):(\d{2}):(\d{2})/);
      if (m && m[1] !== '0000') res.date = `${m[1]}-${m[2]}-${m[3]}`;
    } catch {}
    try {
      const gp = ifd0[0x8825] ? ifd(u32(ifd0[0x8825].at)) : {};
      if (gp[2] && gp[4]) {
        const deg = (a) => a[0] + a[1] / 60 + a[2] / 3600;
        let lat = deg(rationals(gp[2])), lng = deg(rationals(gp[4]));
        if (gp[1] && ascii(gp[1]) === 'S') lat = -lat;
        if (gp[3] && ascii(gp[3]) === 'W') lng = -lng;
        if (lat || lng) Object.assign(res, { lat, lng });
      }
    } catch {}
    return res;
  }
  async function readMeta(file) {
    if (file.type.startsWith('video')) {
      // 휴대폰 영상: 파일 앞뒤에 "+37.5665+126.9780/" 같은 위치 글자가 들어 있다
      const MB = 2 << 20;
      const parts = [file.slice(0, MB)];
      if (file.size > MB) parts.push(file.slice(-MB));
      for (const p of parts) {
        const str = new TextDecoder('latin1').decode(await p.arrayBuffer());
        const m = str.match(/([+-]\d{2}\.\d{3,})([+-]\d{3}\.\d{3,})/);
        if (m) return { lat: +m[1], lng: +m[2] };
      }
      return {};
    }
    const heic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
    const b = new Uint8Array(await file.slice(0, heic ? file.size : 512 * 1024).arrayBuffer());
    // 촬영 정보가 여러 덩어리로 들어 있는 사진도 있어서, 위치가 나올 때까지 끝까지 찾는다
    const found = [];
    for (let i = 0; i < b.length - 14; i++) {
      if (b[i] === 0x45 && b[i + 1] === 0x78 && b[i + 2] === 0x69 && b[i + 3] === 0x66 && b[i + 4] === 0 && b[i + 5] === 0) {
        try { const r = parseTiff(b, i + 6); if (r) { found.push(r); if (r.lat != null) break; } } catch {}
      }
    }
    const withGps = found.find((r) => r.lat != null);
    return { ...withGps, date: withGps?.date || found.find((r) => r.date)?.date };
  }
  const localDate = (ms) => { const d = new Date(ms); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const inKorea = (lat, lng) => lat > 32.8 && lat < 38.9 && lng > 124 && lng < 132.1;
  const dateKo = (d) => { const [y, m, dd] = d.split('-'); return `${y}년 ${+m}월 ${+dd}일`; };

  const bulkDialog = $('#bulkDialog');
  const bulk = { items: [], loose: [], abroad: 0, looseCode: '', off: new Set(), groups: [] };
  $('#bulkBtn').onclick = () => {
    $('#bulkStep1').hidden = false;
    $('#bulkStep2').hidden = true;
    const sel = $('#bulkAlbum');
    sel.innerHTML = state.albums.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
    sel.value = state.album?.id || state.albums[0].id;
    $('#bulkAlbumRow').hidden = state.albums.length < 2;
    $('#bulkAuthor').value = localStorage.getItem('lastAuthor') || '';
    bulkDialog.showModal();
  };
  $('#bulkClose').onclick = () => bulkDialog.close();
  $('#bulkBack').onclick = () => { $('#bulkStep1').hidden = false; $('#bulkStep2').hidden = true; };
  $('#bulkFiles').addEventListener('change', async (e) => {
    const files = [...e.target.files].filter((f) => /^(image|video)\//.test(f.type));
    e.target.value = '';
    if (!files.length) return;
    const author = $('#bulkAuthor').value.trim();
    if (!author) { alert('누가 올리는지 먼저 적어주세요.'); $('#bulkAuthor').focus(); return; }
    Object.assign(bulk, { items: [], loose: [], abroad: 0, looseCode: '', off: new Set(), author, albumId: $('#bulkAlbum').value });
    bulk.existing = await DB.listMemories(bulk.albumId);
    $('#bulkStep1').hidden = true;
    $('#bulkStep2').hidden = false;
    $('#bulkList').innerHTML = '';
    $('#bulkNote').innerHTML = '';
    bulk.seen = new Set();
    await addBulkFiles(files);
  });
  // 고른 사진을 지금 목록에 더한다 (사진 추가하기로 여러 번 골라도 이어서 쌓인다)
  async function addBulkFiles(files) {
    $('#bulkGo').disabled = true;
    $('#bulkMoreBtn').classList.add('busy');
    for (let i = 0; i < files.length; i++) {
      $('#bulkStatus').textContent = `사진 살펴보는 중… ${i + 1} / ${files.length}`;
      const file = files[i];
      const key = `${file.name}|${file.size}|${file.lastModified}`;
      if (bulk.seen.has(key)) continue; // 같은 사진을 또 고르면 건너뛰기
      bulk.seen.add(key);
      const meta = await readMeta(file).catch(() => ({}));
      const date = meta.date || localDate(file.lastModified);
      if (meta.lat == null) bulk.loose.push({ file, date });
      else if (!inKorea(meta.lat, meta.lng)) bulk.abroad++;
      else bulk.items.push({ file, date, lat: meta.lat, lng: meta.lng, code: regionAt(L.latLng(meta.lat, meta.lng)).properties.code });
    }
    $('#bulkMoreBtn').classList.remove('busy');
    renderBulk();
  }
  $('#bulkMore').addEventListener('change', async (e) => {
    const files = [...e.target.files].filter((f) => /^(image|video)\//.test(f.type));
    e.target.value = '';
    if (files.length) await addBulkFiles(files);
  });

  // 같은 날 + 같은 지역 = 추억 하나. 한 사람당 한 지역에 사진 10장·영상 3개까지만 담는다
  function renderBulk() {
    const items = bulk.items.concat(bulk.looseCode ? bulk.loose.map((x) => ({ ...x, code: bulk.looseCode })) : []);
    const map0 = new Map();
    items.sort((a, b) => a.date.localeCompare(b.date)).forEach((x) => {
      const k = `${x.code}|${x.date}`;
      if (!map0.has(k)) map0.set(k, { key: k, code: x.code, date: x.date, files: [], pts: [], cut: 0 });
      map0.get(k).files.push(x.file);
      if (x.lat != null) map0.get(k).pts.push([x.lat, x.lng]);
    });
    const used = new Map();
    let cut = 0;
    bulk.groups = [...map0.values()];
    bulk.groups.forEach((g) => {
      if (!used.has(g.code)) {
        const u = { image: 0, video: 0 };
        bulk.existing.forEach((m) => m.region === g.code && (m.author || '').trim() === bulk.author && (m.media || []).forEach((x) => u[kindOf(x.type)]++));
        used.set(g.code, u);
      }
      const u = used.get(g.code);
      g.keep = g.files.filter((f) => {
        const k = kindOf(f.type);
        if (u[k] >= LIMIT[k]) { cut++; return false; }
        u[k]++;
        return true;
      });
    });
    bulk.groups = bulk.groups.filter((g) => g.keep.length);
    const list = $('#bulkList');
    list.innerHTML = '';
    bulk.groups.forEach((g) => {
      const f = byCode.get(g.code);
      const img = g.keep.find((x) => kindOf(x.type) === 'image');
      if (img && !img._url) img._url = URL.createObjectURL(img);
      const ni = g.keep.filter((x) => kindOf(x.type) === 'image').length, nv = g.keep.length - ni;
      const row = document.createElement('label');
      row.className = 'bulk-row';
      row.innerHTML = `<input type="checkbox" ${bulk.off.has(g.key) ? '' : 'checked'} />
        <span class="bt">${img ? `<img src="${img._url}" alt="">` : '<i>🎬</i>'}</span>
        <span class="bi"><b>${esc(shortName(f.properties.name))}</b> <small>${esc(sidoShort(f.properties.sido))} · ${dateKo(g.date)}</small></span>
        <span class="bn">${[ni && `사진 ${ni}`, nv && `영상 ${nv}`].filter(Boolean).join(' · ')}</span>`;
      row.querySelector('input').onchange = (ev) => { ev.target.checked ? bulk.off.delete(g.key) : bulk.off.add(g.key); updateBulkGo(); };
      list.appendChild(row);
    });
    const notes = [];
    if (bulk.loose.length) {
      const opts = regionsSorted.map((f) => `<option value="${f.properties.code}" ${f.properties.code === bulk.looseCode ? 'selected' : ''}>${esc(sidoShort(f.properties.sido))} ${esc(f.properties.name)}</option>`).join('');
      notes.push(`<div class="loose">위치 정보가 없는 사진·영상 <b>${bulk.loose.length}개</b>
        <select id="looseSel"><option value="">넣지 않기</option>${opts}</select></div>`);
    }
    if (bulk.abroad) notes.push(`한국 밖에서 찍은 사진 ${bulk.abroad}장은 뺐어요.`);
    if (cut) notes.push(`한 사람당 한 지역에 사진 ${LIMIT.image}장·영상 ${LIMIT.video}개까지라 ${cut}개는 뺐어요.`);
    $('#bulkNote').innerHTML = notes.map((n) => `<p>${n}</p>`).join('');
    const ls = $('#looseSel');
    if (ls) ls.onchange = () => { bulk.looseCode = ls.value; renderBulk(); };
    const regions = new Set(bulk.groups.map((g) => g.code)).size;
    $('#bulkStatus').innerHTML = bulk.groups.length
      ? `<b>${regions}곳</b>에서 찍은 사진을 찾았어요. 추억 ${bulk.groups.length}개로 묶었어요.`
      : '지역을 찾은 사진이 없어요. 위치 정보가 없는 사진은 아래에서 지역을 골라 넣을 수 있어요.';
    updateBulkGo();
  }
  const regionsSorted = window.KOREA_REGIONS.features.slice().sort((a, b) =>
    SIDO_ORDER.indexOf(a.properties.sido) - SIDO_ORDER.indexOf(b.properties.sido) || a.properties.name.localeCompare(b.properties.name, 'ko'));
  function updateBulkGo() {
    const n = bulk.groups.filter((g) => !bulk.off.has(g.key)).length;
    $('#bulkGo').disabled = !n;
    $('#bulkGo').textContent = n ? `추억 ${n}개 넣기` : '넣기';
  }
  $('#bulkGo').onclick = async () => {
    const groups = bulk.groups.filter((g) => !bulk.off.has(g.key));
    const btn = $('#bulkGo');
    btn.disabled = true;
    const prevDone = doneSidos();
    const before = new Set(state._counts.keys());
    try {
      let i = 0;
      for (const g of groups) {
        btn.textContent = `넣는 중… ${++i} / ${groups.length}`;
        const media = [];
        for (const file of g.keep) {
          const id = DB.uid();
          await DB.putMedia({ id, blob: file, type: file.type });
          media.push({ id, type: file.type, name: file.name });
        }
        const f = byCode.get(g.code);
        const at = g.pts.length
          ? { lat: g.pts.reduce((s, p) => s + p[0], 0) / g.pts.length, lng: g.pts.reduce((s, p) => s + p[1], 0) / g.pts.length }
          : regionAnchor(f);
        const [, mm, dd] = g.date.split('-');
        await DB.putMemory({
          id: DB.uid(), albumId: bulk.albumId, region: g.code, lat: at.lat, lng: at.lng,
          title: `${+mm}월 ${+dd}일의 ${shortName(f.properties.name)}`, date: g.date, author: bulk.author, note: '',
          media, source: 'bulk', createdAt: Date.now(), updatedAt: Date.now(),
        });
      }
      localStorage.setItem('lastAuthor', bulk.author);
      bulkDialog.close();
      await closeRegion();
      if (!state.overlay && state.album.id !== bulk.albumId) await loadAlbums(bulk.albumId);
      else await loadMemories();
      const codes = [...new Set(groups.map((g) => g.code))];
      const fresh = codes.filter((c) => !before.has(c)).length;
      map.fitBounds(L.latLngBounds(codes.map((c) => regionAnchor(byCode.get(c)))).pad(0.3), { maxZoom: 10 });
      toast(`추억 <b>${groups.length}개</b>를 넣었어요${fresh ? `<br>새로 채운 곳 <b>${fresh}곳</b>` : ''}`);
      setTimeout(() => celebrate(prevDone), 3800);
    } catch (err) {
      alert('넣지 못했어요: ' + err.message);
    } finally {
      btn.disabled = false;
    }
  };

  // ---------- 우리 기록: 지도 채우기 · 가고 싶은 곳 · 한 해 결산 ----------
  const bookDialog = $('#bookDialog');
  let bookTab = 'fill', bookYear = null;
  $('#stats').onclick = () => openBook('fill');
  $('#bookClose').onclick = () => bookDialog.close();
  $('#bookTabs').onclick = (e) => { const t = e.target.dataset.tab; if (t) openBook(t); };
  function openBook(tab) {
    bookTab = tab;
    $('#bookScope').textContent = state.overlay ? '모든 앨범' : state.album.name;
    $('#bookTabs').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    const body = $('#bookBody');
    body.innerHTML = tab === 'fill' ? fillHtml() : tab === 'wish' ? wishHtml() : yearHtml();
    body.querySelectorAll('[data-sido]').forEach((el) => (el.onclick = () => {
      bookDialog.close();
      const fs = window.KOREA_REGIONS.features.filter((f) => f.properties.sido === el.dataset.sido);
      map.fitBounds(L.latLngBounds(fs.map((f) => layerByCode.get(f.properties.code).getBounds())), { padding: [30, 30] });
    }));
    body.querySelectorAll('[data-code]').forEach((el) => (el.onclick = () => {
      bookDialog.close();
      const f = byCode.get(el.dataset.code);
      map.fitBounds(layerByCode.get(f.properties.code).getBounds(), { padding: [60, 60], animate: false });
      openRegion(f, regionAnchor(f));
    }));
    body.querySelectorAll('[data-card]').forEach((el) => (el.onclick = () => openCard(el.dataset.card, bookYear)));
    const ys = $('#yearSel');
    if (ys) ys.onchange = () => { bookYear = ys.value; openBook('year'); };
    if (!bookDialog.open) bookDialog.showModal();
  }

  function fillHtml() {
    const per = sidoProgress();
    const v = state._counts.size;
    const pct = Math.round((v / TOTAL_REGIONS) * 1000) / 10;
    const stamps = SIDO_ORDER.map((s) => {
      const p = per[s];
      const cls = p.v === p.t ? 'done' : p.v ? 'some' : '';
      return `<button class="stamp ${cls}" data-sido="${esc(s)}">
        <span class="seal"><b>${esc(sidoShort(s))}</b>${p.v === p.t ? '<small>완료</small>' : ''}</span>
        <span class="cnt">${p.v} / ${p.t}</span>
        <span class="mini"><i style="width:${(p.v / p.t) * 100}%"></i></span></button>`;
    }).join('');
    const done = Object.values(per).filter((p) => p.v === p.t).length;
    return `<div class="fill-top"><div class="big"><b>${v}</b><span> / ${TOTAL_REGIONS}곳</span></div><div class="pct">${pct}%</div></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <p class="muted-text">도 하나를 빠짐없이 채우면 도장이 찍혀요. 지금까지 도장 <b>${done}개</b>. 도장을 누르면 그 도로 이동해요.</p>
      <div class="stamps">${stamps}</div>
      <button class="primary wide" data-card="map">추억 모음 카드 만들기</button>`;
  }

  function wishHtml() {
    if (state.overlay) return '<div class="empty">가고 싶은 곳은 앨범마다 따로 모아요.<br>위에서 앨범을 하나 골라주세요.</div>';
    const rows = Object.entries(state.album.wishes || {}).filter(([c, l]) => byCode.get(c) && l.length);
    if (!rows.length) return '<div class="empty">아직 찜한 곳이 없어요.<br>지도에서 지역을 누르고 <b>♡ 가고 싶어요</b>를 눌러보세요.<br>둘 다 찜한 곳은 따로 모아 보여드려요.</div>';
    const item = ([c, l]) => {
      const f = byCode.get(c);
      return `<button class="wish-item" data-code="${c}"><span><b>${esc(shortName(f.properties.name))}</b> <small>${esc(sidoShort(f.properties.sido))}</small></span><span class="who">${l.map(esc).join(' · ')}</span></button>`;
    };
    const both = rows.filter(([c, l]) => l.length > 1 && !visitedCode(c));
    const one = rows.filter(([c, l]) => l.length === 1 && !visitedCode(c));
    const went = rows.filter(([c]) => visitedCode(c));
    const sec = (title, list, cls = '') => (list.length ? `<h4 class="${cls}">${title} <small>${list.length}곳</small></h4><div class="wish-list">${list.map(item).join('')}</div>` : '');
    return sec('♥ 같이 가고 싶은 곳', both, 'both') + sec('찜한 곳', one) + sec('다녀온 찜', went, 'went') +
      (both.length ? '' : '<p class="muted-text">두 사람 이상이 같은 지역을 찜하면 여기 맨 위에 모여요.</p>');
  }

  function yearStats(year) {
    const mems = state.memories.filter((m) => m.date?.startsWith(year));
    const first = new Map();
    state.memories.forEach((m) => { if (m.date && (!first.has(m.region) || m.date < first.get(m.region))) first.set(m.region, m.date); });
    const regionN = new Map();
    mems.forEach((m) => regionN.set(m.region, (regionN.get(m.region) || 0) + 1));
    const top = [...regionN].sort((a, b) => b[1] - a[1])[0];
    const months = Array(12).fill(0);
    mems.forEach((m) => months[+m.date.slice(5, 7) - 1]++);
    const media = mems.flatMap((m) => m.media || []);
    return {
      mems, regionN, top, months,
      fresh: [...first].filter(([, d]) => d.startsWith(year)).length,
      photos: media.filter((x) => kindOf(x.type) === 'image').length,
      videos: media.filter((x) => kindOf(x.type) === 'video').length,
      people: [...new Set(mems.map((m) => m.author).filter(Boolean))],
    };
  }
  function yearHtml() {
    const years = [...new Set(state.memories.map((m) => m.date?.slice(0, 4)).filter(Boolean))].sort().reverse();
    if (!years.length) return '<div class="empty">아직 추억이 없어요. 추억이 쌓이면 한 해를 정리해 드릴게요.</div>';
    if (!years.includes(bookYear)) bookYear = years.includes(String(new Date().getFullYear())) ? String(new Date().getFullYear()) : years[0];
    const st = yearStats(bookYear);
    const max = Math.max(...st.months, 1);
    const topF = st.top && byCode.get(st.top[0]);
    return `<div class="year-head"><select id="yearSel">${years.map((y) => `<option ${y === bookYear ? 'selected' : ''}>${y}</option>`).join('')}</select><span>우리의 한 해</span></div>
      <div class="year-grid">
        <div><small>다녀온 곳</small><b>${st.regionN.size}<i>곳</i></b></div>
        <div><small>처음 가본 곳</small><b>${st.fresh}<i>곳</i></b></div>
        <div><small>추억</small><b>${st.mems.length}<i>개</i></b></div>
        <div><small>사진 · 영상</small><b>${st.photos}<i>·</i>${st.videos}</b></div>
      </div>
      ${topF ? `<button class="year-top" data-code="${topF.properties.code}"><small>가장 많이 간 곳</small><b>${esc(shortName(topF.properties.name))}</b><span>${st.top[1]}번</span></button>` : ''}
      <div class="months">${st.months.map((n, i) => `<div><i style="height:${(n / max) * 100}%" title="${n}개"></i><small>${i + 1}</small></div>`).join('')}</div>
      ${st.people.length ? `<p class="muted-text">함께 남긴 사람: <b>${st.people.map(esc).join(', ')}</b></p>` : ''}
      <button class="primary wide" data-card="year">${bookYear} 결산 카드 만들기</button>`;
  }

  // ---------- 카드 (이미지로 만들어 공유) ----------
  // 엽서: 추억 하나 → 지역 모양으로 자른 사진 스티커. 모음: 대표 사진 폴라로이드 + 작은 한국 지도
  const cardDialog = $('#cardDialog');
  let cardFile = null, cardArgs = null;
  $('#cardClose').onclick = () => cardDialog.close();
  const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  const THEMES = {
    cream: { bg: '#f6f1e7', ink: '#1b1b1b', sub: '#8a7d6e', accent: '#2340ff', land: '#e4d9c6', name: '크림' },
    cobalt: { bg: '#2340ff', ink: '#ffffff', sub: 'rgba(255,255,255,0.75)', accent: '#d4ff3a', land: 'rgba(255,255,255,0.3)', name: '코발트' },
    black: { bg: '#1c1714', ink: '#f6f1e7', sub: 'rgba(246,241,231,0.6)', accent: '#8f9cff', land: 'rgba(246,241,231,0.2)', name: '블랙' },
  };
  let cardTheme = THEMES[localStorage.getItem('cardTheme')] ? localStorage.getItem('cardTheme') : 'cream';
  const cardImages = () => (cardArgs.memory?.media || []).filter((x) => kindOf(x.type) === 'image');

  function renderCardOpts() {
    const th = Object.entries(THEMES)
      .map(([k, t]) => `<button class="cf${k === cardTheme ? ' on' : ''}" data-theme="${k}" title="${t.name}"><i style="background:${t.bg}"></i></button>`)
      .join('');
    const imgs = cardArgs.mode === 'post' ? cardImages() : [];
    const pics = imgs.length > 1
      ? `<span>사진</span><div class="card-fills">${imgs.map((x, i) => `<button class="cp${i === cardArgs.pick ? ' on' : ''}" data-pick="${i}"><img src="${urlCache.get(x.id) || ''}" alt=""></button>`).join('')}</div>`
      : '';
    $('#cardOpts').innerHTML = `<span>배경</span><div class="card-fills">${th}</div>${pics}`;
  }
  $('#cardOpts').onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.theme) { cardTheme = b.dataset.theme; localStorage.setItem('cardTheme', cardTheme); }
    else if (b.dataset.pick) cardArgs.pick = +b.dataset.pick;
    else return;
    renderCardOpts();
    await renderCardImage();
  };

  async function cardCanvas(t) {
    await Promise.all([document.fonts.load('40px Jua'), document.fonts.load('800 40px "Bricolage Grotesque"')]).catch(() => {});
    const c = document.createElement('canvas');
    c.width = 1080; c.height = 1350;
    const g = c.getContext('2d');
    g.fillStyle = t.bg;
    g.fillRect(0, 0, c.width, c.height);
    g.textBaseline = 'alphabetic';
    // 로고는 작은 캔버스에 먼저 그려서 이미지 저장이 막히지 않는지 확인한 뒤 붙인다
    const logo = await loadImg('assets/logo.svg');
    if (logo) {
      const lc = document.createElement('canvas');
      lc.width = lc.height = 128;
      lc.getContext('2d').drawImage(logo, 0, 0, 128, 128);
      try { lc.getContext('2d').getImageData(0, 0, 1, 1); g.drawImage(lc, 64, 56, 48, 48); } catch {}
    }
    g.fillStyle = t.ink;
    g.font = '800 30px "Bricolage Grotesque", sans-serif';
    g.fillText('OOM', 124, 91);
    g.fillStyle = t.sub;
    g.font = '22px Jua, sans-serif';
    g.textAlign = 'right';
    g.fillText('woaired.github.io/oom', 1016, 1294);
    g.textAlign = 'left';
    return { c, g };
  }
  // 사진을 상자에 꽉 차게 (가운데 기준)
  const coverDraw = (g, img, x, y, w, h) => {
    const r = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * r, ih = img.naturalHeight * r;
    g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  };
  const fitText = (g, text, maxW, size, font = 'Jua') => {
    g.font = `${size}px ${font}, sans-serif`;
    while (g.measureText(text).width > maxW && size > 20) g.font = `${(size -= 4)}px ${font}, sans-serif`;
    if (g.measureText(text).width > maxW) { while (text.length > 1 && g.measureText(text + '…').width > maxW) text = text.slice(0, -1); text += '…'; }
    return text;
  };
  const dotDate = (d) => (d ? d.split('-').map((x, i) => (i ? +x : x)).join('. ') : '');

  // 엽서: 지역 모양 스티커 안에 사진
  async function drawPostcard(memory, pick, t) {
    const { c, g } = await cardCanvas(t);
    const f = byCode.get(memory.region);
    const imgs = (memory.media || []).filter((x) => kindOf(x.type) === 'image');
    const media = imgs[pick] || imgs[0];
    const img = media && (await loadImg(await mediaUrl(media.id)));
    g.fillStyle = t.sub;
    g.font = '28px Jua, sans-serif';
    g.textAlign = 'right';
    g.fillText(f.properties.sido, 1016, 91);
    g.textAlign = 'left';
    // 멀리 떨어진 아주 작은 섬은 빼고 본 땅 위주로 크게
    const parts = polysOf(f).map((p) => ({ p, a: ringArea(p[0]) }));
    const maxA = Math.max(...parts.map((x) => x.a));
    const keep = parts.filter((x) => x.a >= maxA * 0.03).map((x) => x.p);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    keep.forEach((p) => p[0].forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
    const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
    const box = { x: 110, y: 170, w: 860, h: 840 };
    const s = Math.min(box.w / ((x1 - x0) * k), box.h / (y1 - y0));
    const ox = box.x + (box.w - (x1 - x0) * k * s) / 2, oy = box.y + (box.h - (y1 - y0) * s) / 2;
    const prj = ([x, y]) => [ox + (x - x0) * k * s, oy + (y1 - y) * s];
    const trace = () => { g.beginPath(); keep.forEach((p) => p.forEach((ring) => ring.forEach((pt, i) => { const [x, y] = prj(pt); i ? g.lineTo(x, y) : g.moveTo(x, y); }))); };
    // 흰 테두리 스티커 + 그림자
    g.save();
    trace();
    g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = 34; g.shadowOffsetY = 14;
    g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#fff';
    g.stroke();
    g.fillStyle = '#fff';
    g.fill('evenodd');
    g.restore();
    g.save();
    trace();
    g.clip('evenodd');
    const [px0, py0] = prj([x0, y1]), [px1, py1] = prj([x1, y0]);
    if (img) coverDraw(g, img, px0, py0, px1 - px0, py1 - py0);
    else { g.fillStyle = t.accent; g.fillRect(px0, py0, px1 - px0, py1 - py0); }
    g.restore();
    // 아래 글자: 지역 이름 크게, 날짜, 제목
    g.fillStyle = t.ink;
    g.font = '128px Jua, sans-serif';
    g.fillText(shortName(f.properties.name), 64, 1170);
    const nameW = g.measureText(shortName(f.properties.name)).width;
    g.fillStyle = t.accent;
    g.font = '38px Jua, sans-serif';
    g.fillText(dotDate(memory.date), 64 + nameW + 24, 1170);
    g.fillStyle = t.sub;
    const title = fitText(g, memory.title || '', 600, 34);
    g.fillText(title, 64, 1294);
    return new Promise((res) => c.toBlob(res, 'image/png'));
  }

  // 모음: 지역별 대표 사진 폴라로이드 (최대 6장) + 오른쪽 위 작은 한국 지도
  const LAYOUTS = {
    1: [[540, 790, 600, -3]],
    2: [[320, 720, 440, -5], [765, 860, 440, 4]],
    3: [[300, 640, 400, -6], [775, 670, 400, 5], [535, 1040, 400, -2]],
    4: [[300, 600, 390, -5], [775, 615, 390, 4], [305, 1035, 390, 3], [770, 1045, 390, -4]],
    5: [[195, 600, 320, -5], [540, 570, 320, 3], [885, 610, 320, -3], [365, 1010, 320, 4], [715, 1020, 320, -4]],
    6: [[195, 600, 320, -5], [540, 570, 320, 3], [885, 610, 320, -3], [195, 1010, 320, 4], [540, 1035, 320, -4], [885, 1005, 320, 5]],
  };
  function polaroid(g, cx, cy, size, tilt, img, label, sub) {
    const pad = size * 0.06, ph = size - pad * 2, h = pad + ph + size * 0.22;
    g.save();
    g.translate(cx, cy);
    g.rotate((tilt * Math.PI) / 180);
    g.shadowColor = 'rgba(0,0,0,0.28)'; g.shadowBlur = 30; g.shadowOffsetY = 12;
    g.fillStyle = '#fff';
    g.beginPath(); g.roundRect(-size / 2, -h / 2, size, h, size * 0.035); g.fill();
    g.shadowColor = 'transparent';
    g.save();
    g.beginPath(); g.roundRect(-size / 2 + pad, -h / 2 + pad, ph, ph, size * 0.02); g.clip();
    coverDraw(g, img, -size / 2 + pad, -h / 2 + pad, ph, ph);
    g.restore();
    const by = h / 2 - size * 0.075;
    g.fillStyle = '#3a2d22';
    g.font = `${Math.round(size * 0.095)}px Jua, sans-serif`;
    g.fillText(label, -size / 2 + pad + 2, by);
    g.fillStyle = '#a8998a';
    g.font = `${Math.round(size * 0.055)}px Jua, sans-serif`;
    g.textAlign = 'right';
    g.fillText(sub, size / 2 - pad - 2, by);
    g.textAlign = 'left';
    g.restore();
  }
  async function drawCollage(mode, year, t) {
    const { c, g } = await cardCanvas(t);
    const mems = mode === 'year' ? state.memories.filter((m) => m.date?.startsWith(year)) : state.memories;
    const byRegion = new Map();
    mems.forEach((m) => { if (!byRegion.has(m.region)) byRegion.set(m.region, []); byRegion.get(m.region).push(m); });
    const regions = [...byRegion].sort((a, b) => b[1].length - a[1].length);
    const picks = [];
    for (const [code, list] of regions) {
      if (picks.length >= 6) break;
      let url = null;
      const cv = mode === 'year' ? null : state.covers.get(code);
      if (cv) url = await mediaUrl(cv.mediaId);
      if (!url) for (const m of list.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''))) if ((url = await thumbUrl(m))) break;
      const img = url && (await loadImg(url));
      if (img) picks.push({ code, img, date: list.map((m) => m.date).filter(Boolean).sort().pop() });
    }
    // 제목
    const title = mode === 'year' ? `${year} 우리의 한 해` : state.overlay ? '우리의 모든 지도' : state.album.name;
    g.fillStyle = t.ink;
    g.fillText(fitText(g, title, 720, 78), 64, 214);
    g.fillStyle = t.sub;
    g.font = '32px Jua, sans-serif';
    const st = mode === 'year' ? yearStats(year) : null;
    g.fillText(st ? `${st.regionN.size}곳 다녀오고 · 처음 가본 곳 ${st.fresh}곳 · 추억 ${st.mems.length}개`
      : `${byRegion.size}곳 · 추억 ${mems.length}개`, 64, 268);
    // 작은 한국 지도: 다녀온 곳만 진하게
    const box = { x: 840, y: 40, w: 180, h: 250 };
    const lng0 = 125.0, lng1 = 130.0, lat0 = 33.1, lat1 = 38.65, k = Math.cos((36 * Math.PI) / 180);
    const sc = Math.min(box.w / ((lng1 - lng0) * k), box.h / (lat1 - lat0));
    const ox = box.x + (box.w - (lng1 - lng0) * k * sc) / 2;
    for (const f of window.KOREA_REGIONS.features) {
      g.beginPath();
      for (const p of polysOf(f)) p[0].forEach(([x, y], i) => { const X = ox + (x - lng0) * k * sc, Y = box.y + (lat1 - y) * sc; i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
      g.fillStyle = byRegion.has(f.properties.code) ? t.accent : t.land;
      g.fill();
    }
    // 폴라로이드
    if (!picks.length) {
      g.fillStyle = t.sub; g.font = '40px Jua, sans-serif'; g.textAlign = 'center';
      g.fillText('아직 사진이 없어요', 540, 760); g.textAlign = 'left';
    }
    LAYOUTS[picks.length]?.forEach(([x, y, size, tilt], i) => {
      const p = picks[i];
      polaroid(g, x, y, size, tilt, p.img, shortName(byCode.get(p.code).properties.name), p.date ? dotDate(p.date) : '');
    });
    return new Promise((res) => c.toBlob(res, 'image/png'));
  }

  async function renderCardImage() {
    const a = cardArgs, t = THEMES[cardTheme];
    $('#cardImg').classList.add('busy');
    const blob = a.mode === 'post' ? await drawPostcard(a.memory, a.pick, t) : await drawCollage(a.mode, a.year, t);
    const name = a.mode === 'post' ? `OOM_${shortName(byCode.get(a.memory.region).properties.name)}_엽서.png`
      : a.mode === 'year' ? `OOM_${a.year}_결산.png` : 'OOM_추억모음.png';
    cardFile = new File([blob], name, { type: 'image/png' });
    $('#cardImg').src = URL.createObjectURL(blob);
    $('#cardImg').classList.remove('busy');
    $('#cardShare').hidden = !navigator.canShare?.({ files: [cardFile] });
  }
  // mode: 'post'(추억 하나 → 엽서), 'map'(추억 모음), 'year'(한 해 결산)
  async function openCard(mode, arg) {
    if (mode === 'year' && !arg) return;
    cardArgs = mode === 'post' ? { mode, memory: arg, pick: 0 } : { mode, year: arg };
    if (mode === 'post') await Promise.all(cardImages().map((x) => mediaUrl(x.id)));
    $('#cardTitle').textContent = mode === 'post' ? '엽서 카드' : mode === 'year' ? `${arg} 결산 카드` : '추억 모음 카드';
    renderCardOpts();
    await renderCardImage();
    if (bookDialog.open) bookDialog.close();
    if (viewDialog.open) viewDialog.close();
    cardDialog.showModal();
  }
  $('#cardSave').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(cardFile);
    a.download = cardFile.name;
    a.click();
  };
  $('#cardShare').onclick = async () => {
    try {
      await navigator.share({ files: [cardFile], title: 'OOM', text: '우리 지도 보러 와요 https://woaired.github.io/oom/' });
    } catch {}
  };

  // ---------- N년 전 오늘 ----------
  async function showFlash() {
    const today = new URLSearchParams(location.search).get('today') || localDate(Date.now());
    if (localStorage.getItem('flashSeen') === today) return;
    const ids = new Set(state.albums.map((a) => a.id));
    const all = (await DB.listAllMemories()).filter((m) => ids.has(m.albumId) && /^\d{4}-\d{2}-\d{2}$/.test(m.date || ''));
    const y = +today.slice(0, 4);
    const dayDiff = (d) => Math.abs((new Date(`${y}${d.slice(4)}T00:00`) - new Date(`${today}T00:00`)) / 864e5);
    const past = all.filter((m) => +m.date.slice(0, 4) < y);
    const withPhoto = (list) => list.sort((a, b) => !!b.media?.length - !!a.media?.length || a.date.localeCompare(b.date));
    let list = withPhoto(past.filter((m) => m.date.slice(5) === today.slice(5)));
    let label = '오늘';
    if (!list.length) { list = withPhoto(past.filter((m) => dayDiff(m.date) <= 3)); label = '이맘때'; }
    const m = list[0];
    if (!m) return;
    const f = byCode.get(m.region);
    const thumb = await thumbUrl(m);
    const box = $('#flash');
    box.innerHTML = `<button class="fl-open">${thumb ? `<img src="${thumb}" alt="">` : '<i>♡</i>'}
      <span><small>${y - +m.date.slice(0, 4)}년 전 ${label}</small><b>${esc(m.title)}</b><em>${esc(shortName(f.properties.name))} · ${dateKo(m.date)}</em></span></button>
      <button class="fl-x" aria-label="닫기">✕</button>`;
    box.hidden = false;
    const hide = () => { box.hidden = true; localStorage.setItem('flashSeen', today); };
    box.querySelector('.fl-x').onclick = hide;
    box.querySelector('.fl-open').onclick = async () => {
      hide();
      if (!state.overlay && state.album.id !== m.albumId) await loadAlbums(m.albumId);
      map.fitBounds(layerByCode.get(m.region).getBounds(), { padding: [60, 60], maxZoom: 11 });
      openView(state.memories.find((x) => x.id === m.id) || m);
    };
  }

  // 브라우저가 저장 공간을 임의로 비우지 않도록 요청
  navigator.storage?.persist?.();

  // ---------- 가입 화면 ----------
  // 1 환영(카카오로 시작) → 2 이름·캐릭터 → 3 누구와 채울지·이웃 초대 → 지도
  // 카카오 로그인은 아직 앱 키가 없어 연결 전이다. 연결하면 1단계 버튼에서 로그인하고
  // 카카오 별명·프로필 사진을 받아 2단계에 미리 채운다. 지금은 이 기기에만 저장한다.
  const AVATARS = ['tangerine', 'pig', 'squid', 'tofu', 'coffee', 'carrot'];
  const WITH = {
    couple: { label: '연인과 둘이', sub: '둘만의 공유 지도', album: '우리의 추억' },
    friends: { label: '친구들과', sub: '여럿이 함께 채우기', album: '친구들과의 지도' },
    family: { label: '가족과', sub: '가족 여행 기록', album: '우리 가족 지도' },
    solo: { label: '혼자 기록할래요', sub: '나만의 여행 지도', album: '나의 지도' },
  };
  const profile = () => JSON.parse(localStorage.getItem('oomProfile') || 'null');
  const join = $('#join');
  const joinDraft = { name: '', avatar: 'tangerine', with: 'couple' };
  // 'kakao'는 카카오 프로필 사진
  const art = (k) => {
    if (k !== 'kakao') return window.SPECIALTY?.ART[k] || '';
    const src = joinDraft.kakao?.image || profile()?.kakao?.image;
    return src ? `<img class="kakao-pic" src="${esc(src)}" alt="" referrerpolicy="no-referrer">` : window.SPECIALTY?.ART.tangerine || '';
  };

  function joinStep(n) {
    join.querySelectorAll('.join-step').forEach((s) => (s.hidden = +s.dataset.step !== n));
    join.dataset.step = n;
    const cur = join.querySelector(`.join-step[data-step="${n}"]`);
    cur.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
    if (n === 2) setTimeout(() => $('#joinName').focus({ preventScroll: true }), 50);
  }
  function openJoin(step = 1) {
    const p = profile();
    if (p) Object.assign(joinDraft, p);
    else joinDraft.name = localStorage.getItem('lastAuthor') || '';
    $('#joinName').value = joinDraft.name;
    renderJoin();
    join.hidden = false;
    joinStep(step);
  }
  function renderJoin() {
    $('#joinFloat').innerHTML = ['tangerine', 'squid', 'coffee', 'pig', 'tofu', 'carrot']
      .map((k, i) => `<span class="jf jf${i}">${art(k)}</span>`).join('');
    $('#joinKakaoOk').hidden = !joinDraft.kakao;
    $('#joinAvatars').innerHTML = (joinDraft.kakao?.image ? ['kakao', ...AVATARS] : AVATARS).map((k) =>
      `<button type="button" class="ja${k === joinDraft.avatar ? ' on' : ''}" data-av="${k}" aria-label="캐릭터">${art(k)}</button>`).join('');
    $('#joinWith').innerHTML = Object.entries(WITH).map(([k, w]) =>
      `<button type="button" class="jw${k === joinDraft.with ? ' on' : ''}" data-with="${k}"><b>${ALBUM_EMOJI[k]} ${w.label}</b><small>${w.sub}</small></button>`).join('');
    $('#joinInvite').hidden = joinDraft.with === 'solo';
    $('#joinNext').disabled = !$('#joinName').value.trim();
    $('#joinMe').innerHTML = `<i>${art(joinDraft.avatar)}</i>`;
  }
  // ---- 카카오 로그인 (서버 없이) ----
  // 카카오 로그인 화면으로 보냈다가, 돌아오면(?code=…) 그 자리에서 토큰을 받아 별명·사진·이메일을 가져온다.
  // 받은 토큰은 정보를 가져오는 데만 쓰고 저장하지 않는다.
  const KAKAO_JS_KEY = 'a9d14f2e483175cd81fa3e4246aa0b26';
  const KAKAO_REDIRECT = 'https://woaired.github.io/oom/';
  const kakaoReady = () => {
    if (!window.Kakao || location.origin !== 'https://woaired.github.io') return false;
    if (!Kakao.isInitialized()) Kakao.init(KAKAO_JS_KEY);
    return true;
  };
  $('#joinKakao').onclick = () => {
    if (!kakaoReady()) {
      // 시험용 주소(내 컴퓨터)에서는 카카오가 막혀 있어 바로 다음 단계로
      toast('카카오 로그인은 실제 주소(woaired.github.io)에서만 돼요. 여기서는 바로 넘어갈게요.');
      return joinStep(2);
    }
    localStorage.setItem('kakaoState', Math.random().toString(36).slice(2));
    Kakao.Auth.authorize({ redirectUri: KAKAO_REDIRECT, state: localStorage.getItem('kakaoState') });
  };
  async function finishKakao(q) {
    const clean = () => history.replaceState(null, '', location.pathname + location.hash);
    if (q.get('error')) {
      clean();
      openJoin(1);
      return toast(q.get('error') === 'access_denied' ? '카카오 로그인을 취소했어요.' : '카카오 로그인이 안 됐어요. 다시 해 주세요.');
    }
    if (q.get('state') !== localStorage.getItem('kakaoState')) { clean(); return openJoin(1); }
    openJoin(1);
    $('#joinKakao').disabled = true;
    $('#joinKakao').lastChild.textContent = ' 카카오 정보를 가져오는 중…';
    try {
      const body = new URLSearchParams({ grant_type: 'authorization_code', client_id: KAKAO_JS_KEY, redirect_uri: KAKAO_REDIRECT, code: q.get('code') });
      const tk = await (await fetch('https://kauth.kakao.com/oauth/token', { method: 'POST', body })).json();
      if (!tk.access_token) throw new Error(tk.error_code || tk.error || '토큰 없음');
      const me = await (await fetch('https://kapi.kakao.com/v2/user/me', { headers: { Authorization: 'Bearer ' + tk.access_token } })).json();
      if (!me.id) throw new Error(me.msg || '정보 없음');
      const acc = me.kakao_account || {};
      const pf = acc.profile || {};
      const https = (u) => (u ? u.replace(/^http:/, 'https:') : null);
      joinDraft.kakao = {
        id: me.id,
        nickname: pf.nickname || '',
        image: pf.is_default_image ? null : https(pf.profile_image_url || pf.thumbnail_image_url),
        email: acc.email || null,
      };
      if (!profile()?.name) joinDraft.name = (pf.nickname || '').slice(0, 10);
      if (joinDraft.kakao.image && !profile()) joinDraft.avatar = 'kakao';
      $('#joinName').value = joinDraft.name;
      renderJoin();
      joinStep(2);
    } catch (err) {
      console.warn('카카오 로그인', err);
      toast(`카카오 정보를 가져오지 못했어요 (${esc(String(err.message || err))}). 다시 눌러 주세요.`, 6000);
    } finally {
      $('#joinKakao').disabled = false;
      $('#joinKakao').lastChild.textContent = ' 카카오로 시작하기';
      localStorage.removeItem('kakaoState');
      clean();
    }
  }
  $('#joinGuest').onclick = () => {
    localStorage.setItem('joinSkipped', '1');
    join.hidden = true;
    toast('둘러보기 중이에요. 가입은 ⋯ 메뉴에서 언제든 할 수 있어요.');
  };
  join.querySelectorAll('[data-back]').forEach((b) => (b.onclick = () => joinStep(+b.dataset.back)));
  $('#joinName').oninput = () => { $('#joinNext').disabled = !$('#joinName').value.trim(); };
  $('#joinName').onkeydown = (e) => { if (e.key === 'Enter' && !$('#joinNext').disabled) $('#joinNext').click(); };
  $('#joinAvatars').onclick = (e) => {
    const b = e.target.closest('[data-av]');
    if (!b) return;
    joinDraft.avatar = b.dataset.av;
    renderJoin();
  };
  $('#joinNext').onclick = () => { joinDraft.name = $('#joinName').value.trim().slice(0, 10); joinStep(3); };
  $('#joinWith').onclick = (e) => {
    const b = e.target.closest('[data-with]');
    if (!b) return;
    joinDraft.with = b.dataset.with;
    renderJoin();
  };
  $('#joinShare').onclick = async () => {
    const text = `${joinDraft.name}님이 OOM에서 같이 지도를 채우자고 해요. 우리만의 지도를 만들어요!`;
    const url = 'https://woaired.github.io/oom/';
    try {
      if (navigator.share) await navigator.share({ title: 'OOM', text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); toast('초대 문구를 복사했어요. 카카오톡에 붙여 넣어 보내 주세요.'); }
    } catch {}
  };
  $('#joinDone').onclick = async () => {
    const first = !profile();
    const p = { ...joinDraft, joinedAt: profile()?.joinedAt || Date.now() };
    localStorage.setItem('oomProfile', JSON.stringify(p));
    localStorage.setItem('lastAuthor', p.name);
    localStorage.removeItem('joinSkipped');
    // 아직 아무것도 안 담긴 기본 앨범이면, 고른 사람들에 맞춰 앨범 종류와 이름을 바꿔 준다
    const a = state.albums.length === 1 ? state.albums[0] : null;
    if (a && a.name === '우리의 추억' && !(await DB.listMemories(a.id)).length && a.type !== p.with) {
      a.type = p.with;
      a.name = WITH[p.with].album;
      await DB.putAlbum(a);
      await loadAlbums(a.id);
    }
    renderMe();
    await join.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.03)' }], { duration: 320, easing: 'ease-in' }).finished;
    join.hidden = true;
    toast(first ? `<b>${esc(p.name)}</b>님, 반가워요! 다녀온 지역을 눌러 첫 추억을 남겨 보세요.` : '내 정보를 바꿨어요.');
  };
  // 메뉴 맨 위: 내 정보
  function renderMe() {
    const p = profile();
    $('#menuMe').innerHTML = p
      ? `<i>${art(p.avatar)}</i><span><b>${esc(p.name)}</b><small>내 정보 바꾸기</small></span>`
      : `<i>${art('tangerine')}</i><span><b>가입하기</b><small>카카오로 시작하고 이웃과 지도 나누기</small></span>`;
  }
  renderMe();
  const q0 = new URLSearchParams(location.search);
  if (q0.has('code') || q0.has('error')) finishKakao(q0);
  else if (q0.has('join') || (!profile() && !localStorage.getItem('joinSkipped'))) openJoin(1);

  // 휴대폰은 검색칸이 좁아서 짧은 안내
  if (matchMedia('(max-width: 720px)').matches) $('#search').placeholder = '지역·섬 검색';
  moveOldCodes().catch(() => {}).then(() => loadAlbums()).then(showFlash);

  // 새 판이 배포됐는데 브라우저가 예전 화면을 저장해 두고 쓰는 경우(최대 10분, 카카오톡 안에서는 더 길게)
  // 열 때마다 최신 화면의 판 번호를 확인하고, 다르면 새 주소로 다시 불러온다
  (async () => {
    if (location.protocol === 'file:' || /[?&](code|error)=/.test(location.search)) return; // 카카오에서 돌아오는 중에는 다시 불러오지 않는다
    const mine = (document.querySelector('script[src*="js/app.js"]')?.src.match(/v=(\w+)/) || [])[1];
    try {
      const html = await (await fetch(location.pathname + '?check=' + Date.now(), { cache: 'no-store' })).text();
      const live = (html.match(/js\/app\.js\?v=(\w+)/) || [])[1];
      if (!mine || !live || live === mine) return;
      if (sessionStorage.getItem('reloadedFor') === live) return; // 한 번만
      sessionStorage.setItem('reloadedFor', live);
      const q = new URLSearchParams(location.search);
      q.set('v', live);
      location.replace(location.pathname + '?' + q + location.hash);
    } catch {}
  })();
})();
