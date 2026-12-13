// Hackwarts canvas scenes. The renderer is synchronous and draws into one target at a time.
(() => {
  "use strict";
  let g, receipt;
  const $ = (s) => document.querySelector(s);
  const W = 1440,
    H = 720,
    pi = Math.PI,
    TAU = pi * 2,
    { sin, cos, abs, pow, sqrt, exp } = Math;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b)),
    mix = (a, b, t) => a + (b - a) * t;
  function step(a, b, x) {
    let t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  const fract = (n) => n - Math.floor(n),
    rand = (i) => fract(sin(i * 127.57 + 55.123) * 13841.47);
  function surface(w, h) {
    let c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  function group(x, y, r, s, fn, op = 1) {
    g.save();
    g.globalAlpha *= clamp(op);
    g.translate(x, y);
    if (r) g.rotate(r);
    if (s !== 1) g.scale(s, s);
    fn();
    g.restore();
  }
  function stops(gr, colors) {
    colors.forEach((c, i) => gr.addColorStop(i / (colors.length - 1), c));
    return gr;
  }
  const linear = (x, y, X, Y, ...colors) => stops(g.createLinearGradient(x, y, X, Y), colors);
  function oval(x, y, w, h, fill, stroke, l = 1) {
    g.beginPath();
    g.ellipse(x, y, Math.max(0, w), Math.max(0, h), 0, 0, TAU);
    paint(fill, stroke, l);
  }
  function paint(fill, stroke, l = 1) {
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke) {
      g.lineWidth = l;
      g.strokeStyle = stroke;
      g.stroke();
    }
  }
  function path(d, fill, stroke, l = 1) {
    const p = new Path2D(d);
    if (fill) {
      g.fillStyle = fill;
      g.fill(p);
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = l;
      g.stroke(p);
    }
  }
  function poly(points, fill, stroke, l = 1) {
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    paint(fill, stroke, l);
  }
  function text(t, x, y, size, color, style = "", sp = 0, maxWidth = W) {
    g.font = style + " " + size + "px Georgia,serif";
    g.textAlign = "center";
    g.fillStyle = color;
    g.letterSpacing = sp + "px";
    g.fillText(t, x, y, maxWidth);
    g.letterSpacing = "0px";
  }
  function glow(x, y, w, h, col, op = 1, mode = "lighter") {
    if (op <= 0 || w <= 0 || h <= 0) return;
    g.save();
    g.globalCompositeOperation = mode;
    g.globalAlpha *= clamp(op);
    g.translate(x, y);
    g.scale(w, h);
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    r.addColorStop(0, col);
    r.addColorStop(0.42, col + "70");
    r.addColorStop(1, col + "00");
    g.fillStyle = r;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  function star(x, y, r, color, angle = 0) {
    group(x, y, angle, r, () =>
      path("M0 -1 Q.06 -.08 .7 0 Q.06 .08 0 1 Q-.06 .08 -.7 0 Q-.06 -.08 0 -1", color),
    );
  }
  function brass(x, r) {
    return linear(
      x - r,
      0,
      x + r,
      0,
      "#34160a",
      "#955021",
      "#f5bd6a",
      "#fff0b1",
      "#bd6c26",
      "#663115",
      "#3c1c0d",
      "#b97631",
      "#ffd480",
      "#471c09",
    );
  }
  const img = {};
  let noise = new Float32Array(65536);
  for (let i = 0; i < noise.length; i++) noise[i] = rand(i + 18);
  function n2(x, y) {
    let X = Math.floor(x),
      Y = Math.floor(y),
      a = x - X,
      b = y - Y;
    a = a * a * (3 - 2 * a);
    b = b * b * (3 - 2 * b);
    let i = (X & 255) + ((Y & 255) << 8);
    return mix(
      mix(noise[i], noise[(i + 1) & 65535], a),
      mix(noise[(i + 256) & 65535], noise[(i + 257) & 65535], a),
      b,
    );
  }
  const fireSurfaces = new Map();
  function fire(x, y, r, h, t, seed = 0, power = 1, large = false) {
    const w = large ? 156 : 76,
      hh = large ? 198 : 110;
    if (!fireSurfaces.has(w)) {
      const c = surface(w, hh),
        q = c.getContext("2d");
      fireSurfaces.set(w, { c, q, buf: q.createImageData(w, hh) });
    }
    const { c, q, buf } = fireSurfaces.get(w),
      data = buf.data;
    const phase = t * 1.62 + seed;
    for (let j = 0; j < hh; j++) {
      let z = 1 - j / hh,
        f = phase - 2.6 * z,
        swirl = 0.26 * sin(3 * f + seed) * z + 0.18 * sin(6 * z + phase) * z;
      const spread = 0.88 - 0.52 * z + 0.17 * sin(7 * z + phase * 3);
      for (let i = 0; i < w; i++) {
        const u = ((2 * i) / w - 1) * 1.74,
          a = u + swirl,
          off = n2(a * 1.7 + seed, z * 3 - phase * 2) - 0.5;
        const b = a + off * (0.48 + z * 0.74),
          v = n2(b * 3 + 2 * off + seed, 6 * z - phase * 3);
        const curl = n2(b * 7 + v * 1.6, z * 9 - phase * 5),
          edge = abs(b + 0.35 * (v - 0.5) + 0.13 * (curl - 0.5));
        let fuel = 1.09 - z * 1.29 - edge / spread + 0.56 * (v - 0.5) + 0.21 * (curl - 0.5) + 0.13 * off;
        const veil = clamp(1 - abs(fuel - 0.08) * 9) * 0.35;
        const bright = clamp(fuel * 1.09 + veil),
          alpha = clamp((fuel + 0.13) * 3.8) * clamp((1 - z) * 13) * clamp((1.35 - abs(u)) * 4);
        const k = 4 * (j * w + i);
        data[k] = 9 + 215 * pow(bright, 4);
        data[k + 1] = 39 + 209 * bright + veil * 155;
        data[k + 2] = 255;
        data[k + 3] = 255 * alpha;
      }
    }
    q.putImageData(buf, 0, 0);
    glow(x, y - h * 0.27, r * 2.1, h * 0.71, "#0051eb", 0.65 * power);
    glow(x, y - h * 0.09, r * 1.58, h * 0.37, "#009efa", 0.58 * power);
    g.save();
    g.globalCompositeOperation = "screen";
    g.drawImage(c, x - 1.74 * r, y - h, 3.48 * r, h + 2);
    g.restore();
    glow(x, y - 3, r * 1.06, 13, "#7deaff", 0.85);
    for (let i = 0; i < 24; i++) {
      let k = seed + i * 535,
        l = fract(t * (0.48 + rand(k) * 0.53) + rand(k + 10)),
        xx = x + r * ((rand(k + 6) - 0.5) * 2.2 + 0.23 * sin(6 * l + i + t)),
        yy = y - h * l;
      g.fillStyle = "rgba(141,228,255," + (1 - l) * 0.93 + ")";
      g.fillRect(xx, yy, 1 + rand(k + 1) * 1.8, 2 + rand(k + 7) * 4);
    }
  }
  // Brass bowls are surfaces of revolution with elliptical rims and recessed flutes.
  function torch(x, y, s, t, seed = 0, intensity = 1) {
    group(x, y, 0, s, () => {
      glow(0, 155, 80, 10, "#02050a", 0.85, "source-over");
      path(
        "M-52 0 Q-48 26 -25 41 L-11 51 L-14 60 Q-8 96 -14 120 L-21 126 Q-23 137 -43 141 L-47 151 Q0 164 47 151 L43 141 Q23 137 21 126 L14 120 Q8 96 14 60 L11 51 L25 41 Q48 26 52 0Z",
        brass(0, 51),
        "#472b15",
        2,
      );
      path("M-13 56Q-7 100 -14 120L14 120Q7 100 13 56Z", brass(0, 14));
      for (let k = -6; k <= 6; k++) {
        let a = k * 0.226,
          w = sin(a),
          p = cos(a);
        g.beginPath();
        g.moveTo(49 * w, 12 + 4 * p);
        g.quadraticCurveTo(39 * w, 32, 14 * w, 48);
        g.quadraticCurveTo(32 * w, 30, 49 * w - 5 * p, 12 + 4 * p);
        paint("#522711", "#edb75a", 1);
      }
      for (const [yy, r] of [
        [150, 47],
        [143, 42],
        [126, 23],
        [119, 16],
        [71, 13],
        [58, 16],
        [50, 17],
        [10, 51],
        [4, 55],
        [0, 56],
      ]) {
        oval(0, yy, r, r * 0.086 + 2, brass(0, r), "#391e0e", 1.8);
        oval(0, yy - 1, r - 1, r * 0.075 + 1, null, "#f8bb6c", 1.1);
      }
      oval(0, 0, 51, 6, "#0a335e", "#8bc8ff", 2);
      fire(0, 0, 46 * intensity, 165 * intensity * (1 + 0.052 * sin(6 * t + seed)), t, seed);
      for (let k = -5; k <= 5; k++) oval(48 * sin(k * 0.23), 9 + 6 * cos(k * 0.23), 1.7, 1.8, "#ffe0a0");
    });
  }
  function chamber(t, flash = 0, showTorches = true) {
    g.drawImage(img.hall, 0, 0, W, H);
    g.fillStyle = "rgba(2,9,20,.15)";
    g.fillRect(0, 0, W, H);
    if (showTorches) {
      torch(118, 458, 0.92, t, 4.3);
      torch(1322, 458, 0.92, t, 24.7);
      for (let x of [118, 1322]) glow(x, 616, 134, 25, "#2975f9", 0.19 + 0.05 * sin(5 * t + x));
    }
    if (flash > 0) {
      glow(720, 321, 900, 750, "#057bff", flash * 0.55);
      glow(720, 580, 536, 48, "#55aaff", flash * 0.61);
    }
    for (let i = 0; i < 82; i++) {
      const x = rand(i * 79) * W + 10 * sin(i + t),
        y = H * fract(rand(i + 86) - t * 0.021 * (rand(i) + 0.25));
      oval(
        x,
        y,
        0.7 + rand(i * 9),
        0.7 + rand(i * 9),
        "rgba(255,217,142," + (0.25 + 0.24 * sin(i * 53 + 3 * t)) + ")",
      );
    }
  }
  function chalice(t, burst = 0, compact = false, track) {
    group(720, 591, 0, 1, () => {
      glow(0, -4, 120, 16, "#02040a", 0.98, "source-over");
      const w = 280,
        h = (w * 396) / 291,
        lip = -h * 0.656;
      // Mask off the still fire and render the moving plume behind the rim.
      g.save();
      g.beginPath();
      g.moveTo(-150, lip - 6);
      g.lineTo(-86, lip - 6);
      g.bezierCurveTo(-51, lip + 22, 51, lip + 22, 86, lip - 6);
      g.lineTo(150, lip - 6);
      g.lineTo(150, 5);
      g.lineTo(-150, 5);
      g.closePath();
      g.clip();
      g.drawImage(img.cup, -w / 2, -h, w, h);
      g.restore();
      oval(0, lip, 86, 13, "#062846", "#75502e", 2);
      glow(0, lip - 22, 136, 85, "#228fff", 0.5);
      g.save();
      const hue = { Innovate: -55, Create: 140, Automate: -20, Beyond: 55 }[track];
      if (hue && burst > 0.02) g.filter = "hue-rotate(" + Math.round(hue * burst) + "deg)";
      const height = compact ? 0.54 : 1;
      if (burst > 0.025)
        for (let side of [-1, 1]) {
          group(
            side * 22,
            lip - 5,
            side * burst * (0.47 + 0.13 * sin(9 * t + side)),
            1,
            () => {
              fire(
                0,
                0,
                51 + 13 * burst,
                122 + 144 * burst * height + 22 * sin(9 * t + side),
                t,
                37 + side * 9,
                0.6,
              );
            },
            burst * 0.81,
          );
        }
      fire(0, lip, 68 + burst * 34, 156 + burst * 165 * height, t, 17.6, 1 + burst, true);
      g.restore();
      g.beginPath();
      g.ellipse(0, lip + 1, 85, 12, 0, 0, pi);
      paint(null, "#e5bd77", 3.4);
      glow(0, lip + 8, 97, 13, "#158dff", 0.7 + 0.25 * sin(t * 6));
      if (burst > 0) glow(0, lip, 208, 179, "#2dbbff", burst * 0.32);
    });
  }
  function spray(x, y, age, count, scale = 1, blue = false) {
    if (age < 0 || age > 2.3) return;
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < count; i++) {
      let f = rand(i + 114),
        life = 0.52 + 1.42 * rand(i + 29);
      if (age >= life) continue;
      let a = rand(i + 74) * TAU,
        v = (76 + f * 442) * scale;
      let vx = v * cos(a),
        vy = v * sin(a) * 0.8 - 165 * scale;
      let xx = x + vx * age,
        yy = y + vy * age + 182 * age * age;
      let c = blue && i % 4 ? "#66cbff" : "#ffbe61";
      g.globalAlpha = pow(1 - age / life, 1.65);
      g.beginPath();
      g.moveTo(xx, yy);
      g.lineTo(xx - vx * 0.023, yy - (vy + 364 * age) * 0.023);
      paint(null, c, 1 + rand(i) * 2.8);
      if (i % 6 === 0) star(xx, yy, 3 + f * 7, c, a + age);
    }
    g.restore();
  }
  function vignette() {
    g.fillStyle = stops(g.createRadialGradient(720, 360, 270, 720, 360, 835), [
      "#03091200",
      "#02081122",
      "#01040bcc",
    ]);
    g.fillRect(0, 0, W, H);
  }

  // Registration parchment, stamp, delivery and receipt
  let letterTexture, closedLetter;
  function parchment() {
    let q = surface(372, 440),
      orig = g;
    g = q.getContext("2d");
    g.translate(186, 220);
    g.drawImage(img.paper, -186, -220, 372, 440);
    g.fillStyle = linear(-186, -220, 186, 220, "#bd6e2681", "#fff4d2ae", "#f6ce8e69");
    g.fillRect(-186, -220, 372, 440);
    g.strokeStyle = "#95612d";
    g.lineWidth = 2;
    g.strokeRect(-173, -207, 346, 414);
    g.lineWidth = 1;
    g.strokeRect(-168, -202, 336, 404);
    for (let x of [-167, 167]) for (let y of [-201, 201]) star(x, y, 13, "#8c5921");
    text("✦   T H E   O R D E R   ✦", 0, -163, 13, "#603015", "bold");
    g.save();
    g.globalCompositeOperation = "multiply";
    g.filter = "brightness(0.5)";
    g.drawImage(img.crest, -43, -146, 86, 67);
    g.restore();
    text("Hackwarts", 0, -28, 51, "#451e13", "bold");
    text(
      receipt.preview ? "SAMPLE ENTRY" : receipt.demo ? "DEMO ENTRY" : "REGISTRATION  •  ENTRY",
      0,
      9,
      13,
      "#7e3a28",
      "bold",
      2,
    );
    path("M-122 34H-12 M12 34H122", null, "#7f4b20", 1);
    star(0, 34, 7, "#8e4a23");
    text(receipt.team || "Hackwarts", 0, 81, 30, "#481d10", "italic", 0, 315);
    text(receipt.track ? "House of " + receipt.track : "Hackwarts", 0, 111, 19, "#64391c", "italic");
    text(receipt.reference, 0, 169, 15, "#692c23", "bold", 0, 300);
    g = orig;
    return q;
  }
  function wax(x, y, sz) {
    group(x, y, 0, sz, () => {
      g.shadowColor = "#2b0f07cb";
      g.shadowBlur = 8;
      g.shadowOffsetY = 6;
      const ring = [];
      for (let i = 0; i < 90; i++) {
        let a = (i * TAU) / 90,
          r = 47 + 2 * sin(7 * a) + 2 * cos(a * 5) + 1.2 * sin(12 * a);
        ring.push([cos(a) * r, sin(a) * r]);
      }
      poly(ring, linear(-38, -40, 40, 40, "#430711", "#c6262a", "#560711", "#a21722", "#39050c"), "#54080d", 2);
      g.shadowBlur = 0;
      g.shadowColor = "transparent";
      oval(0, 0, 38, 38, linear(-20, -32, 18, 30, "#5c0915", "#9c131d", "#6c0815"), "#ef6945", 2);
      oval(0, 0, 33, 33, null, "#320309", 3);
      oval(0, 1, 31, 31, null, "#e97a46", 1.4);
      text("H", 0, 13, 39, "#3a0407", "bold");
      text("H", 0, 11, 39, "#ffd088", "bold");
      star(0, -20, 5, "#ffd793");
      path("M-43 -9Q-40 -33 -16 -41 M15 42Q32 37 41 20", null, "#ff9460", 2);
    });
  }
  function panel(vertices, dir = 1, shade = 0) {
    g.save();
    poly(
      vertices,
      linear(-200, -120, 200, 100, dir > 0 ? "#d9a761" : "#f0c88d", "#fff1c8", dir > 0 ? "#e4b571" : "#cca26a"),
      "#966435",
      1.3,
    );
    g.clip();
    g.globalAlpha *= 0.32;
    g.drawImage(img.paper, -400, -255, 800, 510);
    if (shade > 0) {
      g.globalAlpha = clamp(shade);
      g.fillStyle = "#612807";
      g.fillRect(-400, -255, 800, 510);
    }
    g.restore();
  }
  function stamp(t) {
    if (t < 1.98 || t > 2.88) return;
    const arrive = step(1.98, 2.4, t),
      leave = step(2.51, 2.88, t),
      lift = 1 - arrive + leave;
    group(
      0,
      26 - lift * 275,
      -0.17 * lift,
      1 + lift * 0.42,
      () => {
        g.shadowColor = "#301106aa";
        g.shadowBlur = 14;
        g.shadowOffsetY = 10;
        oval(0, 2, 49, 24, brass(0, 49), "#6a320e", 2);
        path("M-49 3V-14Q-45 -45 0 -44T49 -14V3Q0 39 -49 3Z", brass(0, 49), "#5a2b0d", 2);
        g.shadowColor = "transparent";
        oval(0, -16, 48, 21, brass(0, 48), "#ffe2a1", 2);
        path(
          "M-25 -16Q-5 -52 -31 -87C-69 -158 69 -158 31 -87Q5 -52 25 -16Q0 0 -25 -16Z",
          linear(-38, 0, 38, 0, "#180904", "#6b2f1c", "#cb7447", "#441612", "#250b06", "#843f24", "#290e06"),
          "#391709",
          2,
        );
        oval(0, -30, 24, 7, brass(0, 24));
        oval(0, -24, 25, 7, brass(0, 25));
      },
      1 - lift,
    );
  }
  function foldLetter(t) {
    const l = step(0.65, 1.24, t),
      r = step(0.87, 1.44, t),
      bottom = step(1.12, 1.71, t),
      top = step(1.48, 2.09, t);
    const k = step(0.45, 0.96, t);
    if (k > 0) {
      group(
        0,
        0,
        0,
        1,
        () => {
          panel([
            [-191, -111],
            [191, -111],
            [191, 111],
            [-191, 111],
          ]);
          for (const d of [-1, 1]) {
            let a = (d < 0 ? l : r) * pi;
            if (a < pi / 2)
              panel(
                [
                  [191 * d, -111],
                  [191 * d, 111],
                  [d * (191 + 210 * k * cos(a)), 0],
                ],
                d,
              );
          }
          if (bottom < 0.5)
            panel([
              [-191, 111],
              [191, 111],
              [0, 111 + 144 * k * cos(pi * bottom)],
            ]);
          if (top < 0.5)
            panel([
              [-191, -111],
              [191, -111],
              [0, -111 - 142 * k * cos(pi * top)],
            ]);
        },
        k,
      );
    }
    if (t < 2.1) {
      if (!letterTexture) letterTexture = parchment();
      if (t <= 0.52) {
        g.drawImage(letterTexture, -186, -220);
        return;
      }
      g.shadowColor = "transparent";
      g.drawImage(letterTexture, 0, 113, 372, 214, -186, -107, 372, 214);
      for (let d of [-1, 1]) {
        const a = pi * step(0.52 + (d > 0 ? 0.16 : 0), 1.06 + (d > 0 ? 0.16 : 0), t);
        if (a < pi / 2)
          g.drawImage(
            letterTexture,
            0,
            d < 0 ? 0 : 327,
            372,
            113,
            -186,
            d < 0 ? -107 - 113 * cos(a) : 107,
            372,
            Math.max(0.1, 113 * cos(a)),
          );
        else {
          const h = -113 * cos(a);
          panel(
            [
              [-186, d * 107],
              [186, d * 107],
              [186 + sin(a) * 9, d * (107 - h)],
              [-186 - sin(a) * 9, d * (107 - h)],
            ],
            d,
            0.25 * sin(a),
          );
        }
      }
    }
    for (let d of [-1, 1]) {
      let a = (d < 0 ? l : r) * pi;
      if (a >= pi / 2)
        panel(
          [
            [191 * d, -111],
            [191 * d, 111],
            [d * (191 + 210 * cos(a)), 0],
          ],
          d,
          0.31 * sin(a),
        );
    }
    g.shadowColor = "transparent";
    if (bottom >= 0.5)
      panel(
        [
          [-191, 111],
          [191, 111],
          [191, 92],
          [0, 111 + 144 * cos(pi * bottom)],
          [-191, 92],
        ],
        -1,
        0.24 * sin(bottom * pi),
      );
    if (top >= 0.5) {
      g.save();
      g.shadowColor = "#481f0f99";
      g.shadowBlur = 6;
      g.shadowOffsetY = 6;
      panel(
        [
          [-191, -111],
          [191, -111],
          [191, -98],
          [0, -111 - 142 * cos(pi * top)],
          [-191, -98],
        ],
        1,
        0.26 * sin(top * pi),
      );
      g.restore();
    }
    if (t >= 2.365) {
      const d = t - 2.365;
      wax(0, 27, step(0, 0.09, d) * (1 + 0.11 * sin(d * 31) * exp(-d * 7)));
    }
    stamp(t);
  }
  function sealed() {
    if (!closedLetter) {
      let prev = g;
      closedLetter = surface(802, 514);
      g = closedLetter.getContext("2d");
      g.scale(2, 2);
      g.translate(200, 126);
      foldLetter(5);
      g = prev;
    }
    g.drawImage(closedLetter, -200, -126, 401, 257);
  }
  // Project a rigid paper plane in space. The bank follows its path into the bowl.
  function pointOnFlight(t) {
    const k = clamp((t - 3.02) / 2.34),
      u = k * k * (2 - k);
    let x = 720 - 369 * sin(TAU * u) * sin(pi * u) ** 0.52;
    let y = 356 - 219 * sin(pi * u) + 34 * sin(2 * pi * u) + 47 * u ** 8;
    const roll = -0.14 - 0.6 * sin(TAU * u + 0.27) * sin(pi * u) + 0.74 * sin(3 * pi * u);
    return { x, y, z: 1 + u * 3.6 + u ** 5 * 2.1, roll, u };
  }
  function flight(t) {
    const { x, y, z, roll, u } = pointOnFlight(t);
    if (u >= 1) return;
    if (t > 3.04) {
      g.save();
      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 126; i++) {
        let age = rand(i * 35 + 1) * 0.62;
        if (t - age < 3.04) continue;
        let pos = pointOnFlight(t - age),
          xx = pos.x + (rand(i + 2) - 0.5) * (35 + 95 * age),
          yy = pos.y + (rand(i + 4) - 0.5) * (42 + 82 * age) + 60 * age;
        let rad = rand(i + 9) * 3;
        g.globalAlpha = (1 - age / 0.63) * 0.98;
        oval(xx, yy, rad, rad, "#ffd47b");
        if (i % 9 === 0) star(xx, yy, rad * 4, "#ffdfa3", age * 6);
      }
      for (let p = -1; p <= 1; p++) {
        g.beginPath();
        for (let i = 0; i <= 50; i++) {
          let k = i / 50,
            pt = pointOnFlight(Math.max(t - 0.48 * k, 3.02));
          g.lineTo(pt.x, pt.y + p * 11 * sin(k * pi) + k * 12);
        }
        paint(null, "#ffb44692", 2);
      }
      g.restore();
    }
    group(x, y, roll * step(3.02, 3.19, t), 1.08 / z, () => {
      g.shadowColor = "#100906aa";
      g.shadowBlur = 22;
      g.shadowOffsetY = 13;
      if (t < 3) foldLetter(t);
      else {
        g.scale(cos(0.67 * sin(u * 8)), cos(0.9 * sin(pi * u * 2)));
        sealed();
      }
    });
  }
  function plaque(t, x, y, title, sub) {
    group(
      x,
      y + 20 * (1 - t),
      0,
      0.96 + t * 0.04,
      () => {
        const p = "M-229 -58H229L246 -41V41L229 58H-229L-246 41V-41Z";
        g.shadowColor = "#01050c";
        g.shadowBlur = 24;
        path(p, linear(0, -60, 0, 60, "#102831fa", "#071522fd"), "#eec781", 2);
        g.shadowBlur = 0;
        star(-216, 0, 10, "#ffc777");
        star(216, 0, 10, "#ffc777");
        text(title, 0, 0, 36, "#fff2ce", "bold");
        text(sub, 0, 32, 15, "#ebbe71", "", 2, 385);
      },
      t,
    );
  }
  function registration(t) {
    const burst = step(5.25, 5.46, t) * (1 - step(5.66, 7.35, t));
    const close = 1 - step(2.97, 4.39, t);
    const punch = step(5.19, 5.59, t) * (1 - step(5.59, 7.51, t));
    group(720, 360, 0, 1 + 0.067 * punch, () => {
      g.translate(-720, -360);
      chamber(t, burst);
      chalice(t, burst, false, receipt.track);
      if (close > 0) {
        g.fillStyle = "rgba(1,7,15," + 0.72 * close + ")";
        g.fillRect(0, 0, W, H);
        glow(720, 350, 540, 390, "#af641f", close * 0.29);
      }
      if (t < 5.36) {
        g.save();
        if (t > 5.05) {
          g.beginPath();
          g.rect(0, 0, 1440, 350);
          g.clip();
        }
        flight(t);
        g.restore();
      }
      if (t > 2.36 && t < 3.1) {
        glow(720, 388, 117, 99, "#ff922c", 0.72 * exp(-(t - 2.36) * 7));
        spray(720, 385, t - 2.36, 92, 0.55);
      }
      if (t > 5.14) {
        glow(720, 325, 416, 288, "#b9eaff", exp(-abs(t - 5.39) * 11));
        spray(720, 346, t - 5.27, 290, 1.27, true);
        spray(720, 338, t - 5.43, 140, 1, true);
      }
      vignette();
    });
    if (t > 6.59)
      plaque(
        step(6.59, 7.13, t),
        720,
        604,
        receipt.preview ? "Delivery preview" : receipt.demo ? "Demo entry saved" : "Entry received",
        receipt.reference,
      );
  }

  // Sorting and candlelight
  const houseNames = ["Innovate", "Create", "Automate", "Beyond"],
    colors = ["#39eaab", "#ff4760", "#35c9ff", "#bc91ff"];
  let house = 0;
  function spellCircle(t, x, y, r, col) {
    group(x, y, 0, 1, () => {
      g.scale(1, 0.24);
      g.globalCompositeOperation = "lighter";
      for (let k = 0; k < 3; k++) {
        oval(0, 0, r - k * 12, r - k * 12, null, col, 1.7);
      }
      for (let i = 0; i < 72; i++) {
        let a = (TAU * i) / 72 + t * 0.35;
        star((r - 6) * cos(a), (r - 6) * sin(a), i % 6 ? 4 : 13, "#ffecb5", a);
      }
    });
  }
  function sortingHat(t, inline = false, idle = false) {
    const lev = idle ? 0.33 + 0.24 * sin(t * 2.5) : step(0.3, 1.6, t) * (1 - step(4.08, 5.29, t)),
      spark = idle ? 0.48 : step(1.1, 2.35, t) * (1 - step(4, 5.45, t));
    const col = colors[house];
    if (!inline) {
      chamber(t);
      g.fillStyle = "#03090d66";
      g.fillRect(0, 0, W, H);
    }
    if (inline) glow(720, 370, 266, 225, col, 0.38 * spark);
    else glow(720, 408, 516, 334, col, 0.22 + 0.23 * spark);
    glow(720, 587, 200, 23, "#07030a", 0.9, "source-over");
    const art = img.hat;
    const base = () => {
      g.beginPath();
      g.moveTo(-205, 93);
      g.lineTo(-124, 81);
      g.bezierCurveTo(-80, 80, -12, 51, 5, 68);
      g.quadraticCurveTo(90, 99, 148, 58);
      g.quadraticCurveTo(177, 55, 211, 73);
    };
    group(720, 394, 0, 1, () => {
      g.save();
      g.beginPath();
      g.rect(-143, 92, 267, 111);
      g.clip();
      g.drawImage(art, -200, -194, 400, 390);
      g.restore();
      path(
        "M-146 97L-69 69L124 69L128 89L-47 108Z",
        linear(0, 59, 0, 109, "#140905", "#6b3421", "#351910"),
        "#bf864c",
        2,
      );
    });
    if (lev > 0) spellCircle(t, 720, 465, 178 + 60 * lev, col);
    for (let i = 0; i < 85; i++) {
      let h = fract(t * 0.42 + rand(i)),
        a = i * 5.32 + t * 2 + h * 3;
      let x = 720 + (160 + 61 * h) * cos(a),
        y = 486 - h * 355 + 33 * sin(a);
      group(x, y, a, 1, () => star(0, 0, 3 + 6 * rand(i + 52), i % 3 ? col : "#fff0c7"), spark * sin(h * pi));
    }
    const rise = lev * (112 + 9 * sin(5 * t));
    const tilt = lev * (0.13 * sin(t * 4) + 0.22 * sin(t * 8) * exp(-((t - 2.45) ** 2) * 3));
    group(720, 394 - rise, tilt, 1, () => {
      g.shadowColor = "#010409aa";
      g.shadowBlur = 16;
      g.shadowOffsetY = 17;
      g.save();
      base();
      g.lineTo(210, -210);
      g.lineTo(-210, -210);
      g.closePath();
      g.clip();
      g.drawImage(art, -200, -194, 400, 390);
      g.restore();
    });
    const reveal = idle ? 0 : step(2.15, 2.63, t);
    if (reveal) {
      spray(720, 391, t - 2.16, 132, 0.76);
      group(
        720,
        388 - 20 * reveal,
        0,
        reveal,
        () => {
          glow(0, 0, 139, 152, col, 0.84);
          g.drawImage(img[houseNames[house].toLowerCase()], -51, -65, 102, 128);
        },
        reveal * (1 - step(3.8, 4.34, t)),
      );
      if (!inline) plaque(reveal, 720, 620, houseNames[house], "YOUR HOUSE HAS BEEN CHOSEN");
    }
    if (!inline) vignette();
  }

  function candle(x, y, len, r, t, key) {
    const breath = sin(4.2 * t + key) * 0.58 + sin(8.33 * t + key * 0.5) * 0.25 + 0.17 * cos(t * 16 + key);
    group(x, y + 17 * sin(t * 1.65 + key), 0.038 * sin(t + key), 1, () => {
      glow(0, -21, r * 6, r * 7, "#f58a22", 0.44 + breath * 0.29);
      glow(0, -28, r * 3, r * 4, "#ffc234", 0.47 + breath * 0.27);
      g.shadowColor = "#08020480";
      g.shadowBlur = 16;
      g.shadowOffsetY = 7;
      g.beginPath();
      g.moveTo(-r, 0);
      g.lineTo(-r, len);
      g.bezierCurveTo(-r, len + 9, r, len + 9, r, len);
      g.lineTo(r, 0);
      paint(linear(-r, 0, r, 0, "#6e3b1f", "#be8144", "#fcd98f", "#e8b571", "#b97e47", "#734222"));
      g.shadowColor = "transparent";
      g.fillStyle = linear(0, 0, 0, len, "#fff49bed", "#feb6494d", "#67300844", "#2a0e066b");
      g.fillRect(-r, 0, r * 2, len);
      for (let i = 0; i < 8; i++) {
        const xx = r * (1.8 * rand(i + key) - 0.9),
          yy = (0.12 + 0.66 * rand(i + key * 11)) * len,
          ww = 0.12 * r * rand(i) + 1.5;
        g.beginPath();
        g.moveTo(xx - ww, 0);
        g.lineTo(xx - ww * 0.83, yy - 6);
        g.bezierCurveTo(xx - ww * 2, yy + 6, xx + ww * 2, yy + 6, xx + ww * 0.83, yy - 6);
        g.lineTo(xx + ww, 0);
        paint(linear(xx - ww, 0, xx + ww, 0, "#93512688", "#fff1bead", "#fcd19388", "#86482077"));
      }
      oval(0, 0, r, 5.6, "#f3b459", "#ffe38a", 1.8);
      oval(0, 0, r * 0.67, 4, "#fff5bb");
      g.beginPath();
      g.moveTo(0, 1);
      g.quadraticCurveTo(2, -6, -1.5, -14);
      paint(null, "#431a0a", 2.8);
      group(0, -6, 0.26 * breath, ((0.97 + 0.23 * breath) * r) / 22, () => {
        g.shadowColor = "#ffad32";
        g.shadowBlur = 26;
        path(
          "M0 -58 C7 -30 23 -5 0 1 C-22 -2 -6 -27 0 -58",
          linear(0, -58, 0, 0, "#ffd528", "#ff8826", "#fffca4", "#ffe590", "#486ffc"),
        );
        g.shadowBlur = 8;
        path("M0 -40 Q14 -3 0 -3 Q-14 -5 0 -40", "#fffedd");
      });
      glow(0, -26, r * 1.1, 44, "#ffeb99", 0.4 + breath * 0.15);
    });
  }

  // One clock for all scenes. Pause the background during a film and while the tab is hidden.
  const enabled = () => document.body.classList.contains("scene-motion");
  const layers = [];
  let queued = false,
    previous = null,
    film = null,
    dialog;
  function requestFrame() {
    if (!queued && !document.hidden && enabled()) {
      queued = true;
      requestAnimationFrame(frame);
    }
  }
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const layer = layers.find((l) => l.target === entry.target);
      layer.visible = entry.isIntersecting;
    }
    requestFrame();
  });
  function layer(target, draw, fps = 0) {
    const item = {
      target,
      draw,
      ctx: target.getContext("2d"),
      visible: false,
      elapsed: 0,
      interval: fps ? 1 / fps : 0,
      nextDraw: 0,
    };
    layers.push(item);
    visibility.observe(target);
    return item;
  }
  function render(item) {
    g = item.ctx;
    g.save();
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    item.draw(item.elapsed);
    g.restore();
  }
  function frame(now) {
    queued = false;
    if (document.hidden || !enabled()) {
      previous = null;
      return;
    }
    if (previous !== null && now - previous < 31) {
      requestFrame();
      return;
    }
    const dt = previous === null ? 0 : Math.min(0.2, (now - previous) / 1000);
    previous = now;
    if (film) {
      film.elapsed += dt;
      render(film);
      if (film.elapsed >= film.duration) closeFilm();
      requestFrame();
      return;
    }
    let active = false;
    for (const item of layers) {
      if (!item.visible) continue;
      item.elapsed += dt;
      if (!item.interval || item.elapsed >= item.nextDraw) {
        render(item);
        item.nextDraw = item.elapsed + item.interval - 0.003;
      }
      active = true;
    }
    if (active) requestFrame();
    else previous = null;
  }
  function closeFilm() {
    film = null;
    if (dialog?.open) dialog.close();
    requestFrame();
  }
  function play(draw, duration, label, actions = null) {
    if (!enabled() || film) return;
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.className = "magic-film";
      dialog.innerHTML =
        '<div><canvas width="1440" height="720" aria-hidden="true"></canvas></div><button type="button" autofocus>Skip animation</button>';
      document.body.append(dialog);
      dialog.querySelector("button").addEventListener("click", closeFilm);
      dialog.addEventListener("cancel", closeFilm);
    }
    dialog.querySelector(".artifact-actions")?.remove();
    dialog.classList.toggle("artifact-film", !!actions);
    const close = dialog.querySelector("button");
    close.textContent = actions ? "Close" : "Skip animation";
    if (actions) {
      close.before(actions);
      actions.querySelector("[data-replay]")?.addEventListener("click", () => {
        if (film) film.elapsed = 0;
      });
    }
    dialog.setAttribute("aria-label", label);
    film = { draw, duration, elapsed: 0, ctx: dialog.querySelector("canvas").getContext("2d") };
    render(film);
    dialog.showModal();
    if (!actions) document.dispatchEvent(new CustomEvent("hw:film", { detail: dialog }));
    requestFrame();
  }
  const controls = [];
  function enableControl(button, action) {
    controls.push(button);
    button.addEventListener("click", action);
    button.hidden = !enabled();
  }
  function update() {
    const on = enabled();
    for (const button of controls) button.hidden = !on;
    if (!on) closeFilm();
    for (const item of layers) {
      if (!on && item.reset) item.reset();
      if (!on) render(item);
    }
    requestFrame();
  }
  document.addEventListener("hackwarts:effects", update);
  document.addEventListener("visibilitychange", () => {
    previous = null;
    requestFrame();
  });
  window.addEventListener("pagehide", closeFilm);

  async function load(files) {
    await Promise.all(
      Object.entries(files).map(async ([key, name]) => {
        if (img[key]) return;
        const art = new Image();
        art.src = "assets/img/" + name + ".webp";
        await art.decode();
        img[key] = art;
      }),
    );
  }

  // The castle's lit windows and the printed path use the hero artwork's coordinates.
  function horizon(target, w, h, t, mobile) {
    const width = target.clientWidth;
    const unit = Math.min(w / 850, h / 347);
    const lumos = target.parentElement.classList.contains("lumos");
    const hour = new Date().getHours();
    const night = hour < 6 || hour >= 18;
    const sky = night && !lumos ? "#92bcf9" : "#ffce74";
    const x = mobile ? 0.825 : 0.905,
      y = mobile ? 0.039 : 0.164;
    glow(w * x, h * y, w * 0.105, h * 0.2, sky, (lumos ? 0.55 : 0.13) + 0.05 * sin(t));
    // Faint drifting clouds and snow. Keep the wordmark and CTAs clear.
    for (let i = 0; i < 8; i++) {
      const p = fract(t * 0.023 + rand(25 + i));
      glow(
        w * (0.61 + 0.48 * p),
        h * ((mobile ? 0.03 : 0.12) + rand(i + 1) * 0.17),
        w * 0.075,
        h * 0.046,
        sky,
        0.1 * sin(pi * p),
      );
    }
    for (let i = 0; i < 50; i++) {
      const p = fract(t * (0.045 + 0.065 * rand(i + 55)) + rand(i + 1));
      const px = (0.66 + 0.34 * rand(i + 84)) * w + sin(i + t * 0.6) * 9 * unit;
      oval(
        px,
        p * h * (mobile ? 0.2 : 0.63),
        unit * (0.35 + rand(3 + i)),
        unit * 0.95,
        "rgba(255,235,190," + 0.6 * sin(p * pi) + ")",
      );
    }
    if (mobile) {
      for (let i = 0; i < 5; i++)
        glow(
          w * (0.84 + i * 0.022),
          h * 0.103,
          w * 0.009,
          h * 0.011,
          "#ff981e",
          0.55 + 0.38 * sin(i * 3 + t * 2),
        );
      return;
    }
    if (width <= 1024) return;
    g.save();
    g.scale(w / 850, h / 347);
    for (const [i, wx] of [649, 655, 661, 668, 675, 682, 690, 698, 706, 725, 731, 737, 749, 759].entries()) {
      const wy = wx < 720 ? 134 - (wx - 649) * 0.23 : 134 + (wx - 725) * 0.23;
      const power = 0.52 + 0.27 * sin(t * 2 + i * 9) + 0.2 * cos(0.84 * t + i);
      glow(wx, wy, 7, 12, "#ff871c", power);
      glow(wx, wy, 2.6, 6, "#ffe995", power);
    }
    // A distant bird crosses the moon, alternating flaps with gliding.
    const p = fract((t + 1) / 22);
    if (p < 0.45) {
      const u = p / 0.45;
      group(
        864 - u * 300,
        67 - 44 * sin(pi * u) + 4 * cos(t),
        -0.09,
        1 - 0.39 * u,
        () => {
          const lift = sin(t * 6) * 9 * clamp(1.5 + 2 * cos(t * 1.5)) - 3;
          oval(0, 0, 3.2, 4, "#171615");
          for (const side of [-1, 1]) {
            g.save();
            g.scale(side, 1);
            path("M0 1 Q9 " + (lift - 5) + " 19 " + lift + " Q10 " + (lift + 2) + " 3 4Z", "#171615");
            g.restore();
          }
        },
        step(0, 0.05, u) * (1 - step(0.77, 1, u)),
      );
    }
    const progress = fract(t / 12);
    for (const [i, [px, py]] of [
      [165, 277],
      [184, 287],
      [202, 292],
      [225, 310],
      [249, 314],
      [268, 325],
      [302, 320],
      [336, 321],
      [366, 324],
      [396, 332],
      [427, 325],
      [459, 321],
      [496, 316],
      [530, 310],
      [560, 309],
      [588, 315],
      [620, 312],
      [649, 302],
      [665, 297],
      [688, 278],
    ].entries()) {
      const strength = clamp(1 - abs(progress - (i + 1) / 22) * 12);
      if (strength > 0) {
        glow(px, py, 18, 10, "#ff920c", strength * 0.9);
        star(px - 1, py - 4, 3 * strength, "#fff0b6");
      }
    }
    g.restore();
  }
  function home() {
    const target = $(".candlelight");
    const resize = new ResizeObserver(() => {
      target.width = Math.min(2100, Math.round(target.clientWidth * devicePixelRatio));
      target.height = Math.round((target.width * target.clientHeight) / Math.max(1, target.clientWidth));
    });
    resize.observe(target);
    layer(target, (t) => {
      const w = target.width,
        h = target.height;
      const mobile = window.matchMedia("(max-width: 640px)").matches;
      if (!target.parentElement.classList.contains("lake-ready")) horizon(target, w, h, t, mobile);
      const scale = Math.min(w / 1440, h / 610);
      if (mobile) {
        glow(w * 0.11, h * 0.07, w * 0.1, w * 0.13, "#ffb33b", 0.42 + 0.17 * sin(t * 5));
      } else if (target.clientWidth > 1024) {
        // Light the illustrated wicks along the edge of the map.
        for (const [x, y] of [
          [0.12, 0.215],
          [0.152, 0.12],
          [0.192, 0.045],
          [0.227, 0.148],
          [0.247, 0.092],
        ])
          glow(w * x, h * y, w * 0.033, w * 0.042, "#ffa43a", 0.39 + 0.28 * sin(t * 5 + x * 190));
      }
      const positions = mobile
        ? [
            [0.148, 0.261, 76, 14],
            [0.958, 0.268, 105, 17],
            [0.898, 0.223, 70, 12],
          ]
        : [
            [0.268, 0.194, 80, 14],
            [0.098, 0.14, 74, 12],
            [0.983, 0.079, 108, 17],
            [0.952, 0.275, 83, 13],
            [0.916, 0.227, 67, 11],
          ];
      for (const [x, y, len, r] of positions) {
        group(w * x, h * y, 0, scale * (mobile ? 1.24 : 0.72), () =>
          candle(0, 0, len, r, t, Math.round(1000 * x)),
        );
      }
    });
  }
  async function sorting() {
    await load({
      hat: "academy-hat",
      ...Object.fromEntries(houseNames.map((n) => [n.toLowerCase(), "banner-" + n.toLowerCase()])),
    });
    const target = $(".sorting-art canvas");
    const select = () => {
      house = Math.max(0, houseNames.indexOf($("input[name=track]:checked")?.value));
    };
    select();
    let revealing = false;
    const hatLayer = layer(target, (t) => {
      if (t >= 5.5) revealing = false;
      // Keep the rising hat inside the space reserved for the original illustration.
      const zoom = 0.82 - (revealing ? 0.11 * step(0, 1.5, t) * (1 - step(4.05, 5.5, t)) : 0);
      g.translate(285, 625);
      g.scale(zoom, zoom);
      g.translate(-720, -591);
      sortingHat(t, true, !revealing);
    });
    hatLayer.reset = () => {
      revealing = false;
    };
    target.hidden = false;
    function reveal() {
      if (!enabled()) return;
      select();
      hatLayer.elapsed = 0;
      revealing = true;
      requestFrame();
    }
    $("#track-options").addEventListener("click", (e) => {
      if (e.target.matches("input[name=track]")) reveal();
    });
    $("#track-options").addEventListener("change", reveal);
    await load({ hall: "tournament-hall" });
    enableControl($("#watch-sort"), () => {
      select();
      hatLayer.reset();
      play(sortingHat, 6, "Sorting ceremony for the house of " + houseNames[house]);
    });
  }
  async function eventPage() {
    document.querySelectorAll(".brazier-flank").forEach((target, i) => {
      const item = layer(target, (t) => {
        const power = 0.96 + 0.36 * (0.5 - 0.5 * cos((TAU * t) / 4));
        torch(120, 273, 1.11, t, i ? 18.1 : 3.7, power);
        glow(120, 451, 105, 28, "#146bef", 0.29);
      });
      render(item);
    });
    await load({ cup: "grand-chalice" });
    const target = $("#goblet-stage canvas");
    const panel = $("#receipt-panel");
    const gobletLayer = layer(target, (t) => {
      // Map the 280 x 381 chalice onto the existing stone platform.
      g.translate(400 - 720, 520 - 591);
      const flash = step(1.05, 1.31, t) * (1 - step(1.58, 3.55, t));
      chalice(t, flash, true);
      glow(720, 325, 380, 300, "#a3f1ff", exp(-abs(t - 1.28) * 12));
      spray(720, 328, t - 1.13, 320, 1.45, true);
      spray(720, 317, t - 1.44, 180, 1.25, true);
    });
    gobletLayer.reset = () => {
      gobletLayer.elapsed = 5;
    };
    if (!enabled() || panel.dataset.autoplay) gobletLayer.reset();
    render(gobletLayer);
    target.hidden = false;
    enableControl($("#light-goblet"), () => {
      gobletLayer.elapsed = 0.95;
      requestFrame();
    });
  }
  async function setupDelivery() {
    const panel = $("#receipt-panel");
    const submitted = panel && !panel.hidden;
    if (submitted) {
      receipt = JSON.parse(sessionStorage.getItem("hw_receipt"));
      if (!receipt?.reference) return;
    } else {
      receipt = { preview: true, team: "Hackwarts", reference: "PREVIEW" };
    }
    await load({
      paper: "letter-stock",
      crest: "masthead-crest",
      hall: "tournament-hall",
      cup: "grand-chalice",
    });

    let pass;
    if (receipt.demo && window.HWPass) {
      try {
        const team = JSON.parse(localStorage.getItem("hw_demo_entries") || "[]").find(
          (e) => e.reference === receipt.reference,
        );
        if (team) {
          const card = surface(1320, 720);
          window.HWPass(card)(team);
          pass = card;
        }
      } catch {
        /* The receipt and delivery film still work without a stored demo card. */
      }
    }
    const delivery = () => {
      if (!submitted) {
        receipt.track = $("input[name=track]:checked")?.value || "Innovate";
        receipt.team = $("#r-team")?.value.trim() || "Hackwarts";
        letterTexture = closedLetter = null;
      }
      let cueIndex = 0;
      const cues = [
        [0.62, "paper"],
        [2.36, "seal"],
        [5.26, "flame"],
        [6.64, "bell"],
      ];
      play(
        (t) => {
          const elapsed = t < 1.4 ? (t * 0.52) / 1.4 : t - 0.88;

          registration(elapsed);
          if (pass && elapsed > 7.38) {
            const reveal = step(7.38, 8.12, elapsed);
            g.fillStyle = "rgba(3,12,16," + 0.88 * reveal + ")";
            g.fillRect(0, 0, W, H);
            const size = window.innerWidth <= 640 ? 0.64 : 0.79;
            group(
              720,
              345 + 110 * (1 - reveal),
              -0.04 * (1 - reveal),
              size * reveal,
              () => g.drawImage(pass, -660, -360),
              reveal,
            );
          }
          if (cueIndex < cues.length && elapsed >= cues[cueIndex][0]) {
            document.dispatchEvent(new CustomEvent("hw:sound", { detail: cues[cueIndex++][1] }));
          }
        },
        pass ? 12 : 9.2,
        (receipt.preview ? "Sample entry " : receipt.demo ? "Demo entry " : "Entry ") +
          receipt.reference +
          " is sealed and delivered to the goblet.",
      );
    };
    if (submitted) {
      enableControl($("#replay-delivery"), delivery);
      if (panel.dataset.autoplay === "true") delivery();
    } else {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "delivery-preview";
      button.setAttribute("aria-haspopup", "dialog");
      button.textContent = "▶ Preview delivery";
      $(".flow-lead").append(button);
      enableControl(button, delivery);
    }
  }
  const init = { home, register: sorting, event: eventPage }[document.body.dataset.page];
  if (init && window.IntersectionObserver && surface(1, 1).getContext("2d")) {
    // The static image fallbacks are installed by art.js on DOMContentLoaded.
    document.addEventListener(
      "DOMContentLoaded",
      () => {
        window
          .HWArtifacts?.({
            brush: {
              get ctx() {
                return g;
              },
              set ctx(value) {
                g = value;
              },
            },
            $,
            W,
            H,
            pi,
            TAU,
            sin,
            cos,
            abs,
            pow,
            sqrt,
            exp,
            clamp,
            mix,
            step,
            fract,
            rand,
            surface,
            group,
            stops,
            linear,
            oval,
            paint,
            path,
            poly,
            text,
            glow,
            star,
            brass,
            layer,
            enabled,
            load,
            img,
            play,
            houseNames,
          })
          .catch((error) => console.warn("Artifact animation unavailable.", error));
      },
      { once: true },
    );
    Promise.resolve()
      .then(init)
      .then(update)
      .then(() => {
        if ($(".flow-lead")) return setupDelivery();
      })
      .catch((error) => console.warn("Some magic effects are unavailable.", error));
  }
})();
