// 지역 특산품 캐릭터 (지역 카드 배경과 특산품 줄에 쓴다)
// 그림은 여기(ART), 지역별 특산품 자료는 data/specialty.js (window.SPECIALTY_DATA)
// 근거: 지리적표시 등록 품목, 시군구청 특산물 안내, 공공기관·언론 자료 (지역마다 src에 적어 둠)
(function () {
  const INK = '#2b2320';
  const face = (x, y, o = {}) => {
    const c = o.ink || INK, gap = o.gap || 6, r = o.r || 1.9;
    return `<circle cx="${x - gap}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x + gap}" cy="${y}" r="${r}" fill="${c}"/>` +
      `<path d="M${x - 2.4} ${y + 3}q2.4 2.4 4.8 0" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>` +
      (o.cheek === false ? '' : `<ellipse cx="${x - gap - 4}" cy="${y + 3.4}" rx="2.6" ry="1.6" fill="#ff7b7b" opacity=".45"/><ellipse cx="${x + gap + 4}" cy="${y + 3.4}" rx="2.6" ry="1.6" fill="#ff7b7b" opacity=".45"/>`);
  };
  const svg = (inner, defs = '') => `<svg viewBox="0 0 64 64" aria-hidden="true">${defs ? `<defs>${defs}</defs>` : ''}${inner}</svg>`;
  const leaf = (x, y, rot = 0, c = '#3fae5a') => `<path d="M0 0c4-7 12-8 17-5-3 6-11 8-17 5z" fill="${c}" transform="translate(${x} ${y}) rotate(${rot})"/>`;
  const stem = (x, y, h = 4) => `<path d="M${x} ${y}v-${h}" stroke="#6b4a2b" stroke-width="3" stroke-linecap="round"/>`;
  const shine = (x, y, rx = 5, ry = 3, c = '#fff', o = 0.45, rot = -30) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${o}" transform="rotate(${rot} ${x} ${y})"/>`;
  const dots = (pts, c, r = 1, o = 0.6) => `<g fill="${c}" opacity="${o}">${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
  // 둥근 과일 틀
  const roundFruit = (c, hi, o = {}) => svg(`
    <circle cx="32" cy="${o.cy || 37}" r="${o.r || 21}" fill="${c}"/>
    ${shine(23, (o.cy || 37) - 9, 6, 3.6, hi, 0.75)}
    ${o.extra || ''}
    ${o.noStem ? '' : stem(32, (o.cy || 37) - (o.r || 21) + 1)}
    ${o.noLeaf ? '' : leaf(33, (o.cy || 37) - (o.r || 21) - 2, 0, o.leaf || '#3fae5a')}
    ${face(32, (o.cy || 37) + 2, o.face || {})}`);
  // 물고기 틀 (머리가 왼쪽)
  const fishArt = (body, belly, fin, o = {}) => svg(`
    <path d="M26 21l8-9 7 10z" fill="${fin}"/>
    <path d="M6 34c5-12 22-17 37-11l13-8v30l-13-8C28 43 11 42 6 34z" fill="${body}"/>
    <path d="M9 37c10 6 23 7 33 2" stroke="${belly}" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${o.extra || ''}
    <circle cx="14" cy="30" r="2.2" fill="${INK}"/>
    <path d="M8 35q2.2 1.8 4.4 0" stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <ellipse cx="15" cy="35.5" rx="2.4" ry="1.4" fill="#ff7b7b" opacity=".5"/>`);
  // 그릇 틀
  const bowl = (c, top, o = {}) => svg(`
    ${o.steam ? '<path d="M24 12c-3-3 3-5 0-8M32 12c-3-3 3-5 0-8M40 12c-3-3 3-5 0-8" stroke="#c9c0b2" stroke-width="2" fill="none" stroke-linecap="round"/>' : ''}
    ${top}
    <path d="M8 32h48c0 13-10 22-24 22S8 45 8 32z" fill="${c}"/>
    <path d="M8 32h48" stroke="rgba(0,0,0,.12)" stroke-width="2"/>
    <rect x="24" y="54" width="16" height="4" rx="2" fill="${c}" opacity=".8"/>
    ${face(32, 42, o.face || {})}`);

  const ART = {
    // ---------- 과일 ----------
    tangerine: roundFruit('#ff9b21', '#ffc46a', { extra: dots([[40, 26], [46, 36], [20, 44], [42, 49]], '#f08a10', 1, 0.5) }),
    hallabong: svg(`
      <ellipse cx="32" cy="20" rx="8.5" ry="7" fill="#ff8a1c"/>
      <circle cx="32" cy="40" r="20" fill="#ff8a1c"/>
      ${shine(23, 32, 5, 3, '#ffbf66', 0.7)}
      ${stem(32, 14)}
      <path d="M31 11c-4-6-11-7-15-4 3 5 10 7 15 4z" fill="#3fae5a"/>
      ${face(32, 42)}`),
    apple: svg(`
      <path d="M32 19c-7-5-21-3-21 13 0 13 9 23 21 23s21-10 21-23c0-16-14-18-21-13z" fill="#ff5a5f"/>
      ${shine(21, 28, 5, 3, '#ffb0b0', 0.8)}
      ${stem(32, 20, 7)}
      ${leaf(33, 15, -10)}
      ${face(32, 38)}`),
    pear: svg(`
      <path d="M32 13c-6 0-7 6-7 10 0 4-10 8-10 19 0 10 8 15 17 15s17-5 17-15c0-11-10-15-10-19 0-4-1-10-7-10z" fill="#e7bf5c"/>
      ${dots([[26, 32], [38, 36], [24, 46], [40, 48], [33, 26]], '#b88a2a', 0.9, 0.5)}
      ${shine(24, 37, 4, 2.6, '#fff3c4', 0.8)}
      ${stem(32, 14, 5)}${leaf(33, 11, -8)}
      ${face(32, 42)}`),
    peach: svg(`
      <circle cx="32" cy="37" r="21" fill="#ffb4a2"/>
      <path d="M32 16c-6 8-6 30 0 42" stroke="#f08a7a" stroke-width="2" fill="none" opacity=".6"/>
      <circle cx="40" cy="30" r="12" fill="#ff8a8a" opacity=".45"/>
      ${shine(22, 28, 5, 3, '#fff', 0.5)}
      ${leaf(33, 15, -15)}${leaf(31, 16, 200, '#58c26f')}
      ${face(30, 40)}`),
    grape: svg(`
      ${stem(32, 12, 6)}${leaf(33, 9, -5)}
      <g fill="#8b5cc4">
        <circle cx="22" cy="20" r="7"/><circle cx="32" cy="18" r="7"/><circle cx="42" cy="20" r="7"/>
        <circle cx="17" cy="31" r="7"/><circle cx="27" cy="30" r="7"/><circle cx="37" cy="30" r="7"/><circle cx="47" cy="31" r="7"/>
        <circle cx="22" cy="42" r="7"/><circle cx="32" cy="41" r="7"/><circle cx="42" cy="42" r="7"/>
        <circle cx="27" cy="52" r="7"/><circle cx="37" cy="52" r="7"/>
      </g>
      ${dots([[20, 17], [30, 15], [15, 28], [25, 27], [20, 39]], '#c9a6f0', 1.6, 0.7)}
      ${face(32, 33, { ink: '#2b1a40' })}`),
    strawberry: svg(`
      <path d="M32 58C20 50 10 38 12 27c1-7 8-10 20-10s19 3 20 10c2 11-8 23-20 31z" fill="#ff4d5e"/>
      ${dots([[22, 30], [32, 27], [42, 30], [26, 40], [38, 40], [32, 49], [18, 37], [46, 37]], '#ffe28a', 1.1, 0.95)}
      <path d="M20 19l6 4 6-7 6 7 6-4-3 8H23z" fill="#3fae5a"/>
      ${face(32, 34)}`),
    persimmon: svg(`
      <ellipse cx="32" cy="38" rx="23" ry="18" fill="#ff8c2b"/>
      ${shine(21, 31, 6, 3, '#ffc27a', 0.8)}
      <path d="M32 22l-9-3 5 6-8 3h9zM32 22l9-3-5 6 8 3h-9z" fill="#2f7a3b"/>
      ${stem(32, 21, 4)}
      ${face(32, 41)}`),
    dried_persimmon: svg(`
      <path d="M32 6v10" stroke="#a9876a" stroke-width="1.6"/>
      <ellipse cx="32" cy="38" rx="20" ry="19" fill="#c45f24"/>
      <path d="M15 34c5 6 29 6 34 0" stroke="#a8481a" stroke-width="1.6" fill="none" opacity=".6"/>
      ${dots([[22, 28], [40, 27], [26, 47], [42, 46], [34, 24], [18, 40], [47, 38]], '#fff4e8', 1.2, 0.85)}
      <path d="M32 20l-7-3 4 5-6 2h7zM32 20l7-3-4 5 6 2h-7z" fill="#5b4a2a"/>
      ${face(32, 39)}`),
    citron: roundFruit('#ffd23f', '#fff1a8', { extra: dots([[24, 30], [40, 28], [44, 40], [20, 44], [30, 50], [40, 50], [28, 24]], '#e8b400', 1.2, 0.55) }),
    plum: roundFruit('#9ccc54', '#dff5b0', { r: 19, cy: 38, extra: '<path d="M32 20c-4 7-4 28 0 36" stroke="#7aa83a" stroke-width="1.8" fill="none" opacity=".6"/>' }),
    watermelon: svg(`
      <circle cx="32" cy="36" r="22" fill="#3aa856"/>
      <g stroke="#1f6b33" stroke-width="3" fill="none" stroke-linejoin="round">
        <path d="M20 16l-3 6 3 6-3 6 3 6-3 6 3 6"/><path d="M32 14l-3 6 3 6-3 6 3 6-3 6 3 6 -3 6"/><path d="M44 16l-3 6 3 6-3 6 3 6-3 6 3 6"/>
      </g>
      ${shine(22, 26, 5, 3, '#c8f5d0', 0.6)}
      ${stem(32, 15, 4)}
      ${face(32, 39, { ink: '#10331a' })}`),
    korean_melon: svg(`
      <ellipse cx="32" cy="37" rx="24" ry="18" fill="#ffd21f"/>
      <g stroke="#fffbe0" stroke-width="2.6" fill="none" opacity=".95">
        <path d="M16 24c-4 8-4 18 0 26"/><path d="M24 20c-3 10-3 24 0 34"/><path d="M40 20c3 10 3 24 0 34"/><path d="M48 24c4 8 4 18 0 26"/>
      </g>
      ${stem(32, 20, 4)}${leaf(33, 17, -10)}
      ${face(32, 39)}`),
    blueberry: svg(`
      <circle cx="22" cy="40" r="13" fill="#4f5bd5"/><circle cx="43" cy="42" r="12" fill="#3f49b8"/><circle cx="32" cy="27" r="14" fill="#5b67e0"/>
      <path d="M28 15l4 3 4-3-1 5h-6z" fill="#2a2f78"/>
      ${shine(26, 21, 4, 2.4, '#c4caff', 0.7)}
      ${face(32, 29, { ink: '#141a4a', gap: 5 })}`),
    omija: svg(`
      <path d="M32 6c0 8-2 14-6 20M32 6c2 10 6 16 10 22M32 6v18" stroke="#6b4a2b" stroke-width="2" fill="none"/>
      ${leaf(33, 8, -20)}
      <g fill="#e2263f">
        <circle cx="24" cy="30" r="6"/><circle cx="35" cy="28" r="6"/><circle cx="44" cy="34" r="6"/><circle cx="20" cy="41" r="6"/>
        <circle cx="31" cy="39" r="7"/><circle cx="42" cy="45" r="6"/><circle cx="26" cy="51" r="6"/><circle cx="36" cy="53" r="5.5"/>
      </g>
      ${dots([[22, 28], [33, 26], [29, 37]], '#ffb3bd', 1.5, 0.8)}
      ${face(31, 41, { gap: 4, r: 1.6, cheek: false })}`),
    jujube: svg(`
      <ellipse cx="32" cy="36" rx="17" ry="21" fill="#b8322b"/>
      <ellipse cx="38" cy="42" rx="9" ry="12" fill="#d8a14a" opacity=".55"/>
      ${shine(25, 25, 4, 2.6, '#ff9c8c', 0.7)}
      ${stem(32, 16, 5)}${leaf(33, 12, -10)}
      ${face(32, 37)}`),
    chestnut: svg(`
      <path d="M32 9c10 8 22 18 22 30 0 10-10 17-22 17S10 49 10 39C10 27 22 17 32 9z" fill="#8a4a23"/>
      <path d="M11 42c6 4 14 6 21 6s15-2 21-6c-1 9-10 14-21 14S12 51 11 42z" fill="#e2c08d"/>
      ${shine(24, 24, 5, 2.6, '#c98656', 0.8)}
      ${face(32, 34, { ink: '#fff', cheek: false })}`),
    walnut: svg(`
      <ellipse cx="32" cy="35" rx="21" ry="20" fill="#c9995f"/>
      <path d="M32 15v40" stroke="#9c6c37" stroke-width="2"/>
      <g stroke="#a87840" stroke-width="1.6" fill="none" opacity=".8">
        <path d="M18 24c4 2 2 6 6 8s0 6 4 8"/><path d="M46 24c-4 2-2 6-6 8s0 6-4 8"/><path d="M16 40c3 1 4 5 8 5"/><path d="M48 40c-3 1-4 5-8 5"/>
      </g>
      ${face(32, 36)}`),
    pine_nut: svg(`
      <path d="M32 8c11 4 18 14 18 26 0 13-8 22-18 22S14 47 14 34C14 22 21 12 32 8z" fill="#9a5b2e"/>
      <g fill="#c8844a">
        <path d="M22 22l5 4-6 2zM32 18l5 4-5 3-5-3zM42 22l-5 4 6 2z"/><path d="M18 33l5 4-5 3zM46 33l-5 4 5 3z"/><path d="M24 46l5 3-5 3zM40 46l-5 3 5 3z"/>
      </g>
      ${face(32, 35, { ink: '#fff', cheek: false })}`),
    fig: svg(`
      <path d="M32 11c-4 0-5 4-5 7-9 4-15 12-15 22 0 10 9 16 20 16s20-6 20-16c0-10-6-18-15-22 0-3-1-7-5-7z" fill="#8a4c8f"/>
      ${shine(24, 30, 5, 3, '#c79ad0', 0.7)}
      ${leaf(33, 11, -15, '#5aa04a')}
      ${face(32, 40, { ink: '#fff' })}`),
    kiwi: svg(`
      <circle cx="32" cy="34" r="22" fill="#8a6a43"/>
      <circle cx="32" cy="34" r="18" fill="#9cd34a"/>
      <circle cx="32" cy="34" r="7" fill="#f2f7cf"/>
      ${dots([[32, 23], [41, 27], [43, 36], [38, 44], [26, 44], [21, 36], [23, 27]], '#2b2320', 1.1, 0.85)}
      ${face(32, 34, { gap: 3.4, r: 1.3, cheek: false })}`),
    tomato: roundFruit('#ff4a3d', '#ffb0a0', { noStem: true, noLeaf: true, extra: '<path d="M32 18l-8-2 5 5-6 4 8-1 1 6 1-6 8 1-6-4 5-5z" fill="#3fae5a"/>' }),

    // ---------- 채소 ----------
    carrot: svg(`
      <path d="M30 18c-5-7-4-12 0-15 3 5 3 10 0 15z" fill="#3fae5a"/>
      <path d="M32 19c2-8 8-11 13-10-1 6-7 10-13 10z" fill="#58c26f"/>
      <path d="M30 19c-4-6-10-7-14-5 2 5 8 7 14 5z" fill="#58c26f"/>
      <path d="M19 22c9-5 20-4 26 2L35 57c-2 4-6 4-7 0z" fill="#ff8a2a"/>
      <path d="M24 34h5M30 44h4M37 30h4" stroke="#e46e12" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
      ${face(32, 30, { gap: 5 })}`),
    potato: svg(`
      <path d="M12 34c0-14 11-23 23-21 13 2 18 12 16 23s-11 19-23 17S12 46 12 34z" fill="#d9b074"/>
      ${shine(22, 24, 5, 2.6, '#ebcc95', 0.8, -25)}
      ${dots([[42, 26], [20, 44], [44, 44]], '#b88a4c', 1.3, 0.6)}
      ${face(32, 35)}`),
    sweet_potato: svg(`
      <path d="M8 38c4-14 18-22 32-20 10 1 16 7 16 13 0 9-12 17-26 19-12 2-20-2-22-12z" fill="#b8456f" transform="rotate(-12 32 36)"/>
      <path d="M54 26l6-6" stroke="#7a4a3a" stroke-width="2" stroke-linecap="round"/>
      ${shine(22, 29, 6, 2.6, '#e08aa8', 0.7, -20)}
      ${face(31, 37)}`),
    garlic: svg(`
      <path d="M32 6c2 4 2 8 0 12" stroke="#7fbf5a" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M32 16c-12 4-20 14-20 24 0 10 9 16 20 16s20-6 20-16c0-10-8-20-20-24z" fill="#fbf6ee"/>
      <g stroke="#e6dcc9" stroke-width="1.6" fill="none"><path d="M32 17c-6 8-8 22-4 38"/><path d="M32 17c6 8 8 22 4 38"/><path d="M28 18c-10 6-14 18-10 34"/><path d="M36 18c10 6 14 18 10 34"/></g>
      <path d="M22 55c3 3 17 3 20 0" stroke="#d8c9b0" stroke-width="1.6" fill="none"/>
      ${face(32, 38)}`),
    onion: svg(`
      <path d="M32 4c-1 6-1 10 0 14M28 6c1 5 2 9 4 12M36 6c-1 5-2 9-4 12" stroke="#6fbf4f" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M32 16c-13 4-21 13-21 24 0 10 9 16 21 16s21-6 21-16c0-11-8-20-21-24z" fill="#d98a3c"/>
      <g stroke="#b9692a" stroke-width="1.4" fill="none" opacity=".7"><path d="M32 17c-8 8-10 24-3 38"/><path d="M32 17c8 8 10 24 3 38"/></g>
      ${shine(22, 30, 4, 2.4, '#f6c27e', 0.8)}
      ${face(32, 38)}`),
    chili: svg(`
      <path d="M44 12c-4 0-7 3-7 7" stroke="#2f8a3f" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M35 17c6-2 12 2 11 9-2 16-14 28-34 33 12-9 16-18 15-30 0-6 3-10 8-12z" fill="#e8312b"/>
      <path d="M33 16c3-2 9-2 12 2l-3 3c-3-2-6-2-9 0z" fill="#3fae5a"/>
      ${shine(38, 25, 3, 1.6, '#ff9b8f', 0.8, 60)}
      ${face(34, 32, { gap: 4, r: 1.6 })}`),
    corn: svg(`
      <path d="M32 10c9 0 13 10 13 24s-6 22-13 22-13-8-13-22 4-24 13-24z" fill="#ffcf33"/>
      <g fill="#f0b000" opacity=".55">${[18, 24, 30, 36, 42, 48].map((y) => `<rect x="22" y="${y}" width="20" height="1.3"/>`).join('')}<rect x="27" y="12" width="1.3" height="42"/><rect x="36" y="12" width="1.3" height="42"/></g>
      <path d="M32 58c-8-2-15-10-16-26 6 6 10 14 16 26z" fill="#6cc04a"/><path d="M32 58c8-2 15-10 16-26-6 6-10 14-16 26z" fill="#4fae3d"/>
      ${face(32, 30, { gap: 5 })}`),
    cabbage: svg(`
      <path d="M32 8c10 0 16 6 16 16v22c0 7-7 12-16 12s-16-5-16-12V24C16 14 22 8 32 8z" fill="#f3f7e4"/>
      <path d="M32 8c10 0 16 6 16 16v10c-6-4-12-4-16 0-4-4-10-4-16 0V24C16 14 22 8 32 8z" fill="#7cc35a"/>
      <path d="M32 12v44M24 16c2 10 4 20 8 26M40 16c-2 10-4 20-8 26" stroke="#d6e6b8" stroke-width="1.4" fill="none"/>
      ${face(32, 44)}`),
    radish: svg(`
      <path d="M28 18c-6-6-6-12-2-15 4 4 4 10 2 15zM36 18c6-6 6-12 2-15-4 4-4 10-2 15zM32 17c0-6 0-11 0-14" stroke="none" fill="#4fae3d"/>
      <path d="M32 14v5" stroke="#4fae3d" stroke-width="4"/>
      <path d="M20 24c0-4 5-6 12-6s12 2 12 6c0 14-4 28-12 36-8-8-12-22-12-36z" fill="#fbfbf4"/>
      <path d="M20 24c0-4 5-6 12-6s12 2 12 6c0 3 0 5-1 7-6-3-16-3-22 0-1-2-1-4-1-7z" fill="#b9e08f"/>
      ${face(32, 36, { gap: 5 })}`),
    ginseng: svg(`
      <path d="M32 18V8" stroke="#3fae5a" stroke-width="2"/>
      ${leaf(32, 9, -40)}${leaf(32, 9, -150)}${leaf(32, 9, -95, '#58c26f')}
      <circle cx="32" cy="5" r="2.6" fill="#e8312b"/>
      <path d="M26 18c0-2 2-3 6-3s6 1 6 3c2 8 3 16 1 22l4 14c0 2-2 2-3 0l-4-10-2 12c-1 2-3 2-3 0l-1-12-4 10c-1 2-3 2-3 0l4-14c-3-6-3-14-1-22z" fill="#ead2a3"/>
      <path d="M26 30l-9 4M38 30l9 4" stroke="#ead2a3" stroke-width="3" stroke-linecap="round"/>
      ${face(32, 25, { gap: 3.6, r: 1.4 })}`),
    shiitake: svg(`
      <path d="M8 32c0-13 11-21 24-21s24 8 24 21c0 3-3 5-6 5H14c-3 0-6-2-6-5z" fill="#8a5a36"/>
      ${dots([[20, 22], [32, 18], [44, 22], [26, 28], [39, 28]], '#f1dcc2', 1.6, 0.85)}
      <path d="M24 37h16l-2 17c0 3-3 4-6 4s-6-1-6-4z" fill="#f4ead8"/>
      ${face(32, 45, { gap: 4, r: 1.6 })}`),
    pine_mushroom: svg(`
      <path d="M18 22c0-8 6-12 14-12s14 4 14 12c0 3-3 4-6 4H24c-3 0-6-1-6-4z" fill="#9a6b45"/>
      <path d="M25 25h14c1 10 2 20 0 30-1 3-4 4-7 4s-6-1-7-4c-2-10-1-20 0-30z" fill="#f4ead8"/>
      <path d="M28 34c2 1 6 1 8 0M27 46c3 1 7 1 10 0" stroke="#e2d2b6" stroke-width="1.4" fill="none"/>
      ${face(32, 38, { gap: 4, r: 1.6 })}`),
    bamboo: svg(`
      <rect x="18" y="8" width="12" height="52" rx="5" fill="#5fb85a"/><rect x="34" y="14" width="12" height="46" rx="5" fill="#4aa64a"/>
      <g fill="#3a8a3d"><rect x="17" y="24" width="14" height="3" rx="1.5"/><rect x="17" y="42" width="14" height="3" rx="1.5"/><rect x="33" y="30" width="14" height="3" rx="1.5"/><rect x="33" y="48" width="14" height="3" rx="1.5"/></g>
      ${leaf(44, 16, -40, '#7ccf6a')}${leaf(20, 10, 200, '#7ccf6a')}
      ${face(24, 34, { gap: 3, r: 1.4, cheek: false })}`),
    greens: svg(`
      <path d="M32 56c-10-6-18-20-16-38 6 6 12 18 16 38z" fill="#5fb85a"/>
      <path d="M32 56c10-6 18-20 16-38-6 6-12 18-16 38z" fill="#4aa64a"/>
      <path d="M32 56c-4-12-4-30 0-46 4 16 4 34 0 46z" fill="#7ccf6a"/>
      <rect x="25" y="44" width="14" height="6" rx="3" fill="#d9a066"/>
      ${face(32, 34, { gap: 4, r: 1.6 })}`),
    lotus: svg(`
      <path d="M32 54c-8 0-14-6-14-12 4 2 9 3 14 3s10-1 14-3c0 6-6 12-14 12z" fill="#3fae5a"/>
      <path d="M32 46c-7-6-9-18-0-30 9 12 7 24 0 30z" fill="#ff9cbc"/>
      <path d="M30 46c-10-2-17-10-16-22 9 4 15 12 16 22zM34 46c10-2 17-10 16-22-9 4-15 12-16 22z" fill="#ffb8cf"/>
      ${face(32, 36, { gap: 3.4, r: 1.5, cheek: false })}`),
    yam: svg(`
      <path d="M36 8c-3 0-5 3-6 8-3 12-10 22-12 32-1 6 2 9 6 9 5 0 8-4 10-10 3-10 8-20 8-30 0-5-2-9-6-9z" fill="#a9774a"/>
      ${dots([[30, 22], [26, 34], [33, 30], [24, 46], [30, 44]], '#7d532d', 1.1, 0.6)}
      ${leaf(36, 9, -40)}
      ${face(30, 34, { gap: 4, r: 1.6, ink: '#fff', cheek: false })}`),

    // ---------- 곡물·가공 ----------
    rice: bowl('#5b7fd6', '<path d="M10 33c2-12 11-18 22-18s20 6 22 18z" fill="#fffaf0"/>' + dots([[20, 26], [28, 21], [36, 22], [44, 27], [32, 28]], '#e9dfcb', 1.2, 0.9), { steam: true }),
    rice_cake: svg(`
      <path d="M8 46c0-10 10-16 22-16 0 10-8 18-22 16z" fill="#f7c4d4"/>
      <path d="M22 40c0-12 10-20 24-20 0 12-10 22-24 20z" fill="#bfe3b4"/>
      <path d="M18 52c2-10 14-16 28-14-2 10-14 18-28 14z" fill="#fff6e6"/>
      ${dots([[40, 28], [16, 42]], '#fff', 1.4, 0.8)}
      ${face(32, 45, { gap: 4, r: 1.6 })}`),
    tofu: svg(`
      <path d="M22 12c-3-3 3-5 0-8M32 12c-3-3 3-5 0-8M42 12c-3-3 3-5 0-8" stroke="#c9c0b2" stroke-width="2" fill="none" stroke-linecap="round"/>
      <rect x="9" y="19" width="46" height="38" rx="9" fill="#e9e1d0"/>
      <rect x="9" y="17" width="46" height="35" rx="9" fill="#fffaf0"/>
      <ellipse cx="20" cy="24" rx="5" ry="2" fill="#fff"/>
      ${face(32, 36)}`),
    makgeolli: svg(`
      <path d="M26 8h12v6c0 2 2 3 3 5 5 4 9 11 9 20 0 11-8 18-18 18s-18-7-18-18c0-9 4-16 9-20 1-2 3-3 3-5z" fill="#f6f1e4"/>
      <rect x="25" y="5" width="14" height="5" rx="2" fill="#6b8f5a"/>
      <path d="M15 36h34" stroke="#5b7fd6" stroke-width="3"/><path d="M17 44h30" stroke="#5b7fd6" stroke-width="1.6" opacity=".6"/>
      ${face(32, 28)}`),
    jang: svg(`
      <ellipse cx="32" cy="12" rx="13" ry="4" fill="#6b4126"/>
      <path d="M19 14h26c6 4 10 12 10 20 0 13-10 22-23 22S9 47 9 34c0-8 4-16 10-20z" fill="#8a4a23"/>
      <path d="M12 28c8 3 32 3 40 0" stroke="#b96d3a" stroke-width="2" fill="none"/>
      ${shine(20, 36, 4, 6, '#c98656', 0.6, 0)}
      ${face(32, 40, { ink: '#fff', cheek: false })}`),
    honey: svg(`
      <rect x="18" y="10" width="28" height="7" rx="3" fill="#c98a2a"/>
      <path d="M16 18h32c2 0 4 2 4 4v26c0 6-5 10-11 10H23c-6 0-11-4-11-10V22c0-2 2-4 4-4z" fill="#ffc233"/>
      <path d="M16 20c4 0 4 6 8 6s4-6 8-6 4 8 8 8 4-8 8-8" stroke="#ffe08a" stroke-width="3" fill="none"/>
      <g transform="translate(46 8)"><ellipse cx="0" cy="0" rx="5" ry="4" fill="#ffd23f"/><path d="M-2-4v8M2-4v8" stroke="#2b2320" stroke-width="1.4"/><ellipse cx="-1" cy="-5" rx="3" ry="2" fill="#dff1ff" opacity=".9"/></g>
      ${face(32, 40)}`),
    hangwa: svg(`
      <rect x="8" y="30" width="44" height="22" rx="11" fill="#ffd9de" transform="rotate(-6 30 41)"/>
      <rect x="12" y="18" width="44" height="24" rx="12" fill="#fffaf2"/>
      ${dots([[20, 24], [27, 21], [46, 23], [51, 31], [17, 34], [40, 38]], '#f1e6d4', 1.5, 1)}
      ${face(34, 30)}`),
    coffee: svg(`
      <path d="M24 16c-3-4 3-6 0-10M34 16c-3-4 3-6 0-10" stroke="#c9b8a6" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M45 28c9-1 10 13 0 13" stroke="#e8dfcf" stroke-width="4.5" fill="none"/>
      <path d="M12 22h36v16c0 11-8 18-18 18s-18-7-18-18z" fill="#fff" stroke="#e8dfcf" stroke-width="2"/>
      <ellipse cx="30" cy="22" rx="18" ry="4.5" fill="#6b4126"/>
      <path d="M30 24.5c-2-2.4-5 .2-2.4 1.8L30 27.6l2.4-1.3c2.6-1.6-.4-4.2-2.4-1.8z" fill="#f3e2c8"/>
      ${face(30, 38)}`),
    green_tea: svg(`
      <path d="M26 14c-3-4 3-6 0-10M36 14c-3-4 3-6 0-10" stroke="#b9d8a8" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M10 24h44c0 16-9 30-22 30S10 40 10 24z" fill="#f4f0e4"/>
      <ellipse cx="32" cy="24" rx="22" ry="5" fill="#8fc65a"/>
      ${leaf(40, 20, -30, '#3f9a4a')}
      ${face(32, 37)}`),
    noodle: bowl('#e85d4a', '<path d="M12 33c2-8 10-13 20-13s18 5 20 13z" fill="#fff4dc"/><g stroke="#f0d79c" stroke-width="1.6" fill="none"><path d="M16 30c4-6 8-6 12 0s8 6 12 0 6-6 8-2"/><path d="M18 26c4-5 8-5 12 0s8 5 12 0"/></g><path d="M40 4l-6 28M48 6l-10 26" stroke="#a9763f" stroke-width="2.4" stroke-linecap="round"/>', {}),
    dumpling: svg(`
      <path d="M8 40c0-14 11-24 24-24s24 10 24 24c0 6-10 10-24 10S8 46 8 40z" fill="#fbf4e6"/>
      <path d="M14 26c2 4 4 4 6 0 2 4 4 4 6 0 2 4 4 4 6 0 2 4 4 4 6 0 2 4 4 4 6 0 2 4 3 4 4 1" stroke="#e8dcc4" stroke-width="2" fill="none" stroke-linecap="round"/>
      ${face(32, 39)}`),
    bread: svg(`
      <path d="M8 40c0-14 11-24 24-24s24 10 24 24c0 8-10 12-24 12S8 48 8 40z" fill="#d98c3a"/>
      <path d="M12 38c0-10 9-18 20-18s20 8 20 18" fill="#e8a457"/>
      ${dots([[22, 24], [30, 21], [40, 24], [26, 29], [36, 28]], '#fff6dc', 1, 0.95)}
      ${face(32, 40, { ink: '#3a1f0a' })}`),
    fishcake: svg(`
      <path d="M32 4v56" stroke="#c99a5c" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M20 12c8 0 16 2 24 0v8c-8 2-16 0-24 0zM16 24c10 0 22 2 32 0v8c-10 2-22 0-32 0zM20 36c8 0 16 2 24 0v8c-8 2-16 0-24 0z" fill="#f0c27a"/>
      <path d="M20 16c8 0 16 2 24 0M16 28c10 0 22 2 32 0M20 40c8 0 16 2 24 0" stroke="#e0a85a" stroke-width="1.4" fill="none"/>
      ${face(32, 27, { gap: 5, r: 1.6 })}`),
    cheese: svg(`
      <path d="M8 26l40-14 8 14v24c0 2-2 4-4 4H12c-2 0-4-2-4-4z" fill="#ffd54a"/>
      <path d="M8 26l40-14 8 14z" fill="#ffe589"/>
      <circle cx="44" cy="40" r="4" fill="#f2b81f"/><circle cx="16" cy="46" r="3" fill="#f2b81f"/><circle cx="50" cy="30" r="2" fill="#f2b81f"/>
      ${face(28, 38)}`),
    buckwheat: svg(`
      <g stroke="#7fbf5a" stroke-width="2" fill="none"><path d="M32 60V24M32 40c-6-4-10-10-12-18M32 36c6-4 10-10 12-18"/></g>
      <g fill="#fff">${[[32, 20], [27, 16], [37, 16], [32, 12], [18, 20], [22, 16], [14, 16], [44, 18], [48, 14], [40, 14]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4"/>`).join('')}</g>
      ${dots([[32, 20], [18, 20], [44, 18]], '#ffb3c8', 1.2, 0.9)}
      <path d="M24 46l8-8 8 8-8 10z" fill="#8a6a4a"/>
      ${face(32, 47, { gap: 3, r: 1.2, ink: '#fff', cheek: false })}`),
    sesame: svg(`
      <rect x="27" y="6" width="10" height="6" rx="2" fill="#c98a2a"/>
      <path d="M28 12h8v6c6 3 10 9 10 16v16c0 4-3 7-7 7H25c-4 0-7-3-7-7V34c0-7 4-13 10-16z" fill="#e9b949"/>
      <path d="M18 36h28" stroke="#d8a133" stroke-width="2"/>
      <path d="M50 44c-2 3-2 6 0 7s4-1 3-4z" fill="#f4c94f"/>
      ${face(32, 44)}`),
    salt: svg(`
      <path d="M8 46c4-14 14-24 24-24s20 10 24 24z" fill="#fbfdff"/>
      <g fill="#dfe9f5"><path d="M22 38l4-4 4 4-4 4z"/><path d="M36 32l3-3 3 3-3 3z"/><path d="M40 42l3-3 3 3-3 3z"/></g>
      <path d="M6 46h52v4c0 4-4 6-8 6H14c-4 0-8-2-8-6z" fill="#b9874f"/>
      <path d="M48 12l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#ffd23f"/>
      ${face(32, 40)}`),
    galbi: svg(`
      <path d="M10 22c10-10 30-12 42 0 6 6 4 20-6 26-10 6-26 6-34-2-6-6-8-16-2-24z" fill="#a8452c"/>
      <path d="M14 26c8-6 26-8 36 0" stroke="#7e2f1c" stroke-width="2" fill="none" opacity=".6"/>
      <rect x="44" y="40" width="14" height="7" rx="3.5" fill="#fff6ea" transform="rotate(30 51 43)"/>
      <circle cx="57" cy="49" r="3.5" fill="#fff6ea"/>
      ${dots([[22, 22], [36, 20], [28, 44]], '#ffd3a8', 1, 0.9)}
      ${face(30, 34, { ink: '#fff', cheek: false })}`),
    chicken: svg(`
      <path d="M26 12c0-4 4-6 6-3 2-3 6-1 6 3-1 2-3 3-6 3s-5-1-6-3z" fill="#ff4a3d"/>
      <ellipse cx="32" cy="38" rx="19" ry="20" fill="#fffdf6"/>
      <path d="M30 32l4 0-2 4z" fill="#ffb02e"/>
      <path d="M31 37c0 2 2 2 2 0" fill="#ff4a3d"/>
      <path d="M13 40c-4-2-6-6-4-8 3 0 5 3 6 6zM51 40c4-2 6-6 4-8-3 0-5 3-6 6z" fill="#f1e7d3"/>
      <circle cx="26" cy="29" r="1.9" fill="${INK}"/><circle cx="38" cy="29" r="1.9" fill="${INK}"/>
      <ellipse cx="22" cy="34" rx="2.6" ry="1.6" fill="#ff7b7b" opacity=".45"/><ellipse cx="42" cy="34" rx="2.6" ry="1.6" fill="#ff7b7b" opacity=".45"/>`),
    bibimbap: svg(`
      <path d="M10 30c2-8 11-12 22-12s20 4 22 12z" fill="#fffaf0"/>
      <path d="M14 28c2-4 6-6 10-6l2 6z" fill="#ff8a2a"/><path d="M27 22l6-1 2 7h-8z" fill="#58c26f"/><path d="M38 22c4 0 8 2 10 6H38z" fill="#c0453a"/>
      <circle cx="32" cy="25" r="6" fill="#fff"/><circle cx="32" cy="25" r="3" fill="#ffc233"/>
      <path d="M8 30h48c0 13-10 22-24 22S8 43 8 30z" fill="#3a3540"/>
      <rect x="24" y="52" width="16" height="4" rx="2" fill="#3a3540"/>
      ${face(32, 40, { ink: '#fff' })}`),

    // ---------- 육류 ----------
    hanwoo: svg(`
      <path d="M14 18c-6-2-10 2-8 6 3 1 6 0 9-2zM50 18c6-2 10 2 8 6-3 1-6 0-9-2z" fill="#f4ead8"/>
      <path d="M10 26c-6 0-6 8 0 8zM54 26c6 0 6 8 0 8z" fill="#9a5a30"/>
      <path d="M16 20c4-6 28-6 32 0 4 8 4 20 0 28-4 8-28 8-32 0-4-8-4-20 0-28z" fill="#b8703a"/>
      <ellipse cx="32" cy="46" rx="12" ry="8" fill="#f0c9a2"/>
      <ellipse cx="28" cy="46" rx="1.6" ry="2.2" fill="#7a4a2a"/><ellipse cx="36" cy="46" rx="1.6" ry="2.2" fill="#7a4a2a"/>
      <circle cx="25" cy="33" r="2" fill="${INK}"/><circle cx="39" cy="33" r="2" fill="${INK}"/>
      <path d="M28 20c2 3 6 3 8 0" stroke="#8a4a23" stroke-width="2" fill="none"/>`),
    pig: svg(`
      <path d="M12 16l11 11-13 4z" fill="#ff9fb2"/><path d="M52 16l-11 11 13 4z" fill="#ff9fb2"/>
      <circle cx="32" cy="36" r="21" fill="#ffb8c6"/>
      <ellipse cx="32" cy="44" rx="9.5" ry="6.5" fill="#ff8ea6"/>
      <ellipse cx="28.6" cy="44" rx="1.7" ry="2.4" fill="#c4576f"/><ellipse cx="35.4" cy="44" rx="1.7" ry="2.4" fill="#c4576f"/>
      <circle cx="24" cy="32" r="2.2" fill="${INK}"/><circle cx="40" cy="32" r="2.2" fill="${INK}"/>`),
    blackpig: svg(`
      <path d="M12 16l11 11-13 4z" fill="#3a3540"/><path d="M52 16l-11 11 13 4z" fill="#3a3540"/>
      <circle cx="32" cy="36" r="21" fill="#3a3540"/>
      <ellipse cx="32" cy="44" rx="9.5" ry="6.5" fill="#9a8b9c"/>
      <ellipse cx="28.6" cy="44" rx="1.7" ry="2.4" fill="#3a3540"/><ellipse cx="35.4" cy="44" rx="1.7" ry="2.4" fill="#3a3540"/>
      <circle cx="24" cy="32" r="2.2" fill="#fff"/><circle cx="40" cy="32" r="2.2" fill="#fff"/>
      <ellipse cx="18" cy="40" rx="3" ry="1.8" fill="#ff7b9a" opacity=".55"/><ellipse cx="46" cy="40" rx="3" ry="1.8" fill="#ff7b9a" opacity=".55"/>`),
    duck: svg(`
      <ellipse cx="34" cy="42" rx="22" ry="15" fill="#c9b79c"/>
      <path d="M22 34h12" stroke="#fffdf6" stroke-width="3" stroke-linecap="round"/>
      <circle cx="24" cy="24" r="12" fill="#3f9a6a"/>
      <path d="M8 26c2-4 8-4 10-1-2 4-7 5-10 1z" fill="#ffb02e"/>
      <path d="M40 40c6-4 12-2 14 2-4 4-10 4-14-2z" fill="#a8977c"/>
      <circle cx="21" cy="21" r="1.9" fill="#fff"/><ellipse cx="25" cy="27" rx="2.4" ry="1.4" fill="#ff7b7b" opacity=".45"/>`),

    // ---------- 수산 ----------
    fish: fishArt('#5ea8e0', '#d8f0ff', '#3f8ac8'),
    okdom: fishArt('#f2797c', '#ffd3c8', '#e8696d', { extra: '<path d="M22 24c3 5 3 12 0 17" stroke="#ffe07a" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".9"/>' }),
    croaker: fishArt('#f2c230', '#fff1b8', '#d9a514', { extra: '<path d="M30 6v18" stroke="#b9874f" stroke-width="1.6"/>' }),
    mackerel: fishArt('#3f7fc0', '#e8f2fb', '#2f6aa8', { extra: '<path d="M20 26c3-2 5 2 8 0s5 2 8 0 5 2 8 0" stroke="#1d3f6b" stroke-width="1.8" fill="none"/>' }),
    eel: svg(`
      <path d="M8 40c6-10 14-10 20-2s14 8 20 0c3-4 6-6 10-6" stroke="#5a4636" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path d="M8 42c6-8 14-8 20 0s14 8 20 0" stroke="#c9a87a" stroke-width="2" fill="none" opacity=".7"/>
      <circle cx="56" cy="32" r="1.8" fill="#fff"/>
      <ellipse cx="52" cy="36" rx="2" ry="1.2" fill="#ff7b7b" opacity=".5"/>`),
    hairtail: svg(`
      <path d="M58 24c-5-3-11-2-16 4-9 10-18 4-27 10-4 3-7 7-10 12 7-4 12-5 17-6 11-2 16-8 22-13 4-3 9-3 14-7z" fill="url(#htg)"/>
      <path d="M45 26c-8 9-17 6-26 11" stroke="#ffffff" stroke-width="1.4" fill="none" opacity=".8" stroke-linecap="round"/>
      <circle cx="52" cy="25.5" r="1.9" fill="${INK}"/>
      <ellipse cx="50" cy="29.5" rx="2.2" ry="1.3" fill="#ff7b7b" opacity=".45"/>`,
      '<linearGradient id="htg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7fb"/><stop offset=".55" stop-color="#b8c4d4"/><stop offset="1" stop-color="#8e9db3"/></linearGradient>'),
    anchovy: svg(`
      ${[[10, 20], [22, 36], [8, 48]].map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M0 4c6-6 22-7 34-2l8-5v14l-8-5C22 10 6 10 0 4z" fill="#b9c7d6"/><path d="M4 6c10 3 20 3 30 0" stroke="#6f86a0" stroke-width="1.4" fill="none"/><circle cx="5" cy="3" r="1.3" fill="${INK}"/></g>`).join('')}`),
    squid: svg(`
      <path d="M18 18l-9 9 10 1zM46 18l9 9-10 1z" fill="#ff8a6a"/>
      <path d="M32 5c10 8 14 18 14 31H18c0-13 4-23 14-31z" fill="#ff9d7d"/>
      <g stroke="#ff9d7d" stroke-width="4" fill="none" stroke-linecap="round">
        <path d="M21 36c-2 7-6 10-9 16"/><path d="M27 37c-1 8-3 12-4 19"/><path d="M32 37v20"/><path d="M37 37c1 8 3 12 4 19"/><path d="M43 36c2 7 6 10 9 16"/>
      </g>
      ${dots([[27, 16], [37, 20], [30, 23]], '#ffc2ad', 1.3, 0.9)}
      ${face(32, 29)}`),
    octopus: svg(`
      <g stroke="#e8573f" stroke-width="5" fill="none" stroke-linecap="round">
        <path d="M18 38c-6 4-8 10-4 14"/><path d="M24 42c-2 6-2 10 2 14"/><path d="M32 42v14"/><path d="M40 42c2 6 2 10-2 14"/><path d="M46 38c6 4 8 10 4 14"/>
      </g>
      <ellipse cx="32" cy="26" rx="18" ry="18" fill="#f2684f"/>
      ${dots([[22, 16], [40, 14], [44, 24]], '#ffb4a2', 1.6, 0.8)}
      ${face(32, 30)}`),
    crab: svg(`
      <g stroke="#e0452e" stroke-width="3" fill="none" stroke-linecap="round"><path d="M14 40l-8 4M14 46l-7 7M50 40l8 4M50 46l7 7"/><path d="M18 30l-6-10M46 30l6-10"/></g>
      <path d="M6 14c0-5 6-7 8-2l-2 3 4 1c-2 5-10 4-10-2zM58 14c0-5-6-7-8-2l2 3-4 1c2 5 10 4 10-2z" fill="#ff5a3c"/>
      <ellipse cx="32" cy="40" rx="20" ry="14" fill="#ff5a3c"/>
      <path d="M27 26v-6M37 26v-6" stroke="#e0452e" stroke-width="2"/><circle cx="27" cy="20" r="3" fill="#fff"/><circle cx="37" cy="20" r="3" fill="#fff"/><circle cx="27" cy="20" r="1.5" fill="${INK}"/><circle cx="37" cy="20" r="1.5" fill="${INK}"/>
      <path d="M29 42q3 2.6 6 0" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <ellipse cx="22" cy="42" rx="2.6" ry="1.6" fill="#ffb0a0" opacity=".7"/><ellipse cx="42" cy="42" rx="2.6" ry="1.6" fill="#ffb0a0" opacity=".7"/>`),
    shrimp: svg(`
      <path d="M44 14c10 4 14 16 8 28-6 11-20 16-32 12l-6 6-2-10 6-2c10 2 20-2 24-10 4-8 2-16-4-20z" fill="#ff8f7a"/>
      <g stroke="#ffd0c4" stroke-width="2" fill="none"><path d="M46 22c-3 2-6 2-8 1M48 30c-3 2-7 2-10 0M44 40c-3 1-7 0-9-2"/></g>
      <path d="M44 14c-6-4-14-6-22-4M44 16c-8-1-16 2-22 6" stroke="#ff8f7a" stroke-width="1.6" fill="none"/>
      <circle cx="42" cy="18" r="1.9" fill="${INK}"/>`),
    oyster: svg(`
      <path d="M6 34c2-14 14-22 28-22 12 0 22 8 24 20 1 10-8 22-26 22S5 46 6 34z" fill="#9aa3ad"/>
      <path d="M12 34c2-10 10-16 22-16 9 0 17 6 18 14 1 8-6 16-20 16S11 42 12 34z" fill="#f1ece3"/>
      <ellipse cx="34" cy="34" rx="10" ry="7" fill="#e6dccb"/>
      <g stroke="#7d8793" stroke-width="1.4" fill="none" opacity=".7"><path d="M8 30c4-2 6 0 8-2M50 18c2 4 6 4 8 8"/></g>
      ${face(32, 33, { gap: 4.5, r: 1.6 })}`),
    abalone: svg(`
      <ellipse cx="32" cy="36" rx="25" ry="19" fill="#7b6a5a"/>
      <ellipse cx="32" cy="36" rx="20" ry="14" fill="url(#abg)"/>
      ${dots([[12, 30], [16, 24], [22, 20], [29, 18]], '#4a3d33', 1.6, 0.9)}
      ${face(34, 38)}`,
      '<linearGradient id="abg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe9e6"/><stop offset=".5" stop-color="#e6d2ef"/><stop offset="1" stop-color="#bcd7f0"/></linearGradient>'),
    clam: svg(`
      <path d="M32 12C16 12 8 26 8 40c0 6 4 10 10 10h28c6 0 10-4 10-10 0-14-8-28-24-28z" fill="#f0c7a0"/>
      <g stroke="#d99a6c" stroke-width="2" fill="none"><path d="M32 13v37"/><path d="M22 16c-4 10-5 22-4 34"/><path d="M42 16c4 10 5 22 4 34"/><path d="M13 26c-2 8-2 16 0 24"/><path d="M51 26c2 8 2 16 0 24"/></g>
      <rect x="26" y="48" width="12" height="6" rx="3" fill="#d99a6c"/>
      ${face(32, 34)}`),
    seaweed: svg(`
      <path d="M22 60c-6-10 4-16-2-26s4-16-2-28c8 8 10 16 6 26-3 8 4 16-2 28z" fill="#2f7a4f"/>
      <path d="M34 60c-6-12 6-18 0-30s6-18 2-26c8 6 10 16 6 26-4 10 4 18-2 30z" fill="#3d9460"/>
      <path d="M44 60c-4-8 4-12 0-22 6 6 8 14 4 22z" fill="#2a6b45"/>
      ${face(36, 32, { gap: 3.6, r: 1.5, ink: '#fff', cheek: false })}`),
    puffer: svg(`
      <g fill="#e6b85c">${[[10, 30], [12, 20], [20, 12], [32, 9], [44, 12], [52, 20], [54, 30], [52, 40], [44, 50], [32, 54], [20, 50], [12, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4"/>`).join('')}</g>
      <circle cx="32" cy="32" r="20" fill="#ffd36e"/>
      <path d="M14 38c6 8 30 8 36 0" fill="#fff6dc"/>
      <path d="M52 30l8-6v16z" fill="#f2b84a"/>
      ${dots([[24, 20], [36, 18], [42, 26]], '#c98a2a', 1.6, 0.7)}
      ${face(28, 32)}`),
    sea_squirt: svg(`
      <path d="M32 10c12 0 20 10 20 24 0 12-8 22-20 22S12 46 12 34c0-14 8-24 20-24z" fill="#ff6a4d"/>
      <path d="M26 10l-2-6 6 3zM38 10l2-6-6 3z" fill="#ff6a4d"/>
      ${dots([[20, 26], [26, 20], [38, 20], [44, 26], [18, 38], [46, 38], [24, 48], [40, 48]], '#ffb39f', 2, 0.85)}
      ${face(32, 34)}`),
    dried_fish: svg(`
      <path d="M8 10h48" stroke="#a9876a" stroke-width="2"/>
      ${[16, 32, 48].map((x, i) => `<g transform="translate(${x} 12)"><path d="M0 0v4" stroke="#a9876a" stroke-width="1.4"/><path d="M-5 6c0-2 2-3 5-3s5 1 5 3v26l-5 8-5-8z" fill="${['#d9b98a', '#e6c99a', '#cfae7e'][i]}"/><circle cx="0" cy="10" r="1.3" fill="${INK}"/></g>`).join('')}`),
    salted_seafood: svg(`
      <path d="M14 18h36v4c4 4 6 10 6 16 0 12-10 18-24 18S8 50 8 38c0-6 2-12 6-16z" fill="#f4ead8"/>
      <rect x="12" y="12" width="40" height="8" rx="3" fill="#c94f3a"/>
      <g fill="#ff9b85">${[[22, 34], [32, 30], [42, 34], [26, 44], [38, 44]].map(([x, y]) => `<path d="M${x} ${y}c3-3 7-2 7 2s-4 5-7 3" />`).join('')}</g>
      ${face(32, 39, { gap: 5, r: 1.6 })}`),

    // ---------- 공예·기타 ----------
    pottery: svg(`
      <path d="M26 8h12v4c0 2 2 4 4 6 6 6 10 14 10 22 0 10-8 18-20 18S12 50 12 40c0-8 4-16 10-22 2-2 4-4 4-6z" fill="#8fc9b8"/>
      <path d="M18 34c4 4 8-2 12 2s8-2 12 2 6 0 8-2" stroke="#5f9f8f" stroke-width="1.8" fill="none"/>
      <path d="M24 44c2-2 4 0 6-2" stroke="#fff" stroke-width="1.4" fill="none" opacity=".7"/>
      ${face(32, 28, { gap: 4.5, r: 1.6 })}`),
    hanji: svg(`
      <rect x="12" y="16" width="40" height="40" rx="4" fill="#efe6d2" transform="rotate(-8 32 36)"/>
      <rect x="12" y="12" width="40" height="40" rx="4" fill="#fffaf0"/>
      <g stroke="#e8dcc4" stroke-width="1" fill="none"><path d="M16 20c6 2 12-2 18 0s10 2 14 0M16 30c8 2 14-2 20 0s8 2 12 0M16 42c6 2 12-2 18 0"/></g>
      <path d="M40 14c4 6 2 12 8 16" stroke="#ff9cbc" stroke-width="2" fill="none"/>${leaf(46, 28, 30, '#7ccf6a')}
      ${face(30, 34)}`),
    fan: svg(`
      <path d="M32 50L8 24c8-10 16-14 24-14s16 4 24 14z" fill="#fff6e6"/>
      <g stroke="#d9b98a" stroke-width="1.4">${[-48, -32, -16, 0, 16, 32, 48].map((a) => `<path d="M32 50l${Math.round(Math.sin((a * Math.PI) / 180) * 38)} ${-Math.round(Math.cos((a * Math.PI) / 180) * 38)}" />`).join('')}</g>
      <path d="M14 22c6-6 12-8 18-8" stroke="#e8573f" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle cx="32" cy="50" r="4" fill="#8a4a23"/>
      ${face(32, 30, { gap: 5, r: 1.6 })}`),
    brassware: svg(`
      <path d="M8 26h48c0 16-10 26-24 26S8 42 8 26z" fill="#e0b047"/>
      <ellipse cx="32" cy="26" rx="24" ry="6" fill="#f2cf6b"/>
      <ellipse cx="32" cy="26" rx="18" ry="3.6" fill="#c9952a"/>
      ${shine(18, 36, 3, 6, '#fff3c4', 0.7, 10)}
      ${face(32, 40, { ink: '#5a3a0a' })}`),
    craft: svg(`
      <path d="M10 26h44l-4 26c-1 4-4 6-8 6H22c-4 0-7-2-8-6z" fill="#d6a865"/>
      <g stroke="#b9874f" stroke-width="1.6" fill="none"><path d="M12 34h40M13 42h38M14 50h36"/><path d="M20 26l2 32M32 26v32M44 26l-2 32"/></g>
      <path d="M16 26c0-10 7-16 16-16s16 6 16 16" stroke="#b9874f" stroke-width="3" fill="none"/>
      ${face(32, 38, { gap: 5, r: 1.6, ink: '#4a2e0e' })}`),
    flower: svg(`
      <path d="M32 60V36" stroke="#4fae3d" stroke-width="3"/>${leaf(32, 50, -30)}
      <g fill="#ffb3c8">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="32" cy="18" rx="8" ry="11" transform="rotate(${a} 32 30)"/>`).join('')}</g>
      <circle cx="32" cy="30" r="8" fill="#ffe28a"/>
      ${face(32, 30, { gap: 3.2, r: 1.3, cheek: false })}`),
  };

  // 지역 카드 배경색: 첫 번째 특산품의 느낌을 따라간다
  const TINT = {
    warm: 'linear-gradient(165deg, #fff5e6 0%, #ffe6c7 100%)',
    red: 'linear-gradient(165deg, #fff1ef 0%, #ffdcd8 100%)',
    pink: 'linear-gradient(165deg, #fff3f6 0%, #ffe0ea 100%)',
    yellow: 'linear-gradient(165deg, #fffbe6 0%, #fff0b8 100%)',
    green: 'linear-gradient(165deg, #f3faee 0%, #ddf1d2 100%)',
    purple: 'linear-gradient(165deg, #f7f2ff 0%, #e8dcfb 100%)',
    sea: 'linear-gradient(165deg, #eef6ff 0%, #dcecfb 100%)',
    earth: 'linear-gradient(165deg, #faf4ec 0%, #efe2cf 100%)',
    mint: 'linear-gradient(165deg, #effaf7 0%, #d5f0e8 100%)',
  };
  const TONE = {
    tangerine: 'warm', hallabong: 'warm', persimmon: 'warm', dried_persimmon: 'warm', carrot: 'warm', korean_melon: 'yellow', citron: 'yellow', corn: 'yellow', honey: 'yellow', cheese: 'yellow', croaker: 'yellow',
    apple: 'red', strawberry: 'red', tomato: 'red', chili: 'red', jujube: 'red', omija: 'red', watermelon: 'green', crab: 'red', octopus: 'red', sea_squirt: 'red', galbi: 'red',
    peach: 'pink', lotus: 'pink', flower: 'pink', shrimp: 'pink', sweet_potato: 'pink', rice_cake: 'pink', hangwa: 'pink', pig: 'pink',
    grape: 'purple', blueberry: 'purple', fig: 'purple',
    plum: 'green', kiwi: 'green', cabbage: 'green', greens: 'green', bamboo: 'green', green_tea: 'green', radish: 'green', buckwheat: 'green', ginseng: 'earth',
    fish: 'sea', okdom: 'sea', mackerel: 'sea', hairtail: 'sea', anchovy: 'sea', squid: 'sea', oyster: 'sea', abalone: 'sea', clam: 'sea', seaweed: 'mint', eel: 'sea', puffer: 'sea', salted_seafood: 'sea', salt: 'sea', dried_fish: 'sea',
    pottery: 'mint', tofu: 'sea', coffee: 'earth', potato: 'earth', pear: 'yellow', chestnut: 'earth', walnut: 'earth', pine_nut: 'earth', yam: 'earth', garlic: 'earth', onion: 'warm',
    shiitake: 'earth', pine_mushroom: 'earth', rice: 'earth', makgeolli: 'earth', jang: 'earth', noodle: 'warm', dumpling: 'earth', bread: 'warm', fishcake: 'warm', sesame: 'yellow',
    chicken: 'warm', bibimbap: 'warm', hanwoo: 'earth', blackpig: 'warm', duck: 'sea', hanji: 'earth', fan: 'warm', brassware: 'yellow', craft: 'earth',
  };

  const DATA = () => window.SPECIALTY_DATA || {};
  window.SPECIALTY = {
    ART,
    // 지역 특산품: { name, bg, items: [[iconKey, 이름, 설명]] }
    of(code, f) {
      const d = DATA()[code];
      if (!d || !d.items?.length) return null;
      const items = d.items.filter(([, , k]) => ART[k]).map(([name, desc, k]) => [k, name, desc]);
      if (!items.length) return null;
      // 이름표: 강릉시→강릉, 서울특별시→서울, 중구→중구(두 글자는 그대로)
      const n = f ? String(f.properties.name).replace(/(특별시|광역시)$/, '') : '';
      const label = /^(.+?)시.+구$/.test(n) ? n.replace(/^(.+?)시.+구$/, '$1') : n.length > 2 ? n.replace(/(시|군|구)$/, '') : n;
      return { name: label || '이곳', bg: TINT[TONE[items[0][0]]] || TINT.warm, items, src: d.src };
    },
  };
})();
