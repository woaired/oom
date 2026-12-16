// 지역 특산품 캐릭터 (지역 카드 배경과 특산품 줄에 쓴다)
// 근거: 제주 — 감귤·한라봉, 흑돼지, 옥돔·은갈치, 구좌 당근(전국 최대 당근 산지)
//       강릉 — 초당두부(바닷물로 굳힘), 주문진 오징어, 강릉 커피(안목 커피거리), 감자옹심이, 사천 한과
// 아직 제주와 강릉만 만들었다. 다른 지역은 여기에 더하면 된다.
(function () {
  const INK = '#2b2320';
  const face = (x, y, o = {}) => {
    const c = o.ink || INK, gap = o.gap || 6;
    return `<circle cx="${x - gap}" cy="${y}" r="1.9" fill="${c}"/><circle cx="${x + gap}" cy="${y}" r="1.9" fill="${c}"/>` +
      `<path d="M${x - 2.4} ${y + 3}q2.4 2.4 4.8 0" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>` +
      (o.cheek === false ? '' : `<ellipse cx="${x - gap - 4}" cy="${y + 3.4}" rx="2.6" ry="1.6" fill="#ff7b7b" opacity=".45"/><ellipse cx="${x + gap + 4}" cy="${y + 3.4}" rx="2.6" ry="1.6" fill="#ff7b7b" opacity=".45"/>`);
  };
  const svg = (inner, defs = '') => `<svg viewBox="0 0 64 64" aria-hidden="true">${defs ? `<defs>${defs}</defs>` : ''}${inner}</svg>`;

  const ART = {
    tangerine: svg(`
      <circle cx="32" cy="37" r="21" fill="#ff9b21"/>
      <ellipse cx="23" cy="28" rx="6" ry="3.6" fill="#ffc46a" opacity=".75" transform="rotate(-32 23 28)"/>
      <g fill="#f08a10" opacity=".5"><circle cx="40" cy="26" r="1"/><circle cx="46" cy="36" r="1"/><circle cx="20" cy="44" r="1"/><circle cx="42" cy="49" r="1"/></g>
      <path d="M32 17v-4" stroke="#6b4a2b" stroke-width="3" stroke-linecap="round"/>
      <path d="M33 14c4-7 12-8 17-5-3 6-11 8-17 5z" fill="#3fae5a"/>
      ${face(32, 39)}`),
    hallabong: svg(`
      <ellipse cx="32" cy="20" rx="8.5" ry="7" fill="#ff8a1c"/>
      <circle cx="32" cy="40" r="20" fill="#ff8a1c"/>
      <ellipse cx="23" cy="32" rx="5" ry="3" fill="#ffbf66" opacity=".7" transform="rotate(-30 23 32)"/>
      <path d="M32 14v-4" stroke="#6b4a2b" stroke-width="3" stroke-linecap="round"/>
      <path d="M31 11c-4-6-11-7-15-4 3 5 10 7 15 4z" fill="#3fae5a"/>
      ${face(32, 42)}`),
    pig: svg(`
      <path d="M12 16l11 11-13 4z" fill="#3a3540"/><path d="M52 16l-11 11 13 4z" fill="#3a3540"/>
      <circle cx="32" cy="36" r="21" fill="#3a3540"/>
      <ellipse cx="32" cy="44" rx="9.5" ry="6.5" fill="#9a8b9c"/>
      <ellipse cx="28.6" cy="44" rx="1.7" ry="2.4" fill="#3a3540"/><ellipse cx="35.4" cy="44" rx="1.7" ry="2.4" fill="#3a3540"/>
      <circle cx="24" cy="32" r="2.2" fill="#fff"/><circle cx="40" cy="32" r="2.2" fill="#fff"/>
      <ellipse cx="18" cy="40" rx="3" ry="1.8" fill="#ff7b9a" opacity=".55"/><ellipse cx="46" cy="40" rx="3" ry="1.8" fill="#ff7b9a" opacity=".55"/>`),
    okdom: svg(`
      <path d="M26 21l8-9 7 10z" fill="#e8696d"/>
      <path d="M6 34c5-12 22-17 37-11l13-8v30l-13-8C28 43 11 42 6 34z" fill="#f2797c"/>
      <path d="M9 37c10 6 23 7 33 2" stroke="#ffd3c8" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M22 24c3 5 3 12 0 17" stroke="#ffe07a" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".9"/>
      <circle cx="14" cy="30" r="2.2" fill="${INK}"/>
      <path d="M8 35q2.2 1.8 4.4 0" stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      <ellipse cx="15" cy="35.5" rx="2.4" ry="1.4" fill="#ff7b7b" opacity=".5"/>`),
    hairtail: svg(`
      <path d="M58 24c-5-3-11-2-16 4-9 10-18 4-27 10-4 3-7 7-10 12 7-4 12-5 17-6 11-2 16-8 22-13 4-3 9-3 14-7z" fill="url(#htg)"/>
      <path d="M45 26c-8 9-17 6-26 11" stroke="#ffffff" stroke-width="1.4" fill="none" opacity=".8" stroke-linecap="round"/>
      <circle cx="52" cy="25.5" r="1.9" fill="${INK}"/>
      <ellipse cx="50" cy="29.5" rx="2.2" ry="1.3" fill="#ff7b7b" opacity=".45"/>`,
      '<linearGradient id="htg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7fb"/><stop offset=".55" stop-color="#b8c4d4"/><stop offset="1" stop-color="#8e9db3"/></linearGradient>'),
    carrot: svg(`
      <path d="M30 18c-5-7-4-12 0-15 3 5 3 10 0 15z" fill="#3fae5a"/>
      <path d="M32 19c2-8 8-11 13-10-1 6-7 10-13 10z" fill="#58c26f"/>
      <path d="M30 19c-4-6-10-7-14-5 2 5 8 7 14 5z" fill="#58c26f"/>
      <path d="M19 22c9-5 20-4 26 2L35 57c-2 4-6 4-7 0z" fill="#ff8a2a"/>
      <path d="M24 34h5M30 44h4M37 30h4" stroke="#e46e12" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
      ${face(32, 30, { gap: 5 })}`),
    tofu: svg(`
      <path d="M22 12c-3-3 3-5 0-8M32 12c-3-3 3-5 0-8M42 12c-3-3 3-5 0-8" stroke="#c9c0b2" stroke-width="2" fill="none" stroke-linecap="round"/>
      <rect x="9" y="19" width="46" height="38" rx="9" fill="#e9e1d0"/>
      <rect x="9" y="17" width="46" height="35" rx="9" fill="#fffaf0"/>
      <ellipse cx="20" cy="24" rx="5" ry="2" fill="#fff" />
      ${face(32, 36)}`),
    squid: svg(`
      <path d="M18 18l-9 9 10 1zM46 18l9 9-10 1z" fill="#ff8a6a"/>
      <path d="M32 5c10 8 14 18 14 31H18c0-13 4-23 14-31z" fill="#ff9d7d"/>
      <g stroke="#ff9d7d" stroke-width="4" fill="none" stroke-linecap="round">
        <path d="M21 36c-2 7-6 10-9 16"/><path d="M27 37c-1 8-3 12-4 19"/><path d="M32 37v20"/><path d="M37 37c1 8 3 12 4 19"/><path d="M43 36c2 7 6 10 9 16"/>
      </g>
      <g fill="#ffc2ad" opacity=".9"><circle cx="27" cy="16" r="1.4"/><circle cx="37" cy="20" r="1.2"/><circle cx="30" cy="23" r="1"/></g>
      ${face(32, 29)}`),
    coffee: svg(`
      <path d="M24 16c-3-4 3-6 0-10M34 16c-3-4 3-6 0-10" stroke="#c9b8a6" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M45 28c9-1 10 13 0 13" stroke="#e8dfcf" stroke-width="4.5" fill="none"/>
      <path d="M12 22h36v16c0 11-8 18-18 18s-18-7-18-18z" fill="#fff" stroke="#e8dfcf" stroke-width="2"/>
      <ellipse cx="30" cy="22" rx="18" ry="4.5" fill="#6b4126"/>
      <path d="M30 24.5c-2-2.4-5 .2-2.4 1.8L30 27.6l2.4-1.3c2.6-1.6-.4-4.2-2.4-1.8z" fill="#f3e2c8"/>
      ${face(30, 38)}`),
    potato: svg(`
      <path d="M12 34c0-14 11-23 23-21 13 2 18 12 16 23s-11 19-23 17S12 46 12 34z" fill="#d9b074"/>
      <ellipse cx="22" cy="24" rx="5" ry="2.6" fill="#ebcc95" opacity=".8" transform="rotate(-25 22 24)"/>
      <g fill="#b88a4c" opacity=".6"><circle cx="42" cy="26" r="1.3"/><circle cx="20" cy="44" r="1.2"/><circle cx="44" cy="44" r="1.4"/></g>
      ${face(32, 35)}`),
    hangwa: svg(`
      <rect x="8" y="30" width="44" height="22" rx="11" fill="#ffd9de" transform="rotate(-6 30 41)"/>
      <rect x="12" y="18" width="44" height="24" rx="12" fill="#fffaf2"/>
      <g fill="#f1e6d4"><circle cx="20" cy="24" r="1.6"/><circle cx="27" cy="21" r="1.4"/><circle cx="46" cy="23" r="1.6"/><circle cx="51" cy="31" r="1.4"/><circle cx="17" cy="34" r="1.4"/><circle cx="40" cy="38" r="1.5"/></g>
      ${face(34, 30)}`),
  };

  const JEJU = {
    name: '제주',
    bg: 'linear-gradient(165deg, #fff5e6 0%, #ffe6c7 100%)',
    items: [
      ['tangerine', '감귤', '제주를 대표하는 과일'],
      ['pig', '흑돼지', '고소한 지방층의 제주 토종 돼지'],
      ['hallabong', '한라봉', '꼭지가 볼록 튀어나온 귤'],
      ['okdom', '옥돔', '말려서 구워 먹는 제주 생선'],
      ['hairtail', '은갈치', '낚시로 잡아 은빛이 그대로'],
      ['carrot', '구좌 당근', '화산흙에서 자라 단 구좌읍 당근'],
    ],
  };
  const GANGNEUNG = {
    name: '강릉',
    bg: 'linear-gradient(165deg, #eef6ff 0%, #dcecfb 100%)',
    items: [
      ['tofu', '초당두부', '바닷물로 굳힌 초당동 두부'],
      ['squid', '주문진 오징어', '동해 주문진항의 오징어'],
      ['coffee', '강릉 커피', '안목해변 커피거리'],
      ['potato', '감자옹심이', '감자를 갈아 빚은 강원 음식'],
      ['hangwa', '사천 한과', '사천면에서 빚는 전통 과자'],
    ],
  };
  const BY_CODE = { 50110: JEJU, 50130: JEJU, 51150: GANGNEUNG };

  window.SPECIALTY = { ART, of: (code) => BY_CODE[code] || null };
})();
