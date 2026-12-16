// 살아 있는 바다
// - 바다 색: 실제 수심 자료(NOAA ETOPO1)로 칠한 그림. 얕은 서해·남해는 옥빛, 깊은 동해는 짙은 파랑
// - 배: 실제 여객선 뱃길을 오가고, 고깃배는 연안을 떠다닌다. 들어올 때마다 배의 수와 자리가 바뀐다
// - 남해 양식장: 굴·전복·김 양식장의 부표가 출렁인다 (가까이 볼 때만)
// - 밤에는 동해에 오징어잡이 배 불빛, 시간에 따라 바다 빛이 바뀐다
// - 가끔 고래나 돌고래가 나타난다
(function () {
  const VER = (document.currentScript?.src.match(/\?v=([\w]+)/) || [])[1] || '';
  const BOUNDS = [[30, 121], [41.5, 135]];

  // 바다 위인지 검사를 마친 좌표 (땅을 지나지 않는 뱃길)
  const ROUTES = {
    목포제주: [[34.555, 126.06], [34.2, 126.2], [34.0, 126.45], [33.535, 126.545]],
    완도제주: [[34.29, 126.78], [34.12, 126.7], [33.8, 126.6], [33.535, 126.55]],
    여수제주: [[34.4, 127.8], [34.1, 127.65], [33.9, 127.55], [33.7, 126.95], [33.535, 126.56]],
    부산제주: [[35.04, 129.06], [34.95, 128.95], [34.75, 128.85], [34.45, 128.45], [33.8, 127.2], [33.535, 126.57]],
    포항울릉: [[36.04, 129.42], [36.6, 130.1], [37.48, 130.91]],
    강릉울릉: [[37.775, 128.96], [37.6, 129.8], [37.47, 130.9]],
    인천덕적: [[37.4, 126.55], [37.3, 126.35], [37.23, 126.17]],
    통영욕지: [[34.81, 128.43], [34.75, 128.35], [34.65, 128.27]],
    부산대마도: [[35.07, 129.09], [34.8, 129.3], [34.62, 129.42]],
    목포흑산: [[34.555, 126.06], [34.68, 125.7], [34.68, 125.45]],
  };
  // 양식장: [위도, 경도, 종류]
  const FARMS = [
    [34.786, 128.456, 'oyster'], [34.925, 128.55, 'oyster'], [34.907, 128.29, 'oyster'], [34.72, 128.4, 'oyster'], [34.928, 128.461, 'oyster'],
    [34.85, 127.92, 'mussel'], [34.621, 127.617, 'mussel'], [34.471, 127.383, 'laver'],
    [34.27, 126.85, 'abalone'], [34.2, 126.7, 'abalone'],
    [34.37, 126.25, 'laver'], [34.85, 126.175, 'laver'], [34.38, 126.455, 'laver'],
  ];
  const FISHING = [[35.0, 128.9], [34.6, 128.6], [34.3, 127.8], [34.1, 126.5], [35.3, 126.2], [36.2, 126.3], [37.0, 126.3], [35.8, 129.6], [36.8, 129.6], [33.3, 126.9], [33.1, 126.3], [34.0, 127.3]];
  const SQUID = [[37.9, 128.9], [37.6, 129.3], [37.3, 129.5], [37.55, 130.7], [36.6, 129.6], [38.15, 128.75]];
  const WHALE_SPOTS = [
    [35.42, 129.68, '울산 앞바다'], [35.17, 129.5, '부산 기장 앞바다'], [36.05, 129.85, '포항 앞바다'],
    [37.38, 130.68, '울릉도 앞바다'], [37.0, 129.78, '울진 앞바다'],
  ];
  const DOLPHIN_SPOTS = [[33.25, 126.17, '제주 대정 앞바다'], [33.3, 126.14, '제주 모슬포 앞바다']];

  // 들어올 때마다 다른 바다
  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

  window.initSea = function (map) {
    const q = new URLSearchParams(location.search);
    const R = rng(Date.now() & 0xffffffff);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 시간에 따라 바다 빛: 새벽·낮·노을·밤
    const hour = q.has('hour') ? +q.get('hour') : new Date().getHours();
    const tod = hour >= 5 && hour < 7 ? 'dawn' : hour >= 7 && hour < 17 ? 'day' : hour >= 17 && hour < 19 ? 'dusk' : 'night';
    map.getContainer().classList.add('sea-' + tod);

    map.createPane('sea').style.zIndex = 250;
    L.imageOverlay(`data/sea.webp?v=${VER}`, BOUNDS, { pane: 'sea', interactive: false }).addTo(map);
    map.createPane('seafx').style.zIndex = 300;
    map.getPane('seafx').style.pointerEvents = 'none';

    const cv = L.DomUtil.create('canvas', 'sea-fx', map.getPane('seafx'));
    const g = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1;
    function size() {
      const s = map.getSize(); dpr = Math.min(1.5, window.devicePixelRatio || 1); // 배·물결은 작아서 1.5배면 충분 (휴대폰 부담 줄이기)
      W = s.x; H = s.y; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    }
    size();
    map.on('resize', size);
    let zooming = false;
    map.on('zoomstart', () => { zooming = true; cv.style.opacity = 0; });
    map.on('zoomend', () => { zooming = false; cv.style.opacity = 1; if (reduce) draw(performance.now()); });
    if (reduce) map.on('moveend', () => draw(performance.now()));

    // ---------- 배 ----------
    const segLen = (r) => r.slice(1).map((p, i) => Math.hypot(p[0] - r[i][0], p[1] - r[i][1]));
    const ferries = Object.entries(ROUTES)
      .filter(() => R() < 0.7)
      .map(([name, r]) => {
        const lens = segLen(r), total = lens.reduce((a, b) => a + b, 0);
        return { name, r, lens, total, period: total * 160000, phase: R(), color: ['#2340ff', '#ff5a3c', '#12a072', '#1b2b5a'][Math.floor(R() * 4)] };
      });
    function alongRoute(f, now) {
      // 왕복: 0→1→0, 항구에서 잠깐 쉰다
      let u = ((now / f.period + f.phase) % 1) * 2;
      const back = u > 1; if (back) u = 2 - u;
      u = Math.min(1, Math.max(0, (u - 0.04) / 0.92));
      let d = u * f.total, i = 0;
      while (i < f.lens.length - 1 && d > f.lens[i]) { d -= f.lens[i]; i++; }
      const a = f.r[i], b = f.r[i + 1], t = Math.min(1, d / f.lens[i]);
      const ll = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      return { ll, from: back ? b : a, to: back ? a : b, moving: u > 0 && u < 1 };
    }
    const fishers = [];
    FISHING.forEach(([la, ln]) => {
      const n = Math.floor(R() * 3);
      for (let k = 0; k < n; k++) fishers.push({ la: la + (R() - 0.5) * 0.12, ln: ln + (R() - 0.5) * 0.12, rad: 0.01 + R() * 0.025, w: 0.00004 + R() * 0.00006, ph: R() * 6.28, hull: ['#ff7a45', '#2d7ff9', '#f5c518', '#ffffff'][Math.floor(R() * 4)] });
    });
    const squids = [];
    if (tod === 'night') SQUID.forEach(([la, ln]) => {
      const n = 3 + Math.floor(R() * 5);
      for (let k = 0; k < n; k++) squids.push({ la: la + (R() - 0.5) * 0.35, ln: ln + (R() - 0.5) * 0.35, ph: R() * 6.28 });
    });

    function boat(x, y, ang, len, hull, cabin) {
      g.save(); g.translate(x, y); g.rotate(ang);
      const w = len * 0.38;
      g.fillStyle = 'rgba(10,40,80,0.25)';
      g.beginPath(); g.ellipse(1, 1.5, len * 0.55, w * 0.6, 0, 0, 6.29); g.fill();
      g.beginPath();
      g.moveTo(len / 2, 0);
      g.quadraticCurveTo(len * 0.2, -w / 2, -len * 0.1, -w / 2);
      g.lineTo(-len / 2, -w * 0.42); g.lineTo(-len / 2, w * 0.42); g.lineTo(-len * 0.1, w / 2);
      g.quadraticCurveTo(len * 0.2, w / 2, len / 2, 0);
      g.fillStyle = hull; g.fill();
      g.strokeStyle = 'rgba(20,30,60,0.35)'; g.lineWidth = 0.6; g.stroke();
      g.fillStyle = cabin; g.fillRect(-len * 0.3, -w * 0.26, len * 0.32, w * 0.52);
      g.restore();
    }
    function wake(x, y, ang, len, a) {
      g.save(); g.translate(x, y); g.rotate(ang);
      const L2 = len * 2.6;
      const gr = g.createLinearGradient(-len / 2, 0, -len / 2 - L2, 0);
      gr.addColorStop(0, `rgba(255,255,255,${0.75 * a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.strokeStyle = gr; g.lineCap = 'round';
      g.lineWidth = Math.max(1, len * 0.12);
      g.beginPath(); g.moveTo(-len * 0.45, -len * 0.12); g.lineTo(-len / 2 - L2, -L2 * 0.38);
      g.moveTo(-len * 0.45, len * 0.12); g.lineTo(-len / 2 - L2, L2 * 0.38); g.stroke();
      g.lineWidth = Math.max(1.2, len * 0.22);
      g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(-len / 2 - L2 * 0.8, 0); g.stroke();
      g.restore();
    }

    // ---------- 양식장 ----------
    const farms = FARMS.map(([la, ln, kind], i) => ({ la, ln, kind, rot: hash(i, 3) * Math.PI, w: 700 + hash(i, 5) * 700, h: 400 + hash(i, 7) * 400 }));
    function drawFarm(f, z, now) {
      const p = map.latLngToContainerPoint([f.la, f.ln]);
      const ppm = Math.pow(2, z) * 256 / (40075016 * Math.cos((f.la * Math.PI) / 180));
      const w = f.w * ppm, h = f.h * ppm;
      if (p.x < -w || p.y < -w || p.x > W + w || p.y > H + w) return;
      g.save(); g.translate(p.x, p.y); g.rotate(f.rot);
      const bob = (i) => Math.sin(now / 700 + i * 0.9) * 0.6;
      if (f.kind === 'oyster' || f.kind === 'mussel') {
        // 줄줄이 늘어선 흰 부표 (홍합은 검은 부표가 섞인다)
        const rows = 7, cols = Math.max(6, Math.round(w / 9));
        g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 0.8;
        for (let r = 0; r < rows; r++) {
          const y = -h / 2 + (h * r) / (rows - 1);
          g.beginPath(); g.moveTo(-w / 2, y); g.lineTo(w / 2, y); g.stroke();
          for (let c = 0; c < cols; c++) {
            const x = -w / 2 + (w * c) / (cols - 1);
            g.fillStyle = f.kind === 'mussel' && (c + r) % 3 === 0 ? '#2a2f3a' : '#ffffff';
            g.beginPath(); g.arc(x, y + bob(r * 7 + c), Math.max(1.1, Math.min(2.4, ppm * 9)), 0, 6.29); g.fill();
          }
        }
      } else if (f.kind === 'abalone') {
        // 네모 가두리가 바둑판처럼 + 주황 부표
        const nx = 6, ny = 4, cw = w / nx, ch = h / ny;
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
          const x = -w / 2 + i * cw, y = -h / 2 + j * ch + bob(i + j * 3);
          g.fillStyle = 'rgba(20,60,90,0.28)'; g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
          g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1; g.strokeRect(x + 1, y + 1, cw - 2, ch - 2);
          g.fillStyle = '#ff8a3d'; g.beginPath(); g.arc(x + 1, y + 1, Math.max(1, Math.min(2.2, ppm * 8)), 0, 6.29); g.fill();
        }
      } else {
        // 김 양식: 길게 늘어선 검은 김발과 말뚝
        const rows = 9;
        for (let r = 0; r < rows; r++) {
          const y = -h / 2 + (h * r) / (rows - 1) + bob(r) * 0.5;
          g.fillStyle = 'rgba(30,45,40,0.42)'; g.fillRect(-w / 2, y - Math.max(1, h / rows / 4), w, Math.max(2, h / rows / 2));
          g.fillStyle = 'rgba(255,255,255,0.6)';
          for (let c = 0; c <= 8; c++) { g.beginPath(); g.arc(-w / 2 + (w * c) / 8, y, 0.9, 0, 6.29); g.fill(); }
        }
      }
      g.restore();
    }

    // ---------- 물결 반짝임 ----------
    function glints(now, z) {
      const cell = 64, o = map.containerPointToLayerPoint([0, 0]);
      const x0 = Math.floor(o.x / cell), y0 = Math.floor(o.y / cell);
      const night = tod === 'night';
      for (let i = x0 - 1; i < x0 + W / cell + 1; i++) for (let j = y0 - 1; j < y0 + H / cell + 1; j++) {
        const h1 = hash(i * 1.3 + z * 17, j * 0.7);
        if (h1 > (night ? 0.12 : 0.38)) continue;
        const ph = (now / (2600 + h1 * 3000) + hash(j, i)) % 1;
        const a = Math.sin(ph * Math.PI) ** 2 * (night ? 0.35 : 0.55);
        const x = i * cell + hash(i, j * 2) * cell - o.x, y = j * cell + hash(i * 3, j) * cell - o.y;
        const len = 4 + h1 * 10;
        g.strokeStyle = night ? `rgba(220,230,255,${a})` : `rgba(255,255,255,${a})`;
        g.lineWidth = 1.2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x - len / 2, y); g.quadraticCurveTo(x, y - 2.2, x + len / 2, y); g.stroke();
      }
    }

    // ---------- 그리기 ----------
    function draw(now) {
      if (zooming) return;
      L.DomUtil.setPosition(cv, map.containerPointToLayerPoint([0, 0]));
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const z = map.getZoom();
      const s = Math.max(0.7, Math.min(1.5, Math.pow(2, (z - 8) * 0.45)));
      glints(now, z);
      if (z >= 9.5) farms.forEach((f) => drawFarm(f, z, now));
      const B = map.getBounds().pad(0.1);
      fishers.forEach((f) => {
        const t = now * f.w + f.ph;
        const la = f.la + Math.sin(t) * f.rad, ln = f.ln + Math.sin(t * 0.7) * f.rad * 1.3;
        if (!B.contains([la, ln])) return;
        const p = map.latLngToContainerPoint([la, ln]);
        const p2 = map.latLngToContainerPoint([f.la + Math.sin(t + 0.01) * f.rad, f.ln + Math.sin((t + 0.01) * 0.7) * f.rad * 1.3]);
        const ang = Math.atan2(p2.y - p.y, p2.x - p.x);
        wake(p.x, p.y, ang, 8 * s, 0.6); boat(p.x, p.y, ang, 8 * s, f.hull, '#fff');
      });
      squids.forEach((q2) => {
        const p = map.latLngToContainerPoint([q2.la, q2.ln]);
        if (p.x < -40 || p.y < -40 || p.x > W + 40 || p.y > H + 40) return;
        const r = (7 + Math.sin(now / 500 + q2.ph) * 1.2) * s;
        const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.4);
        gr.addColorStop(0, 'rgba(255,255,235,0.95)'); gr.addColorStop(0.25, 'rgba(255,240,170,0.55)'); gr.addColorStop(1, 'rgba(255,230,140,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r * 2.4, 0, 6.29); g.fill();
      });
      ferries.forEach((f) => {
        const { ll, from, to, moving } = alongRoute(f, Date.now());
        if (!B.contains(ll)) return;
        const p = map.latLngToContainerPoint(ll), a = map.latLngToContainerPoint(from), b = map.latLngToContainerPoint(to);
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        if (moving) wake(p.x, p.y, ang, 15 * s, 1);
        boat(p.x, p.y, ang, 15 * s, '#ffffff', f.color);
        if (tod === 'night') { g.fillStyle = 'rgba(255,240,180,0.9)'; g.beginPath(); g.arc(p.x, p.y, 1.6 * s, 0, 6.29); g.fill(); }
      });
    }
    let last = 0, covered = false;
    const box = map.getContainer();
    function loop(now) {
      requestAnimationFrame(loop);
      // 초당 15번이면 느린 배 움직임은 충분히 부드럽다. 지역 카드·창이 지도를 덮고 있으면 바다 전체가 멈춘다
      if (now - last < 66) return;
      last = now;
      const c = !!document.querySelector('#regionPop:not([hidden]), dialog[open], .join:not([hidden])');
      if (c !== covered) box.classList.toggle('sea-still', (covered = c));
      if (!c) draw(now);
    }
    if (reduce) draw(performance.now()); else requestAnimationFrame(loop);

    // ---------- 고래·돌고래 ----------
    const force = q.get('sea');
    const roll = R();
    const kind = force || (roll < 0.28 ? 'whale' : roll < 0.4 ? 'dolphin' : 'none');
    if (kind === 'whale' || kind === 'dolphin') {
      const spots = kind === 'whale' ? WHALE_SPOTS : DOLPHIN_SPOTS;
      const [la, ln, where] = spots[Math.floor(R() * spots.length)];
      const pos = [la, ln];
      const dir = R() * Math.PI * 2;
      const icon = L.divIcon({
        className: 'sea-critter',
        html: kind === 'whale' ? WHALE_SVG : DOLPHIN_SVG.repeat(3),
        iconSize: kind === 'whale' ? [64, 48] : [72, 40],
        iconAnchor: kind === 'whale' ? [32, 30] : [36, 26],
      });
      const mk = L.marker(pos, { icon, zIndexOffset: -500, keyboard: false, title: kind === 'whale' ? '고래' : '돌고래' }).addTo(map);
      const el = mk.getElement();
      el.classList.add(kind);
      if (kind === 'whale' ? Math.cos(dir) > 0 : Math.cos(dir) < 0) el.classList.add('flip');
      // 천천히 헤엄친다
      if (!reduce) {
        const t0 = Date.now();
        setInterval(() => {
          const k = (Date.now() - t0) / 1000;
          const u = Math.sin(k / 150) * 0.05; // 앞바다를 천천히 오간다
          mk.setLatLng([la + Math.sin(dir) * u, ln + Math.cos(dir) * u * 1.3]);
        }, 1000);
      }
      // 멀리 볼 때는 작게
      const fit = () => el.style.setProperty('--cs', Math.max(0.5, Math.min(1.25, 0.5 + (map.getZoom() - 6) * 0.15)));
      fit(); map.on('zoomend', fit);
      // 화면 밖에 있으면 움직임을 멈춰 둔다 (휴대폰 부담 줄이기)
      const away = () => el.classList.toggle('away', !map.getBounds().pad(0.1).contains(mk.getLatLng()));
      away(); map.on('moveend', away);
      let cheers = 0;
      mk.on('click', () => {
        cheers++;
        const words = kind === 'whale' ? ['와아!', '고래다!', '최고야', '안녕!', '대박'] : ['와아!', '돌고래다!', '귀여워', '안녕!'];
        for (let i = 0; i < 4; i++) {
          const b = document.createElement('span');
          b.className = 'cheer';
          b.textContent = i === 0 ? words[cheers % words.length] : '♥';
          b.style.setProperty('--dx', `${(Math.random() - 0.5) * 90}px`);
          b.style.animationDelay = `${i * 90}ms`;
          el.appendChild(b);
          setTimeout(() => b.remove(), 1600);
        }
      });
      const news = document.createElement('button');
      news.className = 'sea-news';
      news.innerHTML = `<span class="sn-ico">${kind === 'whale' ? WHALE_MINI : DOLPHIN_MINI}</span><span class="sn-t"><span><b>${where}</b>에 ${kind === 'whale' ? '고래가' : '돌고래 무리가'} 나타났어요</span><small>눌러서 보러 가기 ›</small></span>`;
      map.getContainer().parentElement.appendChild(news);
      news.onclick = () => { map.flyTo(mk.getLatLng(), 11, { duration: 1.4 }); news.remove(); };
      setTimeout(() => news.classList.add('out'), 9000);
      setTimeout(() => news.remove(), 9600);
    }
  };

  const WHALE_SVG = `<div class="cr"><svg viewBox="0 0 64 48" width="64" height="48">
    <g class="spout"><path d="M24 14c-3-6-9-7-11-4M24 14c1-7 5-10 9-8M24 14c-1-5 0-9 2-11" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></g>
    <ellipse class="ring" cx="30" cy="32" rx="28" ry="7" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="1.5"/>
    <clipPath id="seaWhaleClip"><rect x="-10" y="-20" width="90" height="55"/></clipPath><g clip-path="url(#seaWhaleClip)"><g class="body"><path d="M6 32c2-11 13-17 26-17 11 0 19 6 24 13l4-5c1 4 0 8-3 10l3 4c-4 0-7-1-9-3-6 2-14 3-22 3-10 0-18-1-23-5z" fill="#2f4f7a"/>
    <path d="M10 32c6 3 14 4 22 4 6 0 11-1 15-2" fill="none" stroke="#9fc0e0" stroke-width="2" stroke-linecap="round"/>
    <circle cx="15" cy="27" r="1.7" fill="#fff"/></g></g>
    <path d="M4 35c5 2 10 2 15 0s10-2 15 0 10 2 15 0 8-2 11-1" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.6" stroke-linecap="round"/>
  </svg></div>`;
  const DOLPHIN_SVG = `<div class="cr"><svg viewBox="0 0 24 16" width="24" height="16"><path d="M2 12c3-6 9-9 15-8l3-3 0 4c2 1 3 2 3 3l-3 0c-4-2-10 0-13 4z" fill="#5d7f99"/><circle cx="18" cy="6.6" r=".8" fill="#fff"/></svg></div>`;
  const WHALE_MINI = '<svg viewBox="0 0 24 16" width="22" height="15"><path d="M1 10c1-5 5-7 10-7 4 0 7 2 9 5l2-2c0 2 0 3-1 4l1 2c-2 0-3 0-4-1-2 1-5 1-8 1-4 0-7-1-9-2z" fill="#8fd0ff"/></svg>';
  const DOLPHIN_MINI = '<svg viewBox="0 0 24 16" width="22" height="15"><path d="M2 12c3-6 9-9 15-8l3-3 0 4c2 1 3 2 3 3l-3 0c-4-2-10 0-13 4z" fill="#8fd0ff"/></svg>';
})();
