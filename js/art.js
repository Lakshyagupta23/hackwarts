/* ==========================================================================
   HACKWARTS LAYERED SVG ARTWORK & AUTOMATIC IMAGE-SLOT FALLBACK ENGINE
   Every [data-art] slot attempts to load its assets/img/<file> first.
   If the file is missing, it seamlessly renders the layered SVG below.
   ========================================================================== */
(function () {
  "use strict";

  var ICONS = {
    quill:  '<path d="M20.2 3.8C16 4 11.4 7.3 8.8 11.5L5 19l1.5 1.5 3-1.2c3.8-1.5 7.4-5.2 9.4-9.8.8-1.9 1.4-4 1.3-5.7z"/><path d="M5 19l6.5-6.5M12.5 8.5l2.5 2.5"/>',
    cal:    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h2M12 14h2M16 14h2M8 18h2M12 18h2"/>',
    pin:    '<path d="M12 21s7-6.2 7-11.2a7 7 0 1 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.6"/>',
    people: '<circle cx="12" cy="7.5" r="3"/><path d="M6.5 19.5c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5"/><circle cx="5.2" cy="10" r="2.1"/><path d="M2 18.5c0-2.1 1.4-3.6 3.5-3.9"/><circle cx="18.8" cy="10" r="2.1"/><path d="M22 18.5c0-2.1-1.4-3.6-3.5-3.9"/>',
    cap:    '<path d="M2 9.5L12 4.5l10 5-10 5-10-5z"/><path d="M6 11.5v5.2c3 2.1 9 2.1 12 0v-5.2"/><path d="M22 9.5v6"/>',
    glass:  '<path d="M6 3h12M6 21h12M7.5 3c0 5.5 4.5 6 4.5 9s-4.5 3.5-4.5 9M16.5 3c0 5.5-4.5 6-4.5 9s4.5 3.5 4.5 9"/>',
    wand:   '<path d="M4 20L15.5 8.5M14 4v3M12.5 5.5h3M19 8v3M17.5 9.5h3M18 3l1 1"/>',
    scroll: '<path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 1-1.7"/><path d="M9 8.5h6M9 12h6M9 15.5h4"/>',
    gift:   '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-1.5-3-4.5-3.5-4.5-1.5S10 8 12 8zm0 0c1.5-3 4.5-3.5 4.5-1.5S14 8 12 8z"/>',
    hands:  '<path d="M3 12l4.5-4 4.5 2 4.5-2L21 12l-4.5 4.5L12 14.5l-4.5 2L3 12z"/>',
    help:   '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 1 1 3.9 2.2c-.9.5-1.4 1.1-1.4 2.1"/><circle cx="12" cy="16.8" r=".7" fill="currentColor"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8"/>',
    mail:   '<rect x="3" y="5.5" width="18" height="13" rx="1.5"/><path d="M3.5 6.5L12 13l8.5-6.5"/>',
    chat:   '<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 3V6z"/><circle cx="9.5" cy="10.5" r="1" fill="currentColor"/><circle cx="14.5" cy="10.5" r="1" fill="currentColor"/>',
    insta:  '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.6"/><circle cx="16.8" cy="7.2" r=".8" fill="currentColor"/>',
    star:   '<path d="M12 2.5l2.4 5.8 6.1.5-4.7 4 1.4 6L12 15.6 6.8 18.8l1.4-6-4.7-4 6.1-.5z"/>',
    shield: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/><path d="M9.5 12l1.8 1.8 3.5-3.8"/>',
    spark:  '<path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z"/>',
    code:   '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
    phone:  '<path d="M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4q0 2-3 1C10 20 4 14 3 6q0-3 1-3z"/>',
    award:  '<circle cx="12" cy="9" r="5.5"/><path d="M9 14l-1.5 7 4.5-2.5L16.5 21 15 14"/>',
    map:    '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6zM9 4v14M15 6v14"/>',
    clock:  '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'
  };

  function ico(name, cls) {
    return '<svg class="ico ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || "") + '</svg>';
  }
  window.hwIco = ico;

  /* ---------- Rich Layered SVG Artworks ---------- */
  var ART = {};

  ART.crest = function () {
    return '<svg class="svg-art crest-svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<defs><linearGradient id="crG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F8E3A6"/><stop offset=".55" stop-color="#C9A45C"/><stop offset="1" stop-color="#8A6A2C"/></linearGradient></defs>' +
      '<circle cx="32" cy="32" r="29" fill="#0d161b" stroke="url(#crG)" stroke-width="2.2"/>' +
      '<circle cx="32" cy="32" r="25" fill="none" stroke="#C9A45C" stroke-opacity=".45" stroke-dasharray="2 2"/>' +
      '<path d="M16 42c-5-8-4-18 3-24M48 42c5-8 4-18-3-24" fill="none" stroke="url(#crG)" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M21 44V30l4-4v-6l2-5 2 5v6h6v-9l3-7 3 7v9h2v14z" fill="url(#crG)"/>' +
      '<rect x="30" y="36" width="4" height="8" rx="2" fill="#09141c"/>' +
      '<path d="M26 48h12" stroke="url(#crG)" stroke-width="2" stroke-linecap="round"/></svg>';
  };

  ART.laurel = function () {
    return '<svg class="svg-art laurel-svg" viewBox="0 0 60 110" aria-hidden="true">' +
      '<defs><linearGradient id="lrG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F8E3A6"/><stop offset=".6" stop-color="#C9A45C"/><stop offset="1" stop-color="#8A6A2C"/></linearGradient></defs>' +
      '<path d="M46 100C18 82 14 42 36 10" fill="none" stroke="url(#lrG)" stroke-width="2.2" stroke-linecap="round"/>' +
      '<g fill="url(#lrG)">' +
      '<ellipse cx="26" cy="22" rx="7" ry="3.2" transform="rotate(-35 26 22)"/>' +
      '<ellipse cx="38" cy="25" rx="7" ry="3.2" transform="rotate(20 38 25)"/>' +
      '<ellipse cx="18" cy="38" rx="8" ry="3.5" transform="rotate(-25 18 38)"/>' +
      '<ellipse cx="31" cy="42" rx="8" ry="3.4" transform="rotate(28 31 42)"/>' +
      '<ellipse cx="15" cy="56" rx="8.5" ry="3.6" transform="rotate(-10 15 56)"/>' +
      '<ellipse cx="29" cy="60" rx="8" ry="3.5" transform="rotate(35 29 60)"/>' +
      '<ellipse cx="19" cy="74" rx="8.5" ry="3.5" transform="rotate(10 19 74)"/>' +
      '<ellipse cx="34" cy="77" rx="8" ry="3.4" transform="rotate(45 34 77)"/>' +
      '<ellipse cx="30" cy="91" rx="8" ry="3.3" transform="rotate(28 30 91)"/>' +
      '</g></svg>';
  };

  ART.goblet = function () {
    return '<svg class="svg-art goblet-svg" viewBox="0 0 320 400" aria-hidden="true">' +
      '<defs>' +
      '<radialGradient id="gHalo" cx="50%" cy="28%" r="48%"><stop offset="0" stop-color="#76D9F5" stop-opacity=".75"/><stop offset=".4" stop-color="#2798F8" stop-opacity=".35"/><stop offset="1" stop-color="#09141c" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="gFlameOut" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#1459B8"/><stop offset=".45" stop-color="#2798F8"/><stop offset=".85" stop-color="#76D9F5"/><stop offset="1" stop-color="#E6FAFF"/></linearGradient>' +
      '<linearGradient id="gFlameIn" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#2798F8"/><stop offset=".5" stop-color="#76D9F5"/><stop offset="1" stop-color="#FFFFFF"/></linearGradient>' +
      '<linearGradient id="gGold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6B4D1E"/><stop offset=".25" stop-color="#C9A45C"/><stop offset=".5" stop-color="#F8E3A6"/><stop offset=".75" stop-color="#B88E40"/><stop offset="1" stop-color="#5C4018"/></linearGradient>' +
      '<linearGradient id="gGoldV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F8E3A6"/><stop offset=".5" stop-color="#C9A45C"/><stop offset="1" stop-color="#6D4F1D"/></linearGradient>' +
      '<linearGradient id="gStone" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1c242b"/><stop offset=".5" stop-color="#37434d"/><stop offset="1" stop-color="#151b21"/></linearGradient>' +
      '<filter id="gGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '</defs>' +
      '<circle cx="160" cy="112" r="130" fill="url(#gHalo)"/>' +
      '<g class="flame-group" filter="url(#gGlow)">' +
      '<path class="flame-outer" d="M160 16c18 28 52 44 48 92-3 28-24 44-48 46-24-2-45-18-48-46-4-48 30-64 48-92z" fill="url(#gFlameOut)"/>' +
      '<path class="flame-mid" d="M160 36c14 22 36 38 32 76-2 20-16 32-32 34-16-2-30-14-32-34-4-38 18-54 32-76z" fill="url(#gFlameIn)"/>' +
      '<path d="M160 66c8 16 18 26 16 52-1 12-8 18-16 20-8-2-15-8-16-20-2-26 8-36 16-52z" fill="#E8FCFF" opacity=".9"/>' +
      '<circle cx="122" cy="52" r="2.5" fill="#76D9F5" opacity=".85"/>' +
      '<circle cx="202" cy="44" r="2" fill="#F8E3A6" opacity=".85"/>' +
      '<circle cx="144" cy="24" r="1.8" fill="#76D9F5"/>' +
      '<circle cx="186" cy="72" r="2.2" fill="#76D9F5"/>' +
      '</g>' +
      '<ellipse cx="160" cy="148" rx="74" ry="16" fill="#0d2238" stroke="url(#gGold)" stroke-width="4"/>' +
      '<ellipse cx="160" cy="148" rx="60" ry="10" fill="#2798F8" opacity=".45"/>' +
      '<path d="M88 150c6 56 26 94 72 104 46-10 66-48 72-104H88z" fill="url(#gGold)" stroke="#F8E3A6" stroke-width="1.5"/>' +
      '<path d="M98 160c8 40 24 72 62 82 38-10 54-42 62-82" fill="none" stroke="#6B4D1E" stroke-width="2" opacity=".7"/>' +
      '<g fill="#3E2B10" opacity=".65">' +
      '<path d="M136 220v-24l5-5v-10l4-10 4 10v10h7v-14l4-12 4 12v14h7v-10l4-10 4 10v10l5 5v24z"/>' +
      '<rect x="157" y="206" width="6" height="14" rx="3" fill="#C9A45C"/>' +
      '</g>' +
      '<path d="M90 162c-28 4-36 34-18 54 10 11 26 12 36 8" fill="none" stroke="url(#gGoldV)" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M230 162c28 4 36 34 18 54-10 11-26 12-36 8" fill="none" stroke="url(#gGoldV)" stroke-width="7" stroke-linecap="round"/>' +
      '<rect x="148" y="252" width="24" height="58" rx="4" fill="url(#gGold)"/>' +
      '<ellipse cx="160" cy="272" rx="18" ry="7" fill="url(#gGoldV)"/>' +
      '<ellipse cx="160" cy="296" rx="22" ry="8" fill="url(#gGoldV)"/>' +
      '<path d="M106 332c10-16 32-24 54-24s44 8 54 24z" fill="url(#gGold)" stroke="#F8E3A6" stroke-width="1.2"/>' +
      '<rect x="92" y="332" width="136" height="14" rx="3" fill="url(#gGoldV)"/>' +
      '<path d="M74 346h172l12 36H62z" fill="url(#gStone)" stroke="#8A6A2C" stroke-width="1.5"/>' +
      '<path d="M84 358h152" stroke="#C9A45C" stroke-opacity=".35"/></svg>';
  };

  ART.brazier = function () {
    return '<svg class="svg-art brazier-svg" viewBox="0 0 110 170" aria-hidden="true">' +
      '<defs><linearGradient id="brG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6B4D1E"/><stop offset=".5" stop-color="#F8E3A6"/><stop offset="1" stop-color="#6B4D1E"/></linearGradient>' +
      '<radialGradient id="brF" cx="50%" cy="65%" r="55%"><stop offset="0" stop-color="#E6FAFF"/><stop offset=".45" stop-color="#76D9F5"/><stop offset=".8" stop-color="#2798F8"/><stop offset="1" stop-color="#2798F8" stop-opacity="0"/></radialGradient></defs>' +
      '<ellipse cx="55" cy="52" rx="44" ry="44" fill="url(#brF)" opacity=".55"/>' +
      '<path class="flame-outer" d="M55 12c10 16 26 26 22 50-2 12-10 18-22 20-12-2-20-8-22-20-4-24 12-34 22-50z" fill="#2798F8"/>' +
      '<path class="flame-mid" d="M55 26c6 12 14 20 12 36-1 8-6 12-12 14-6-2-11-6-12-14-2-16 6-24 12-36z" fill="#76D9F5"/>' +
      '<path d="M22 76h66c-4 18-16 28-33 28S26 94 22 76z" fill="url(#brG)" stroke="#F8E3A6" stroke-width="1.2"/>' +
      '<rect x="49" y="104" width="12" height="44" fill="url(#brG)"/>' +
      '<path d="M30 158h50l-8-12H38z" fill="url(#brG)"/></svg>';
  };

  ART.treasureChest = function () {
    return '<svg class="svg-art chest-svg" viewBox="0 0 260 180" aria-hidden="true">' +
      '<defs>' +
      '<radialGradient id="chGlow" cx="50%" cy="48%" r="48%"><stop offset="0" stop-color="#FFF2B8" stop-opacity=".95"/><stop offset=".45" stop-color="#F8E3A6" stop-opacity=".45"/><stop offset="1" stop-color="#09141c" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="chWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5E3A1E"/><stop offset="1" stop-color="#2D190A"/></linearGradient>' +
      '<linearGradient id="chGold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8A6A2C"/><stop offset=".5" stop-color="#F8E3A6"/><stop offset="1" stop-color="#8A6A2C"/></linearGradient>' +
      '</defs>' +
      '<ellipse cx="130" cy="86" rx="115" ry="74" fill="url(#chGlow)"/>' +
      '<path d="M46 72c12-36 42-50 84-50s72 14 84 50H46z" fill="url(#chWood)" stroke="url(#chGold)" stroke-width="4"/>' +
      '<path d="M68 72c10-26 30-38 62-38s52 12 62 38" fill="none" stroke="url(#chGold)" stroke-width="3"/>' +
      '<ellipse cx="130" cy="84" rx="76" ry="18" fill="#F8E3A6"/>' +
      '<g fill="#C9A45C" stroke="#FFF4C2" stroke-width=".8">' +
      '<circle cx="90" cy="80" r="8"/><circle cx="106" cy="76" r="9"/><circle cx="124" cy="73" r="10"/><circle cx="144" cy="75" r="9"/><circle cx="162" cy="79" r="8"/><circle cx="115" cy="84" r="8"/><circle cx="136" cy="83" r="9"/><circle cx="152" cy="85" r="8"/>' +
      '</g>' +
      '<rect x="44" y="84" width="172" height="72" rx="6" fill="url(#chWood)" stroke="url(#chGold)" stroke-width="4"/>' +
      '<rect x="44" y="84" width="172" height="12" fill="url(#chGold)"/>' +
      '<rect x="76" y="84" width="10" height="72" fill="url(#chGold)" opacity=".8"/>' +
      '<rect x="174" y="84" width="10" height="72" fill="url(#chGold)" opacity=".8"/>' +
      '<rect x="118" y="92" width="24" height="28" rx="4" fill="url(#chGold)" stroke="#5A3E14" stroke-width="2"/>' +
      '<circle cx="130" cy="105" r="4" fill="#2A1909"/>' +
      '<path d="M128 108h4l1 7h-6z" fill="#2A1909"/>' +
      '<g fill="#FFF5C2"><circle cx="84" cy="48" r="2.2"/><circle cx="130" cy="34" r="3"/><circle cx="178" cy="52" r="2.2"/><circle cx="154" cy="44" r="1.8"/></g></svg>';
  };

  ART.goldenEgg = function () {
    return '<svg class="svg-art egg-svg" viewBox="0 0 200 240" aria-hidden="true">' +
      '<defs>' +
      '<radialGradient id="egHalo" cx="50%" cy="46%" r="48%"><stop offset="0" stop-color="#F8E3A6" stop-opacity=".75"/><stop offset=".55" stop-color="#C9A45C" stop-opacity=".22"/><stop offset="1" stop-color="#09141c" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="egBody" cx="38%" cy="32%" r="65%"><stop offset="0" stop-color="#FFF5CC"/><stop offset=".35" stop-color="#E8C675"/><stop offset=".75" stop-color="#A87E32"/><stop offset="1" stop-color="#5E4214"/></radialGradient>' +
      '</defs>' +
      '<circle cx="100" cy="108" r="90" fill="url(#egHalo)"/>' +
      '<path d="M100 22c38 0 64 56 64 102 0 38-28 62-64 62s-64-24-64-62c0-46 26-102 64-102z" fill="url(#egBody)" stroke="#F8E3A6" stroke-width="2"/>' +
      '<path d="M46 112c24 14 84 14 108 0M56 76c20 12 68 12 88 0M54 146c22 10 70 10 92 0" fill="none" stroke="#6E4F1B" stroke-width="1.6" opacity=".6"/>' +
      '<path d="M78 134v-24l5-5v-8l4-10 4 10v8h5v-13l4-11 4 11v13h5v-8l4-10 4 10v8l5 5v24z" fill="#5A3D12" opacity=".65"/>' +
      '<path d="M62 186h76l12 24H50z" fill="#232D36" stroke="#C9A45C" stroke-width="1.8"/>' +
      '<path d="M56 210h88v10H56z" fill="#171F26" stroke="#8A6A2C" stroke-width="1.2"/></svg>';
  };

  ART.timeTurner = function () {
    return '<svg class="svg-art timeturner-svg" viewBox="0 0 140 200" aria-hidden="true">' +
      '<defs><linearGradient id="ttG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F8E3A6"/><stop offset=".5" stop-color="#C9A45C"/><stop offset="1" stop-color="#7D5C22"/></linearGradient></defs>' +
      '<path d="M70 0v36" stroke="url(#ttG)" stroke-width="3" stroke-dasharray="4 3"/>' +
      '<circle cx="70" cy="112" r="56" fill="none" stroke="url(#ttG)" stroke-width="6"/>' +
      '<circle cx="70" cy="112" r="46" fill="none" stroke="url(#ttG)" stroke-width="3" stroke-dasharray="6 3"/>' +
      '<ellipse cx="70" cy="112" rx="34" ry="44" fill="none" stroke="url(#ttG)" stroke-width="3"/>' +
      '<path d="M52 80h36M52 144h36" stroke="url(#ttG)" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M56 82c0 18 14 22 14 30s-14 12-14 30h28c0-18-14-22-14-30s14-12 14-30z" fill="#76D9F5" fill-opacity=".18" stroke="#F8E3A6" stroke-width="1.6"/>' +
      '<path d="M60 92h20c-2 8-8 12-10 15-2-3-8-7-10-15zM60 142h20c-2-8-8-12-10-16-2 4-8 8-10 16z" fill="#F8E3A6"/></svg>';
  };

  ART.waxEnvelope = function () {
    return '<svg class="svg-art env-svg" viewBox="0 0 120 84" aria-hidden="true">' +
      '<rect x="6" y="10" width="108" height="66" rx="4" fill="#E8D5AF" stroke="#8A6A2C" stroke-width="2.5"/>' +
      '<path d="M6 12l54 38 54-38" fill="#DCC08B" stroke="#8A6A2C" stroke-width="2"/>' +
      '<path d="M6 74l40-28M114 74L74 46" stroke="#8A6A2C" stroke-opacity=".55" stroke-width="1.5"/>' +
      '<circle cx="60" cy="46" r="14" fill="#5A1E2B" stroke="#C9A45C" stroke-width="2"/>' +
      '<path d="M60 39l2 4.5 5 .6-3.7 3.2 1.1 4.8L60 49.5l-4.4 2.6 1.1-4.8-3.7-3.2 5-.6z" fill="#F8E3A6"/></svg>';
  };

  ART.quillScroll = function () {
    return '<svg class="svg-art flow-svg" viewBox="0 0 110 84" aria-hidden="true">' +
      '<rect x="16" y="14" width="60" height="58" rx="4" fill="#F6EAD1" stroke="#8A6A2C" stroke-width="2.2"/>' +
      '<path d="M26 28h38M26 38h38M26 48h28M26 58h22" stroke="#5A3E1B" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M98 10c-16 2-32 18-40 38l-6 18 14-6c16-8 30-26 32-50z" fill="#C9A45C" stroke="#5A3E1B" stroke-width="1.8"/>' +
      '<path d="M52 66l36-44" stroke="#F8E3A6" stroke-width="1.6"/></svg>';
  };

  ART.handGoblet = function () {
    return '<svg class="svg-art flow-svg" viewBox="0 0 110 84" aria-hidden="true">' +
      '<ellipse cx="55" cy="54" rx="34" ry="12" fill="#2798F8" opacity=".45"/>' +
      '<path d="M26 54h58c-4 14-14 22-29 22S30 68 26 54z" fill="#C9A45C" stroke="#5A3E1B" stroke-width="2"/>' +
      '<path d="M40 34h30v18H40z" fill="#F6EAD1" stroke="#8A6A2C" stroke-width="1.8" transform="rotate(-12 55 43)"/>' +
      '<circle cx="55" cy="43" r="4.5" fill="#5A1E2B"/>' +
      '<path d="M55 18c4 6 10 10 8 18-1 4-4 6-8 7-4-1-7-3-8-7-2-8 4-12 8-18z" fill="#76D9F5" opacity=".85"/></svg>';
  };

  ART.blueFlame = function () {
    return '<svg class="svg-art flow-svg" viewBox="0 0 110 84" aria-hidden="true">' +
      '<circle cx="55" cy="44" r="34" fill="#2798F8" opacity=".28"/>' +
      '<path class="flame-outer" d="M55 8c12 18 30 28 26 52-2 12-12 18-26 18s-24-6-26-18c-4-24 14-34 26-52z" fill="#2798F8"/>' +
      '<path class="flame-mid" d="M55 24c7 12 16 20 14 36-1 8-6 12-14 13-8-1-13-5-14-13-2-16 7-24 14-36z" fill="#76D9F5"/>' +
      '<path d="M55 42c4 7 8 11 7 20-1 4-3 6-7 7-4-1-6-3-7-7-1-9 3-13 7-20z" fill="#FFFFFF" opacity=".9"/></svg>';
  };

  function makeBanner(color1, color2, emblemSvg) {
    return '<svg class="svg-art banner-svg" viewBox="0 0 130 180" aria-hidden="true">' +
      '<defs><linearGradient id="bn' + color1.slice(1) + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + color1 + '"/><stop offset="1" stop-color="' + color2 + '"/></linearGradient></defs>' +
      '<rect x="6" y="4" width="118" height="10" rx="4" fill="#C9A45C" stroke="#F8E3A6" stroke-width="1.2"/>' +
      '<path d="M16 14h98v116L65 170 16 130z" fill="url(#bn' + color1.slice(1) + ')" stroke="#C9A45C" stroke-width="3.5"/>' +
      '<path d="M24 22h82v104L65 159 24 126z" fill="none" stroke="#F8E3A6" stroke-opacity=".45" stroke-width="1.4"/>' +
      '<g fill="#F8E3A6" stroke="#8A6A2C" stroke-width="1">' + emblemSvg + '</g></svg>';
  }

  ART.bannerInnovate = function () {
    return makeBanner("#1E5A36", "#0F2F1C",
      '<path d="M52 96c-4-12-2-26 6-34 4-4 12-5 18-2 8 4 10 14 6 22l6 10-8 4-6-6-8 10h-10l6-4z"/>' +
      '<circle cx="66" cy="68" r="3" fill="#0F2F1C"/>' +
      '<path d="M44 58l8 4M42 70h8M84 62l-6 4" stroke="#F8E3A6" stroke-width="2.2" stroke-linecap="round"/>');
  };
  ART.bannerCreate = function () {
    return makeBanner("#6E2232", "#3A1019",
      '<path d="M42 98c6-18 18-32 34-36l12-4-6 10c4 8 0 18-8 24l-14 10-18-4z"/>' +
      '<path d="M46 84c-8-10-8-22 2-30 6 8 12 12 18 12" fill="none" stroke="#F8E3A6" stroke-width="3"/>');
  };
  ART.bannerAutomate = function () {
    return makeBanner("#175E6B", "#0C3138",
      '<path d="M68 54c-12 0-18 8-14 16 4 8 20 8 22 18 2 10-8 18-22 16" fill="none" stroke="#F8E3A6" stroke-width="7" stroke-linecap="round"/>' +
      '<circle cx="70" cy="54" r="5"/><path d="M74 52l6-3M74 55l6 2" stroke="#F8E3A6" stroke-width="1.6"/>');
  };
  ART.bannerBeyond = function () {
    return makeBanner("#1E375F", "#0D1B33",
      '<path d="M65 44l6 22 22 6-22 6-6 22-6-22-22-6 22-6z"/>' +
      '<circle cx="65" cy="72" r="5" fill="#1E375F"/>');
  };

  ART.owl = function () {
    return '<svg class="svg-art owl-svg" viewBox="0 0 120 120" aria-hidden="true">' +
      '<ellipse cx="52" cy="66" rx="28" ry="34" fill="#E8DFC8" stroke="#8A6A2C" stroke-width="2.5"/>' +
      '<ellipse cx="52" cy="76" rx="18" ry="20" fill="#F8F1DE"/>' +
      '<circle cx="42" cy="48" r="10" fill="#FFF" stroke="#8A6A2C" stroke-width="2"/>' +
      '<circle cx="62" cy="48" r="10" fill="#FFF" stroke="#8A6A2C" stroke-width="2"/>' +
      '<circle cx="42" cy="48" r="4.5" fill="#10171d"/><circle cx="62" cy="48" r="4.5" fill="#10171d"/>' +
      '<path d="M49 56l3 7 3-7z" fill="#C9A45C"/>' +
      '<rect x="56" y="72" width="42" height="28" rx="3" fill="#F6EAD1" stroke="#8A6A2C" stroke-width="2" transform="rotate(-10 77 86)"/>' +
      '<path d="M56 76l21 12 20-16" fill="none" stroke="#8A6A2C" stroke-width="1.5" transform="rotate(-10 77 86)"/>' +
      '<circle cx="77" cy="86" r="5.5" fill="#5A1E2B" stroke="#C9A45C"/></svg>';
  };

  ART.hoodie = function () {
    return '<svg class="svg-art hoodie-svg" viewBox="0 0 260 280" aria-hidden="true">' +
      '<defs><linearGradient id="hdBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#13222e"/><stop offset=".6" stop-color="#0d161b"/><stop offset="1" stop-color="#09141c"/></linearGradient></defs>' +
      '<path d="M84 42c14-18 78-18 92 0l12 28c18 10 34 30 42 74l-26 12-16-48v134H72V108l-16 48-26-12c8-44 24-64 42-74z" fill="url(#hdBg)" stroke="#C9A45C" stroke-width="2.5"/>' +
      '<path d="M94 46c10-12 62-12 72 0l-12 34c-14 8-34 8-48 0z" fill="#5A1E2B" stroke="#C9A45C" stroke-width="1.6"/>' +
      '<path d="M118 78v36M142 78v36" stroke="#C9A45C" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="130" cy="136" r="20" fill="#09141c" stroke="#C9A45C" stroke-width="2"/>' +
      '<path d="M122 144v-14l4-4 4-6 4 6 4 4v14z" fill="#F8E3A6"/>' +
      '<path d="M92 184h76l10 38H82z" fill="#10171d" stroke="#C9A45C" stroke-opacity=".55" stroke-width="1.5"/>' +
      '<rect x="72" y="232" width="116" height="12" fill="#5A1E2B" stroke="#C9A45C" stroke-width="1.2"/></svg>';
  };

  ART.castleArch = function () {
    return '<svg class="svg-art castle-arch-svg" viewBox="0 0 420 110" aria-hidden="true">' +
      '<defs><linearGradient id="caG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FCE9AE"/><stop offset=".6" stop-color="#D2AC62"/><stop offset="1" stop-color="#8A6A2C"/></linearGradient></defs>' +
      '<path d="M36 96A185 110 0 0 1 384 96" fill="none" stroke="url(#caG)" stroke-width="1.6" stroke-opacity=".55"/>' +
      '<path d="M52 96A168 96 0 0 1 368 96" fill="none" stroke="url(#caG)" stroke-width="1" stroke-dasharray="3 6" stroke-opacity=".45"/>' +
      '<g fill="url(#caG)">' +
      '<path d="M210 6l2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5z"/>' +
      '<circle cx="122" cy="40" r="2"/><circle cx="152" cy="24" r="1.8"/><circle cx="268" cy="24" r="1.8"/><circle cx="298" cy="40" r="2"/>' +
      '<path d="M110 92V76l4-6 4 6v16h8V66l5-9 5 9v26h10V60l6-12 6 12v32h12V54l7-16 7 16v38h10V44l10-22 10 22v48h10V54l7-16 7 16v38h12V60l6-12 6 12v32h10V66l5-9 5 9v26h8V76l4-6 4 6v16z"/>' +
      '</g>' +
      '<rect x="206" y="72" width="8" height="20" rx="4" fill="#060b10"/>' +
      '</svg>';
  };

  ART.hoodiesDuo = function () {
    return '<svg class="svg-art hoodies-duo-svg" viewBox="0 0 460 250" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="hGreen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#194433"/><stop offset=".6" stop-color="#0E291E"/><stop offset="1" stop-color="#071610"/></linearGradient>' +
      '<linearGradient id="hDark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#151922"/><stop offset=".6" stop-color="#0B0E14"/><stop offset="1" stop-color="#05070B"/></linearGradient>' +
      '<linearGradient id="hGold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8A6A2C"/><stop offset=".5" stop-color="#FCE9AE"/><stop offset="1" stop-color="#8A6A2C"/></linearGradient>' +
      '</defs>' +
      '<ellipse cx="132" cy="236" rx="82" ry="10" fill="rgba(0,0,0,.45)"/>' +
      '<ellipse cx="328" cy="236" rx="82" ry="10" fill="rgba(0,0,0,.45)"/>' +
      /* Left Hoodie: Emerald/Forest Front */
      '<g transform="translate(22,8)">' +
      '<path d="M74 30c14-16 58-16 72 0l14 22c18 10 32 32 38 78l-24 8-14-48v126H60V90l-14 48-24-8c6-46 20-68 38-78z" fill="url(#hGreen)" stroke="#D2AC62" stroke-width="2"/>' +
      '<path d="M84 34c10-10 42-10 52 0l-10 30c-10 6-22 6-32 0z" fill="#091A13" stroke="#D2AC62" stroke-width="1.4"/>' +
      '<path d="M100 62v32M120 62v32" stroke="url(#hGold)" stroke-width="2.2" stroke-linecap="round"/>' +
      '<circle cx="134" cy="108" r="16" fill="#081610" stroke="url(#hGold)" stroke-width="1.8"/>' +
      '<path d="M127 115v-11l3-3 4-6 4 6 3 3v11z" fill="#FCE9AE"/>' +
      '<path d="M76 154h68l10 42H66z" fill="#0B2219" stroke="#D2AC62" stroke-opacity=".55" stroke-width="1.4"/>' +
      '<rect x="60" y="206" width="100" height="10" rx="2" fill="#091A13" stroke="#D2AC62" stroke-width="1"/>' +
      '</g>' +
      /* Right Hoodie: Obsidian + Burgundy Back */
      '<g transform="translate(218,8)">' +
      '<path d="M74 30c14-16 58-16 72 0l14 22c18 10 32 32 38 78l-24 8-14-48v126H60V90l-14 48-24-8c6-46 20-68 38-78z" fill="url(#hDark)" stroke="#D2AC62" stroke-width="2"/>' +
      '<path d="M40 76l20 14v18l-26-14zM180 76l-20 14v18l26-14z" fill="#5A1E2B" opacity=".9"/>' +
      '<path d="M84 30c10-12 42-12 52 0l4 24c-16 8-44 8-60 0z" fill="#181D26" stroke="#D2AC62" stroke-width="1.4"/>' +
      '<circle cx="110" cy="112" r="30" fill="none" stroke="url(#hGold)" stroke-width="1.2" stroke-dasharray="3 3"/>' +
      '<path d="M90 124v-16l4-5 4 5v16h5v-22l7-14 7 14v22h5v-16l4-5 4 5v16z" fill="url(#hGold)"/>' +
      '<text x="110" y="148" text-anchor="middle" fill="#FCE9AE" font-family="Cinzel,Georgia,serif" font-size="13" font-weight="700" letter-spacing="1">Hackwarts</text>' +
      '<text x="110" y="164" text-anchor="middle" fill="#D2AC62" font-family="Inter,sans-serif" font-size="8.5" font-weight="700" letter-spacing="2">• 24H •</text>' +
      '<rect x="60" y="206" width="100" height="10" rx="2" fill="#5A1E2B" stroke="#D2AC62" stroke-width="1"/>' +
      '</g>' +
      '</svg>';
  };

  ART.heroIvyLeft = function () {
    return '<svg class="svg-art ivy-svg" viewBox="0 0 220 260" aria-hidden="true">' +
      '<defs><linearGradient id="ivG1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3F6D45"/><stop offset="1" stop-color="#1A3A24"/></linearGradient>' +
      '<linearGradient id="ivG2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#558452"/><stop offset="1" stop-color="#22462B"/></linearGradient></defs>' +
      '<path d="M4 0C16 64 42 118 28 210M48 0C62 48 86 92 78 168M94 0C112 34 128 62 152 88" fill="none" stroke="#2D4A2B" stroke-width="2.5" stroke-linecap="round"/>' +
      '<g fill="url(#ivG1)" stroke="#0E221B" stroke-width="1">' +
      '<path d="M18 22c-16-4-20 12-6 22 6 4 16 0 18-8-2-8-6-12-12-14z"/>' +
      '<path d="M42 46c12-12 24-4 18 10-4 8-14 10-20 4 0-6 0-10 2-14z"/>' +
      '<path d="M22 76c-18 2-18 18-2 26 8 4 16-2 16-12-2-8-6-14-14-14z"/>' +
      '<path d="M72 68c14-12 26 0 18 14-6 8-16 8-22 2 0-6 2-12 4-16z"/>' +
      '<path d="M36 124c-16 0-18 18-4 26 8 4 16-2 16-12 0-8-4-14-12-14z"/>' +
      '<path d="M78 118c14-10 24 4 14 18-6 6-14 6-18-2 0-6 2-12 4-16z"/>' +
      '<path d="M28 176c-14 4-12 20 2 24 8 2 14-6 12-16-2-6-6-8-14-8z"/>' +
      '</g>' +
      '<g fill="url(#ivG2)" stroke="#0E221B" stroke-width=".9">' +
      '<path d="M62 20c-12-10-22 2-14 14 6 6 14 4 18-4 0-4-2-8-4-10z"/>' +
      '<path d="M114 28c14-8 22 6 12 16-6 6-14 4-16-4 0-4 2-10 4-12z"/>' +
      '<path d="M138 62c12-6 20 6 10 16-6 4-14 2-14-6 0-4 2-8 4-10z"/>' +
      '<path d="M56 156c12-8 22 4 12 16-6 6-14 4-16-4 0-4 2-8 4-12z"/>' +
      '</g></svg>';
  };

  ART.heroCandles = function (variant) {
    var list = variant === "right"
      ? [[44, 54, 16, 48, 0], [108, 28, 12, 36, 1.1], [164, 68, 14, 42, 0.5]]
      : [[38, 66, 14, 44, 0.2], [96, 36, 18, 56, 0.9], [156, 82, 13, 40, 1.6], [208, 48, 11, 34, 0.5]];
    var items = list.map(function (c, idx) {
      var x = c[0], y = c[1], w = c[2], h = c[3], del = c[4];
      var cx = x + w / 2;
      return '<g class="candle-unit" style="animation-delay:' + del + 's">' +
        '<line x1="' + cx + '" y1="0" x2="' + cx + '" y2="' + (y - 2) + '" stroke="rgba(248,227,166,.28)" stroke-width="1"/>' +
        '<circle cx="' + cx + '" cy="' + (y - 10) + '" r="' + (w * 1.9) + '" fill="url(#cGlow)"/>' +
        '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" fill="url(#cWax)" stroke="#C9A45C" stroke-opacity=".5" stroke-width=".9"/>' +
        '<path d="M' + (x + 2) + ' ' + (y + 3) + 'c2 5 0 9 2 11s3-4 4-9" fill="#FFF7DF" opacity=".8"/>' +
        '<path class="candle-flame" style="transform-origin:' + cx + 'px ' + (y - 2) + 'px;animation-delay:' + (idx * 0.35) + 's" d="M' + cx + ' ' + (y - 18) + 'c4 6 6 11 4 15-1 2-2.5 3-4 3s-3-1-4-3c-2-4 0-9 4-15z" fill="url(#cFlame)"/>' +
        '<ellipse cx="' + cx + '" cy="' + (y - 5) + '" rx="2" ry="4" fill="#FFFDF4"/>' +
        '</g>';
    }).join("");
    return '<svg class="svg-art candles-svg" viewBox="0 0 240 180" aria-hidden="true">' +
      '<defs>' +
      '<radialGradient id="cGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#F5C26B" stop-opacity=".75"/><stop offset=".45" stop-color="#F5C26B" stop-opacity=".22"/><stop offset="1" stop-color="#0E221B" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="cWax" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#D7C39A"/><stop offset=".45" stop-color="#FFF7E4"/><stop offset="1" stop-color="#B09362"/></linearGradient>' +
      '<linearGradient id="cFlame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#E58B2B"/><stop offset=".5" stop-color="#F5C26B"/><stop offset="1" stop-color="#FFFBE8"/></linearGradient>' +
      '</defs>' + items + '</svg>';
  };

  ART.heroCandlesLeft = function () { return ART.heroCandles("left"); };
  ART.heroCandlesRight = function () { return ART.heroCandles("right"); };

  ART.heroOwlRight = function () {
    return '<svg class="svg-art owl-fly-svg" viewBox="0 0 180 110" aria-hidden="true">' +
      '<defs><linearGradient id="owWing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EDE2C8"/><stop offset=".6" stop-color="#A89A80"/><stop offset="1" stop-color="#22312B"/></linearGradient></defs>' +
      '<path d="M88 54C68 32 38 14 8 18c16 14 26 26 24 38 18-2 32 4 46 10z" fill="url(#owWing)" stroke="#14221C" stroke-width="1.2"/>' +
      '<path d="M94 52C116 28 144 12 172 16c-14 14-24 26-22 38-18-2-32 4-46 10z" fill="url(#owWing)" stroke="#14221C" stroke-width="1.2"/>' +
      '<ellipse cx="90" cy="60" rx="11" ry="18" transform="rotate(-12 90 60)" fill="#F3EAD4" stroke="#2B241A" stroke-width="1.2"/>' +
      '<circle cx="88" cy="44" r="8" fill="#F6EFE0" stroke="#2B241A" stroke-width="1.2"/>' +
      '<circle cx="85" cy="43" r="1.8" fill="#141C18"/><circle cx="91" cy="43" r="1.8" fill="#141C18"/>' +
      '<path d="M87 46l2 4 2-4z" fill="#C9A45C"/>' +
      '<path d="M84 74l-6 14 12-6 10 8-6-16z" fill="#8C7D64"/>' +
      '</svg>';
  };

  ART.mapSealScroll = function () {
    return '<svg class="svg-art map-seal-svg" viewBox="0 0 150 110" aria-hidden="true">' +
      '<g transform="rotate(-10 75 55)">' +
      '<rect x="14" y="16" width="120" height="76" rx="4" fill="#EFE0C2" stroke="#8A6A2C" stroke-width="2"/>' +
      '<path d="M14 18l60 42 60-42" fill="#E2CBA0" stroke="#8A6A2C" stroke-width="1.8"/>' +
      '<path d="M14 90l44-32M134 90L90 58" stroke="#8A6A2C" stroke-opacity=".5" stroke-width="1.4"/>' +
      '<path d="M8 54h132" stroke="#B69358" stroke-width="3" stroke-dasharray="6 2" opacity=".75"/>' +
      '<circle cx="74" cy="54" r="17" fill="#5A1E2B" stroke="#C9A45C" stroke-width="2.2"/>' +
      '<circle cx="74" cy="54" r="13" fill="none" stroke="#F8E3A6" stroke-opacity=".55" stroke-width="1"/>' +
      '<path d="M67 60v-9l2-3 2 3v9h2v-12l3-6 3 6v12h2v-9l2-3 2 3v9z" fill="#F8E3A6"/>' +
      '</g></svg>';
  };

  ART.compassRose = function () {
    return '<svg class="svg-art compass-svg" viewBox="0 0 140 140" aria-hidden="true">' +
      '<defs><linearGradient id="cpG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8A6A2C"/><stop offset=".5" stop-color="#523819"/><stop offset="1" stop-color="#2A1B10"/></linearGradient></defs>' +
      '<circle cx="70" cy="70" r="58" fill="none" stroke="#523819" stroke-width="1.6" stroke-opacity=".65"/>' +
      '<circle cx="70" cy="70" r="50" fill="none" stroke="#8A6A2C" stroke-width="1" stroke-dasharray="2 4"/>' +
      '<circle cx="70" cy="70" r="36" fill="none" stroke="#523819" stroke-width="1.2" stroke-opacity=".55"/>' +
      '<path d="M70 12l8 46-8 12-8-12zM70 128l8-46-8-12-8 12zM12 70l46-8 12 8-12 8zM128 70l-46-8-12 8 12 8z" fill="url(#cpG)"/>' +
      '<path d="M32 32l30 28 8 10-10-8zM108 32L78 60l-8 10 10-8zM32 108l30-28 8-10-10 8zM108 108L78 80l-8-10 10 8z" fill="#8A6A2C" opacity=".75"/>' +
      '<circle cx="70" cy="70" r="6" fill="#C9A45C" stroke="#2A1B10" stroke-width="1.5"/>' +
      '<text x="70" y="9" text-anchor="middle" fill="#2A1B10" font-family="Cinzel,Georgia,serif" font-size="9" font-weight="700">N</text>' +
      '<text x="70" y="138" text-anchor="middle" fill="#2A1B10" font-family="Cinzel,Georgia,serif" font-size="9" font-weight="700">S</text>' +
      '<text x="134" y="73" text-anchor="middle" fill="#2A1B10" font-family="Cinzel,Georgia,serif" font-size="9" font-weight="700">E</text>' +
      '<text x="6" y="73" text-anchor="middle" fill="#2A1B10" font-family="Cinzel,Georgia,serif" font-size="9" font-weight="700">W</text>' +
      '</svg>';
  };

  ART.mapFootprints = function () {
    var steps = [
      [130, 82, 74, 0], [180, 96, 82, 1], [235, 80, 76, 0], [292, 92, 85, 1],
      [350, 74, 78, 0], [412, 84, 88, 1], [472, 68, 82, 0], [534, 82, 94, 1],
      [598, 70, 86, 0], [662, 86, 92, 1], [726, 74, 80, 0], [790, 88, 88, 1],
      [854, 72, 76, 0], [918, 86, 84, 1], [982, 70, 78, 0], [1046, 84, 86, 1]
    ];
    var prints = steps.map(function (s, idx) {
      var x = s[0], y = s[1], rot = s[2], side = s[3];
      var oy = side ? 5 : -5;
      return '<g class="map-fp" style="--d:' + (idx * 0.11).toFixed(2) + 's" transform="translate(' + x + ',' + (y + oy) + ') rotate(' + rot + ')">' +
        '<ellipse cx="0" cy="-4" rx="3.4" ry="5.5" fill="#2A1B10"/>' +
        '<ellipse cx="0" cy="5" rx="2.4" ry="2.2" fill="#2A1B10"/>' +
        '</g>';
    }).join("");
    return '<svg class="svg-art map-fp-svg" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true">' +
      '<path class="map-trail-line" d="M95 82 Q240 105 380 76 T690 82 T1070 76" fill="none" stroke="#5A3E1B" stroke-width="1.6" stroke-dasharray="5 6" stroke-opacity=".45"/>' +
      prints + '</svg>';
  };

  ART.portraitSilhouette = function () {
    return '<svg class="svg-art portrait-svg" viewBox="0 0 140 160" aria-hidden="true">' +
      '<defs><radialGradient id="ptG" cx="50%" cy="35%" r="60%"><stop offset="0" stop-color="#1E3242"/><stop offset="1" stop-color="#09141c"/></radialGradient></defs>' +
      '<rect width="140" height="160" fill="url(#ptG)"/>' +
      '<circle cx="70" cy="56" r="24" fill="#1a2a38" stroke="#C9A45C" stroke-opacity=".55" stroke-width="1.6"/>' +
      '<path d="M26 156c4-34 22-52 44-52s40 18 44 52z" fill="#162430" stroke="#C9A45C" stroke-opacity=".55" stroke-width="1.6"/>' +
      '<path d="M56 112l14 14 14-14" fill="none" stroke="#5A1E2B" stroke-width="5"/></svg>';
  };

  window.hwArt = ART;

  /* Hydrate icons and artwork slots with automatic img -> SVG fallback */
  function hydrate() {
    [].slice.call(document.querySelectorAll("i[data-ico]")).forEach(function (el) {
      el.outerHTML = ico(el.dataset.ico, el.className);
    });

    [].slice.call(document.querySelectorAll("[data-art]")).forEach(function (slot) {
      var key = slot.dataset.art;
      var imgSrc = slot.dataset.img;
      var alt = slot.dataset.alt || "";
      var renderSvg = function () {
        slot.innerHTML = ART[key] ? ART[key]() : "";
        slot.classList.add("art-svg-mode");
      };

      if (imgSrc) {
        var img = new Image();
        img.alt = alt;
        img.className = "art-img";
        img.loading = slot.dataset.eager ? "eager" : "lazy";
        img.onerror = function () {
          slot.classList.remove("art-img-mode");
          renderSvg();
        };
        slot.replaceChildren(img);
        slot.classList.add("art-img-mode");
        img.src = imgSrc;
      } else {
        renderSvg();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", hydrate);
  } else {
    hydrate();
  }
})();
