(() => {
  "use strict";
  let g;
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
        data[k] = 255;
        data[k + 1] = 42 + 165 * bright + veil * 185;
        data[k + 2] = 6 + 170 * pow(bright, 4);
        data[k + 3] = 255 * alpha;
      }
    }
    q.putImageData(buf, 0, 0);
    glow(x, y - h * 0.27, r * 2.1, h * 0.71, "#df4100", 0.65 * power);
    glow(x, y - h * 0.09, r * 1.58, h * 0.37, "#ff8209", 0.58 * power);
    g.save();
    g.globalCompositeOperation = "screen";
    g.drawImage(c, x - 1.74 * r, y - h, 3.48 * r, h + 2);
    g.restore();
    glow(x, y - 3, r * 1.06, 13, "#ffd040", 0.85);
    for (let i = 0; i < 24; i++) {
      let k = seed + i * 535,
        l = fract(t * (0.48 + rand(k) * 0.53) + rand(k + 10)),
        xx = x + r * ((rand(k + 6) - 0.5) * 2.2 + 0.23 * sin(6 * l + i + t)),
        yy = y - h * l;
      g.fillStyle = "rgba(255,172,51," + (1 - l) * 0.93 + ")";
      g.fillRect(xx, yy, 1 + rand(k + 1) * 1.8, 2 + rand(k + 7) * 4);
    }
  }

  const gold = "#ffda81",
    cream = "#fff2bb",
    ink = "#482310",
    line = (d, c = ink, w = 1) => path(d, null, c, w);
  function rect(x, y, w, h, c) {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  }
  function off(w, h, fn) {
    let orig = g,
      c = surface(w, h);
    g = c.getContext("2d");
    fn();
    g = orig;
    return c;
  }
  function bevel(x, y, w, h) {
    rect(
      x,
      y,
      w,
      h,
      linear(0, y, 0, y + h, "#542304", "#ffd670", "#fff9ce", "#c77922", "#643208", "#f3b855", "#48200a"),
    );
  }
  function gleam(x, y, r, a = 1) {
    glow(x, y, r * 3, r * 3, "#ff9f14", 0.54 * a);
    group(
      x,
      y,
      0,
      1,
      () => {
        star(0, 0, r, cream);
        star(0, 0, r * 0.48, "#fff", 0.785);
      },
      a,
    );
  }

  function compass(x, y, r) {
    group(x, y, 0, r / 95, () => {
      for (let k of [44, 52, 68, 71]) oval(0, 0, k, k, null, ink, k === 68 ? 2 : 1);
      for (let i = 0; i < 64; i++) group(0, 0, (i * TAU) / 64, 1, () => line("M0 -68 v" + (i % 4 ? 5 : 13)));
      for (let i = 0; i < 16; i++)
        group(0, 0, (i * TAU) / 16, i % 4 ? (i % 2 ? 0.48 : 0.77) : 1, () => {
          poly(
            [
              [0, -97],
              [-11, -13],
              [0, 0],
              [11, -13],
            ],
            "#f9dca0",
            ink,
            1.6,
          );
          poly(
            [
              [0, -97],
              [-11, -13],
              [0, 0],
            ],
            ink,
          );
        });
      oval(0, 0, 11, 11, "#d0954c", ink, 3);
      oval(0, 0, 4, 4, ink);
      ["N", "E", "S", "W"].forEach((l, i) =>
        text(l, 111 * sin((i * pi) / 2), 6 - 111 * cos((i * pi) / 2), 19, ink, "bold"),
      );
    });
  }
  function castle(x, y, s) {
    group(x, y, 0, s, () => {
      g.lineWidth = 1.6;
      for (let i = 0; i < 11; i++) {
        let px = (i - 5) * 16,
          h = 44 + 73 * (1 - abs(i - 5) / 6) * (0.35 + rand(33 + i)),
          r = i === 5 ? 14 : 10;
        group(px, 0, 0, 1, () => {
          rect(-r, -h, r * 2, h, "#dcaf6f");
          rect(-r, -h, r * 0.7, h, "#935935");
          g.strokeStyle = ink;
          g.strokeRect(-r, -h, r * 2, h);
          poly(
            [
              [-r - 3, -h],
              [0, -h - r * 3.6],
              [r + 3, -h],
            ],
            ink,
          );
          line("M0 " + (-h - 4 * r) + "v-6l14 4-14 3", ink, 1.4);
          for (let j = 10; j < h - 5; j += 13) {
            rect(0, -h + j, 3, 7, ink);
            rect(6, -h + j, 2, 7, ink);
          }
        });
      }
      path("M-98 0L-70 -22L-45 -14L-22 -31L0 -46L32 -25L49 -30L97 0Z", ink);
      path("M-11 0V-14Q0 -36 11 -14V0", "#efc083");
    });
  }

  const enabled = () => document.body.classList.contains("scene-motion"),
    mobile = () => matchMedia("(max-width:660px)").matches;
  const img = {};
  let time = 0,
    visible = false,
    last = 0,
    pending = false,
    render;
  const world = $("[data-landscape]");
  function wake() {
    if (!pending && render && !document.hidden && (visible || $("#lake-view[open]"))) {
      pending = true;
      requestAnimationFrame(loop);
    }
  }
  function loop(now) {
    pending = false;
    if (document.hidden || (!visible && !$("#lake-view[open]"))) return;
    const moving = enabled();
    if (moving && now - last < 39) {
      wake();
      return;
    }
    const dt = moving ? Math.min((now - last) / 1000, 0.08) : 0;
    last = now;
    time += dt;
    g = world.getContext("2d");
    g.save();
    render(time, dt);
    g.restore();
    if (moving) wake();
  }
  async function start() {
    if ($("#reg-form")) {
      writing($("#reg-form"));
      return;
    }
    if (!world) return;
    const [key, file, init] = {
      home: ["castle", "lakeside-castle", lakeside],
      room: ["room", "common-room", lounge],
      event: ["paper", "letter-stock", express],
    }[document.body.dataset.page];
    const image = new Image();
    image.src = "assets/img/" + file + ".webp";
    await image.decode();
    img[key] = image;
    g = world.getContext("2d");
    render = init(world);
    world.closest("[data-stage]").classList.add("scene-ready");
    document.addEventListener("hackwarts:effects", wake);
    document.addEventListener("visibilitychange", wake);
    addEventListener("resize", wake);
    new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        wake();
      },
      { rootMargin: "80px" },
    ).observe(world);
  }
  start().catch((e) => console.warn("Landscape unavailable", e));
  // Atmospheric planes, water and foreground silhouettes
  function pine(x, y, h, color) {
    group(x, y, 0, h / 160, () => {
      rect(-1, -153, 2, 158, color);
      for (let k = 1; k < 23; k++) {
        const v = k / 22,
          w = (3 + v * 26) * (0.64 + 0.48 * rand(k * x)),
          a = -160 + v * 145;
        poly(
          [
            [0, a - 17],
            [-w * 0.68, a - 1],
            [-w * 0.52, a],
            [-w, a + 8],
            [-w * 0.62, a + 6],
            [-w * 0.82, a + 11],
            [0, a + 3],
            [w * 0.85, a + 13],
            [w * 0.68, a + 7],
            [w, a + 9],
            [w * 0.4, a - 5],
          ],
          color,
        );
      }
    });
  }

  function writing(form) {
    let feather,
      editingEmail = false,
      active = null,
      age = 0,
      frame = 0;
    function penArt() {
      if (feather) return;
      feather = off(256, 592, () => {
        g.translate(105, 569);
        path("M0 0 L-13 -55 Q-2 -80 -7 -135 L7 -135 Q3 -70 13 -55 Z", brass(0, 15), "#51280d", 1.8);
        path("M0 0V-34", null, "#1a0a08", 2);
        oval(0, -32, 3, 4, "#321009");
        for (let y of [-58, -62, -107, -114]) bevel(-14, y, 28, 6);
        const spine = (u) => [62 * u ** 2 + 5 * sin(u * 7), -90 - 451 * u];
        const shape = (u, s, b) => {
          let [x, y] = spine(u);
          const f = pow(Math.max(0, sin(u * pi)), 0.75) * (1.2 - 0.34 * u) * b;
          return [x + f * (s < 0 ? -79 : 54), y - f * (55 + 91 * u) + b * 6 * sin(3.9 * u)];
        };
        for (let s of [-1, 1]) {
          for (let i = 0; i < 640; i++) {
            let u = i / 640,
              [x, y] = spine(u),
              shrink = 0;
            for (const v of s === 1 ? [0.11, 0.19, 0.5, 0.66, 0.72] : [0.13, 0.4, 0.54, 0.84])
              shrink += 0.49 * exp(-abs(v - u) * 175);
            let [X, Y] = shape(u, s, (1 - shrink) * (0.965 + 0.035 * rand(i)));
            let c = linear(
              x,
              y,
              X,
              Y,
              "#082021",
              "#185748",
              "#297361",
              "#154441",
              "#092d2c",
              s === 1 ? "#c49749" : "#5d8064",
            );
            g.beginPath();
            g.moveTo(x, y);
            g.quadraticCurveTo(X * 0.67 + x * 0.33, Y * 0.4 + y * 0.6, X, Y);
            g.strokeStyle = c;
            g.lineWidth = 3;
            g.stroke();
            g.strokeStyle = i % 12 === 0 ? "#ecba6dbe" : i % 4 === 0 ? "#050f15a0" : "#ffefbb34";
            g.lineWidth = 0.63;
            g.stroke();
          }
        }
        path(
          "M0 -87Q5 -362 66 -545 Q7 -335 6 -87Z",
          linear(0, -90, 56, -540, "#965d1c", "#fff8c9", "#fbce76", "#9f6426"),
        );
        for (let j = 0; j < 4; j++) star(9 + rand(j * 4) * 24, -178 - j * 68, 10, cream);
        oval(1, -99, 12, 18, brass(0, 13));
        oval(0, -102, 7, 10, "#0a563f", "#ffce76", 2);
        star(-2, -105, 6, "#fff7c6");
      });
    }

    const pen = surface(1, 1);
    pen.className = "entry-quill";
    pen.setAttribute("aria-hidden", "true");
    const match = "input:not([type]),input[type=text],input[type=email]";
    function draw() {
      frame = 0;
      if (!active || !enabled() || !active.offsetWidth) {
        pen.remove();
        return;
      }
      const field = active.closest(".field");
      if (!field) return;
      if (pen.parentElement !== field) field.append(pen);
      const w = active.offsetWidth,
        h = active.offsetHeight;
      const ratio = Math.min(2, devicePixelRatio);
      pen.style.left = active.offsetLeft + "px";
      pen.style.top = active.offsetTop + "px";
      pen.style.width = w + "px";
      pen.style.height = h + "px";
      pen.width = w * ratio;
      pen.height = h * ratio;
      g = pen.getContext("2d");
      g.scale(ratio, ratio);
      // Clip all artwork to the input. Hide the nib when editing inside existing text.
      const css = getComputedStyle(active),
        value = active.value;
      if (editingEmail || (active.selectionStart !== null && active.selectionStart < value.length)) return;
      g.font = css.font || [css.fontWeight, css.fontSize, css.fontFamily].join(" ");
      const offset = parseFloat(css.paddingLeft) + parseFloat(css.borderLeftWidth);
      if (!value && g.measureText(active.placeholder).width + offset + 10 > w - 76) return;
      const tip = value ? offset + g.measureText(value).width + 5 - active.scrollLeft : w - 76;
      const x = Math.max(offset, Math.min(w - 32, tip));
      const size = Math.min((w - x - 4) / 570, h / 298, 0.127);
      const u = Math.min(1, (performance.now() - age) / 340);
      const pressure = sin(u * pi);
      penArt();
      group(x, h * 0.69 + pressure * 1.6, 1.43 + 0.045 * sin(u * TAU) * pressure, size, () => {
        g.shadowBlur = 2;
        g.shadowColor = "#3a1d1255";
        g.shadowOffsetY = 2;
        g.drawImage(feather, -105, -569);
      });
      if (u < 1) {
        glow(x, h * 0.69, 12, 12, "#ef980b", 1 - u);
        star(x, h * 0.69, 6 * (1 - u), cream);
        schedule();
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    const resize = new ResizeObserver(schedule);
    form.addEventListener("focusin", (e) => {
      if (!e.target.matches(match)) return;
      active = e.target;
      editingEmail = false;
      active.closest(".field")?.classList.remove("signed-field");
      resize.observe(active);
      age = performance.now();
      schedule();
    });
    form.addEventListener("focusout", (e) => {
      if (e.target !== active) return;
      if (active.value.trim() && active.validity.valid)
        active.closest(".field")?.classList.add("signed-field");
      resize.disconnect();
      active = null;
      pen.remove();
    });
    // Email fields don't expose selectionStart. Avoid drawing over text during edits.
    function emailEdit(e) {
      if (active?.type === "email" && active.value) {
        editingEmail = e.key !== "End";
        schedule();
      }
    }
    form.addEventListener("pointerdown", emailEdit);
    form.addEventListener("keydown", (e) => {
      if (["Home", "ArrowLeft", "ArrowRight", "End"].includes(e.key)) emailEdit(e);
    });
    form.addEventListener("input", (e) => {
      if (active?.type === "email" && (!active.value || (e.data && active.value.endsWith(e.data))))
        editingEmail = false;
      age = performance.now();
      schedule();
    });
    form.addEventListener("scroll", schedule, true);
    document.addEventListener("selectionchange", () => {
      if (active) schedule();
    });
    document.addEventListener("hackwarts:effects", schedule);
  }
  function lakeside(world) {
    const hero = $(".home-hero"),
      moon = $(".moon-switch"),
      viewer = $("#lake-view"),
      view = viewer.querySelector("canvas"),
      zoom = view.getContext("2d");
    const aim = { x: 0, y: 0 },
      target = { x: 0, y: 0 };
    let day = hero.classList.contains("lumos"),
      transition;
    const scapes = new Map();
    function prepareSky(day) {
      if (scapes.has(day)) return scapes.get(day);
      const sky = off(1640, 690, () => {
        rect(
          0,
          0,
          1640,
          690,
          linear(
            0,
            0,
            0,
            580,
            ...(day
              ? ["#597794", "#ccaea1", "#ffce8a", "#ffedb9", "#e49256"]
              : ["#03091b", "#0b2344", "#184066", "#6686a7", "#d0a895"]),
          ),
        );
        if (!day)
          for (let i = 0; i < 970; i++) {
            const x = rand(i) * 1640,
              y = rand(350 + i) * 478;
            oval(
              x,
              y,
              0.28 + rand(877 + i),
              0.3 + rand(877 + i),
              "rgba(223,239,255," + (0.28 + 0.53 * rand(936 + i)) + ")",
            );
          }
        glow(460, 223, 400, 332, day ? "#ff9612" : "#64abff", 0.48);
      });
      const moon = off(270, 270, () => {
        group(135, 135, 0, 1, () => {
          oval(0, 0, 64, 64, linear(-39, -48, 33, 55, "#ffffef", day ? "#ffeb80" : "#c0e0ff"));
          g.save();
          g.clip();
          if (!day)
            for (let i = 0; i < 470; i++) {
              const r = rand(i) * 9;
              oval(
                rand(387 + i) * 130 - 65,
                rand(i * 72) * 130 - 65,
                r,
                r * 0.86,
                i % 2 ? "#46567618" : "#ffffff2f",
              );
            }
          g.restore();
          glow(0, 0, 120, 120, day ? "#ffba51" : "#afe1ff", day ? 0.74 : 0.17);
        });
      });
      const cloud = off(950, 290, () => {
        let im = g.createImageData(950, 290);
        for (let y = 0; y < 290; y++)
          for (let x = 0; x < 950; x++) {
            let v = 0,
              a = 0.64;
            for (let k = 1; k <= 32; k *= 2) {
              v += a * n2((x * k) / 116, (y * k) / 35);
              a *= 0.53;
            }
            const i = (y * 950 + x) * 4,
              m = clamp((v - 0.54) * 3) * sin((y * pi) / 290) ** 1.5 * (0.36 + (0.64 * y) / 290);
            im.data.set(day ? [255, 244, 208, 136 * m] : [164, 206, 240, 124 * m], i);
          }
        g.putImageData(im, 0, 0);
      });
      const ranges = Array.from({ length: 3 }, (_, i) =>
        off(1680, 620, () => {
          const col = (day ? ["#ac7364", "#835554", "#3b3537"] : ["#36506c", "#192f47", "#0b1f2a"])[i];
          const height = (x) =>
            255 +
            82 * i +
            135 * sin((pi * x) / 1680) +
            120 * (n2(x / 164 + i * 9, 26) - 0.52) +
            51 * (n2(x / 45, 37 * i) - 0.45) +
            18 * n2(x / 8, 15);
          for (let x = 0; x < 1680; x += 2) {
            const y = height(x);
            rect(x, y, 2.2, 620 - y, col);
            if (i === 0)
              poly(
                [
                  [x, y],
                  [x + 4, height(x + 4)],
                  [x - 12, y + 24 * rand(x)],
                ],
                day ? "#ffe4af66" : "#c9ecff5e",
              );
            if (i === 2 && x % 4 === 0) pine(x, y + 8, 14 + rand(x * 3) * 46, col);
          }
          glow(770, 546, 940, 110, day ? "#ffb060" : "#7399ae", 0.48);
        }),
      );
      const trees = off(1720, 760, () => {
        for (let side = 0; side < 2; side++)
          group(side ? 1720 : 0, 0, 0, 1, () => {
            if (side) g.scale(-1, 1);
            for (let i = 0; i < 50; i++) {
              const x = rand(i + side * 4) * 540,
                h = (1 - x / 550) ** 2 * (570 * rand(i + 13) + 154) + 22;
              pine(x, 771, h, day ? "#261c1b" : "#020c12");
            }
          });
      });
      const result = { sky, cloud, ranges, trees, moon };
      scapes.set(day, result);
      return result;
    }
    const water = surface(W, H);
    function panorama(t, day) {
      const { sky, cloud, ranges, trees, moon } = prepareSky(day);
      const x = aim.x * 1.28 + 0.36 * sin(t * 0.32),
        y = aim.y + 0.28 * cos(t * 0.39);
      const level = 549 + 9 * y;
      g.drawImage(sky, -100 + 4 * x, -40 + 4 * y);
      const moonX = 998;
      g.drawImage(moon, moonX - 135 + 4 * x, 143 - 135 + 4 * y);
      glow(moonX, 143, 270, 240, day ? "#ffb035" : "#78baff", 0.12);
      if (!day)
        for (let i = 0; i < 32; i++)
          group(
            1440 * rand(i),
            320 * rand(9 + i),
            0,
            1,
            () => star(0, 0, 1.8 + 3 * rand(2 * i), cream),
            0.58 + 0.4 * cos(t * 2 + i),
          );
      let cx = ((t * 8) % 1900) - 1900 + 10 * x;
      for (let i = 0; i < 3; i++) g.drawImage(cloud, cx + i * 1900, 13 + y * 5, 1900, 520);
      for (let i = 0; i < 3; i++) g.drawImage(ranges[i], -120 + x * (8 + 6 * i), y * (5 + i * 3));
      // Distant flock crosses the skyline with staggered flight cycles.
      for (let i = 0; i < 7; i++) {
        const f = fract(t / 26 + 0.18 - 0.014 * i),
          fl = sin(10 * t + 6 * i) * 8;
        group(
          f * 1700 - 130,
          152 + sin(t * 0.64 + i * 1.4) * 12 + abs(3 - i) * 13 + sin(f * 7) * 35,
          0,
          0.54 + rand(i) * 0.63,
          () => {
            path(
              "M-13 " +
                fl +
                " Q-5 " +
                (fl * 0.6 - 4) +
                " 0 0 Q5 " +
                (fl * 0.6 - 4) +
                " 13 " +
                fl +
                " Q7 " +
                fl +
                " 0 4 Q-7 " +
                fl +
                " -13 " +
                fl,
              "#0d151e",
            );
          },
        );
      }
      const scale = 0.497;
      group(339 + x * 32, level - 983 * scale, 0, scale, () => {
        g.drawImage(img.castle, 0, 0);
        for (const [i, [wx, wy]] of [
          [305, 572],
          [306, 443],
          [695, 533],
          [783, 530],
          [944, 433],
          [943, 310],
          [427, 585],
          [735, 660],
          [1011, 464],
          [971, 623],
          [128, 574],
          [546, 593],
        ].entries()) {
          glow(
            wx,
            wy,
            78,
            106,
            "#ff9910",
            (0.15 + 0.39 * (0.5 + 0.5 * sin(t * 2 + i * 56))) * (day ? 0.35 : 1),
          );
        }
      });
      const q = water.getContext("2d");
      q.drawImage(g.canvas, 0, 0, W, H);
      const top = Math.floor(level);
      for (let row = top; row < H; row += 2) {
        const v = row - top,
          wave = (1 + v * 0.047) * (sin(v * 0.41 + t * 2) + sin(0.17 * v - t * 1.54) + sin(v * 4.5 + t));
        g.drawImage(water, 0, top - 3 - v * 1.43 + sin(v * 3 + t) * 2, 1440, 3, wave - 16, row, 1472, 2.05);
      }
      rect(
        0,
        top,
        W,
        H - top,
        linear(0, top, 0, H, ...(day ? ["#87434458", "#462834d6"] : ["#061d3685", "#04141fe0"])),
      );
      for (let i = 0; i < 320; i++) {
        const f = fract(rand(i) + t * 0.045),
          py = top + f * 168;
        const px = (i % 3 ? moonX : 820) + (rand(i + 15) - 0.5) * (55 + 330 * f) + sin(i + t) * 12;
        rect(px, py, rand(i + 46) * 31 + 3, 0.8, day ? "#ffce7b77" : i % 3 ? "#c4e9ff65" : "#ffbd643b");
      }
      for (let i = 0; i < 10; i++)
        glow(
          1640 * fract(rand(i) + 0.009 * t) - 90,
          level - 20 + sin(i) * 14,
          260,
          34,
          day ? "#ffe78f" : "#a8d9ff",
          0.105,
        );
      g.drawImage(trees, -140 + 72 * x, -9 + 23 * y);
      for (let i = 0; i < 58; i++) {
        const f = fract(rand(i) + t * 0.065);
        const ax = rand(i + 65) * 1440 + sin(t + i) * 26 + x * 82,
          ay = 738 - 260 * f;
        glow(ax, ay, 8, 8, "#ffac28", sin(f * pi) * 0.72);
        oval(ax, ay, 1.4, 1.4, "#fff5bf");
      }
      let v = g.createRadialGradient(720, 335, 392, 720, 335, 825);
      rect(0, 0, W, H, stops(v, ["#03050800", "#02070b77"]));
    }

    const lights = $("#scene-light");
    function caption() {
      lights.textContent = day ? "☾ Nox" : "☀ Lumos";
      $("#lake-switch").textContent = lights.textContent;
    }
    function move(e) {
      const b = e.currentTarget.getBoundingClientRect();
      target.x = clamp(1 - (2 * (e.clientX - b.left)) / b.width, -1, 1);
      target.y = clamp(1 - (2 * (e.clientY - b.top)) / b.height, -1, 1);
    }
    for (const box of [hero, view]) {
      box.addEventListener("pointermove", move);
      box.addEventListener("pointerleave", () => {
        target.x = target.y = 0;
      });
    }
    $("#lake-open").onclick = () => {
      viewer.showModal();
      zoom.drawImage(world, 0, 0);
      wake();
    };
    $("#lake-close").onclick = () => viewer.close();
    viewer.onclose = () => {
      target.x = target.y = 0;
      wake();
    };
    lights.onclick = $("#lake-switch").onclick = () => moon.click();
    function lighting() {
      if (day === hero.classList.contains("lumos")) return;
      day = !day;
      caption();
      if (enabled()) transition = { before: off(W, H, () => g.drawImage(world, 0, 0)), start: time };
      wake();
    }
    new MutationObserver(lighting).observe(hero, { attributeFilter: ["class"] });
    caption();
    hero.classList.add("lake-ready");
    if (location.hash === "#lake") $("#lake-open").click();
    return (t, dt) => {
      const amount = 1 - exp(-5 * dt);
      aim.x += (target.x - aim.x) * amount;
      aim.y += (target.y - aim.y) * amount;
      panorama(t, day);
      if (!enabled()) transition = null;
      if (transition) {
        let u = clamp((t - transition.start) / 1.2),
          R = 1550 * step(0, 1, u);
        g.save();
        g.beginPath();
        g.rect(0, 0, W, H);
        g.arc(998, 143, R, 0, TAU);
        g.clip("evenodd");
        g.drawImage(transition.before, 0, 0);
        g.restore();
        oval(998, 143, R, R, null, "#ffe29c", 3);
        for (let i = 0; i < 230; i++) {
          let a = pi * rand(i),
            r = R + sin(i + t * 5) * 32;
          gleam(998 + r * cos(a), 143 + r * sin(a), rand(i + 2) * 9, 0.8);
        }
        if (u >= 1) transition = null;
      }

      if (viewer.open) zoom.drawImage(world, 0, 0);
    };
  }
  function express(world) {
    let routeMap,
      trainBody,
      coach,
      distance = 0,
      goal = 0,
      run = false,
      drag = null;
    function metallic(x, y, w, h, colors) {
      rect(x, y, w, h, linear(0, y, 0, y + h, ...colors));
    }
    const ruby = ["#350e0c", "#9f2422", "#ed5e3b", "#aa2520", "#670c0d", "#27090b"],
      iron = ["#201a1a", "#7a7266", "#242221", "#0a0807", "#474037", "#140f0d"];
    function ring(x, y, w, h) {
      rect(x, y, w, h, brass(x + w / 2, w / 2));
    }
    function rivets(x, y, n, delta) {
      for (let i = 0; i < n; i++) {
        oval(x + i * delta, y, 2.6, 2.6, "#160e0a");
        oval(x + i * delta - 0.5, y - 0.5, 1.6, 1.6, "#f6b45b");
      }
    }
    function bogie(x, y, r, a) {
      group(x, y, a, r / 40, () => {
        oval(0, 0, 40, 40, "#100e0e", "#0b0807", 3);
        oval(0, 0, 37, 37, "#241911", "#b5a58e", 4);
        for (let k = 0; k < 14; k++)
          group(0, 0, (k * TAU) / 14, 1, () => {
            poly(
              [
                [-5, 0],
                [-2, 34],
                [2, 34],
                [5, 0],
              ],
              "#ae4530",
              "#5f1910",
              1,
            );
            rect(0, 11, 1, 20, "#e58958");
          });
        oval(0, 0, 33, 33, null, "#c95333", 3);
        oval(0, 0, 10, 10, brass(0, 10), "#180d09", 3);
        path("M-24 -19 Q0 -43 24 -19 L15 -13 Q0 -20 -15 -13Z", "#a7703e");
      });
    }
    function locomotive() {
      trainBody = off(465, 245, () => {
        rect(6, 150, 431, 38, "#181310");
        for (let i = 0; i < 9; i++) ring(18 + 46 * i, 157, 16, 24);
        rect(45, 58, 76, 100, "#691419");
        rect(3, 34, 136, 130, "#6e1210");
        metallic(4, 112, 128, 49, ruby);
        bevel(3, 110, 124, 5);
        for (let x of [14, 69]) {
          ring(x, 45, 47, 61);
          rect(x + 4, 49, 39, 53, linear(0, 45, 0, 105, "#3a2213", "#ec8030", "#ffda76"));
          for (let i = 0; i < 2; i++) rect(x + 15 + i * 15, 48, 3, 55, "#201912");
          rect(x + 2, 62, 42, 4, "#291613");
        }
        metallic(0, 23, 144, 16, iron);
        bevel(2, 37, 140, 4);
        for (const [x, y, w, h] of [
          [164, 60, 45, 33],
          [247, 66, 37, 22],
          [323, 23, 31, 74],
        ]) {
          oval(x + w / 2, y, w / 2, w * 0.32, brass(x + w / 2, w / 2), "#180d0b", 2);
          ring(x, y, w, h);
          bevel(x - 4, y + h - 11, w + 8, 9);
        }
        poly(
          [
            [312, 14],
            [366, 14],
            [353, 44],
            [324, 44],
          ],
          brass(339, 29),
          "#36200b",
          2,
        );
        metallic(310, 7, 58, 11, iron);
        bevel(310, 5, 58, 6);
        metallic(122, 80, 263, 83, ruby);
        metallic(316, 80, 73, 84, iron);
        for (let x of [125, 177, 231, 285, 313, 369, 381]) ring(x, 80, 9, 83);
        bevel(115, 117, 258, 5);
        bevel(117, 146, 245, 4);
        for (let x = 130; x < 362; x += 28) {
          oval(x, 120, 3.6, 3.6, "#4e2510", "#ffd275", 1);
        }
        for (let x of [61, 250]) {
          oval(x, 132 - (x === 250 ? 12 : 0), x === 61 ? 32 : 46, 15, "#581815", gold, 2);
          text(
            x === 61 ? "27" : "HACKWARTS",
            x,
            x === 61 ? 138 : 124,
            x === 61 ? 18 : 11,
            cream,
            "bold",
            0.8,
          );
        }
        oval(389, 122, 13, 44, "#1e1814", "#150d0a", 3);
        ring(385, 96, 19, 19);
        oval(405, 105, 6, 11, "#ffffb0", "#693715", 2);
        bevel(0, 161, 430, 9);
        rect(0, 169, 432, 14, "#501811");
        rivets(10, 175, 23, 18);
        for (let i = 0; i < 6; i++)
          poly(
            [
              [371 + i * 8, 184],
              [379 + i * 8, 184],
              [410 + i * 8, 216],
              [404 + i * 8, 216],
            ],
            "#422317",
            "#1a100c",
            2,
          );
        metallic(337, 183, 71, 25, iron);
        ring(337, 182, 8, 27);
        ring(401, 182, 7, 27);
        bevel(398, 215, 55, 6);
      });
      coach = off(337, 245, () => {
        rect(0, 152, 337, 36, "#171311");
        metallic(8, 50, 321, 114, ruby);
        metallic(1, 31, 333, 24, iron);
        bevel(3, 53, 330, 4);
        for (let x = 18; x < 316; x += 44) {
          ring(x, 65, 37, 59);
          rect(x + 3, 69, 31, 52, linear(0, 70, 0, 122, "#803112", "#ffce65", "#fff3a9"));
          rect(x + 3, 81, 31, 3, "#402419");
          rect(x + 17, 68, 3, 53, "#492819");
          path("M" + (x + 3) + " 70h9l-7 29Z", "#74221a");
        }
        for (let y of [129, 156]) bevel(8, y, 321, 4);
        text("THE  NIGHT  EXPRESS", 168, 149, 14, gold, "bold", 3);
        rivets(22, 169, 17, 18);
      });
    }
    function landscape() {
      if (routeMap) return;
      locomotive();
      routeMap = off(3550, 720, () => {
        for (let i = 0; i < 3; i++) g.drawImage(img.paper, i * 1440, 0, 1440, 720);
        rect(0, 0, 3550, 720, "#fff0cc4c");
        for (let i = 0; i < 120; i++) {
          let x = rand(i) * 3550,
            y = 380 + rand(60 + i) * 48,
            h = rand(87 + i) * 215 + 58;
          group(
            x,
            y,
            0,
            h / 240,
            () => {
              poly(
                [
                  [-205, 0],
                  [-48, -193],
                  [-26, -200],
                  [0, -240],
                  [85, -116],
                  [99, -118],
                  [196, 0],
                ],
                "#e3bc84",
                "#754727",
                2,
              );
              for (let j = 0; j < 25; j++) {
                let u = j / 25;
                path(
                  "M" +
                    -u * 163 +
                    " " +
                    (-226 + u * 218) +
                    "l" +
                    (46 + rand(j) * 40) +
                    " " +
                    43 * rand(j) +
                    "l31 30",
                  null,
                  "#83491b94",
                  1.6,
                );
              }
              poly(
                [
                  [0, -240],
                  [15, -174],
                  [45, -149],
                  [38, -153],
                  [85, -90],
                  [81, -134],
                ],
                "#73432680",
              );
            },
            0.72,
          );
        }
        for (let i = 0; i < 620; i++) {
          let x = rand(i + 50) * 3550;
          pine(x, 429 + rand(i) * 80, 30 + rand(i + 12) * 75, i % 2 ? "#6d4b2cbd" : "#51351ab3");
        }
        for (let x of [490, 1370, 2240, 3180]) castle(x, 390, 1.38);
        compass(1040, 190, 102);
        compass(2700, 190, 94);
        for (let i = 0; i < 25; i++) {
          const x = i * 150;
          rect(x - 40, 493, 46, 230, linear(x - 40, 0, x + 6, 0, "#422615", "#ac7340", "#593318"));
          path("M" + (x - 31) + " 493h151v112q-3 -77 -75 -77t-76 77Z", "#a57344", "#412714", 3);
          path("M" + (x + 2) + " 612q0 -85 57 -85q55 0 55 85", null, "#4f2914", 8);
          for (let k = 0; k < 14; k++) rect(x - 41, 511 + k * 16, 45, 1.6, "#583519");
          for (let k = 0; k < 11; k++) {
            let a = pi + (k * pi) / 10;
            group(x + 58 + 63 * cos(a), 600 + 70 * sin(a), a, 0.97, () => rect(-9, 0, 19, 2, "#56331e"));
          }
        }
        rect(0, 481, 3550, 29, "#714626");
        rect(0, 474, 3550, 11, "#281913");
        for (let x = 0; x < 3550; x += 21) rect(x, 486, 15, 9, "#23180f");
        rect(0, 473, 3550, 2, "#d89f57");
        for (let i = 0; i < 480; i++) pine(rand(i) * 3560, 767, 48 + rand(i + 43) * 112, "#3d2716");
      });
    }
    function drawTrain(t) {
      landscape();
      const scroll = distance * 2010,
        tx = 525 + distance * 408,
        x = tx - 227,
        ty = 474 - 237;
      g.drawImage(routeMap, -scroll, 0);
      const angle = -(tx + scroll) / 40;
      for (let i = 1; i <= 2; i++) {
        let bx = x - i * 335;
        g.drawImage(coach, bx, ty + 3);
        for (let dx of [45, 98, 235, 288]) bogie(bx + dx, 447, 26, (angle * 40) / 26);
        metallic(bx + 23, 442, 99, 8, iron);
        metallic(bx + 215, 442, 99, 8, iron);
      }
      g.drawImage(trainBody, x, ty + sin(angle * 2) * 0.9);
      const ax = x + 119;
      for (let i = 0; i < 3; i++) bogie(ax + i * 86, 434, 39, -angle);
      for (let dx of [34, 364, 405]) bogie(x + dx, 453, 20, -angle * 2);
      let px = ax + 20 * cos(angle),
        py = 434 - 20 * sin(angle);
      metallic(px - 10, py - 6, 194, 12, iron);
      group(px + 172, py, Math.atan2(432 - py, x + 355 - px - 172), 1, () =>
        metallic(0, -6, Math.hypot(x + 355 - px - 172, 432 - py), 12, iron),
      );
      for (let i = 0; i < 3; i++) oval(px + i * 86, py, 8, 8, brass(px + i * 86, 8), "#2e1e10", 2);
      glow(x + 404, ty + 105, 85, 43, "#ffb428", 0.61);
      for (let i = 0; i < 98; i++) {
        const p = fract(i / 98 + t * 0.31),
          xx = x + 340 - p * (280 + 70 * rand(i)) + sin(13 * p + i) * p * 44,
          yy = ty + 8 - p ** 0.7 * 142 + cos(i * 6 + t * 3) * 12 * p;
        glow(xx, yy, 18 + p * 51, 16 + p * 35, i % 3 ? "#513e30" : "#fcf3da", 0.36 * (1 - p), "source-over");
      }
      for (let i = 0; i < 19; i++)
        pine(fract(rand(i) - scroll / 815) * 1680 - 120, 815, 113 + rand(i + 13) * 111, "#2b1b10");
      const stop = Math.round(distance * 3);
      group(720, 75, 0, 1, () => {
        path("M-281 -37H281L261 0 281 37H-281L-261 0Z", "#531a1b", "#b4803c", 3);
        text(
          ["The departure", "Across the viaduct", "The final crossing", "Arrival at Hackwarts"][stop],
          0,
          11,
          mobile() ? 37 : 33,
          "#ffebbe",
          "bold",
        );
        for (let s of [-1, 1]) star(232 * s, 0, 14, gold);
      });
      rect(0, 563, W, 157, linear(0, 563, 0, 710, "#180d0600", "#1b0e05a4", "#140904ed", "#150803"));
      for (let i = 0; i < 4; i++) {
        const xx = mobile() ? 342 + i * 252 : 292 + i * 285;
        if (i < 3) {
          rect(xx, 635, mobile() ? 252 : 285, 4, "#cd9f5c");
          rect(xx, 635, clamp(distance * 3 - i) * (mobile() ? 252 : 285), 4, "#fff4ce");
        }
        oval(xx, 637, 13, 13, i <= Math.round(distance * 3) ? "#ae3126" : "#281810", gold, 3);
        text(["Entries", "Round 1", "Final", "Results"][i], xx, 690, mobile() ? 33 : 25, "#ffe5a7", "bold");
      }
    }

    const slider = $("#rail-progress"),
      play = $("#rail-play");
    function setRunning(v) {
      run = v;
      play.textContent = run ? "Pause train" : distance >= 0.999 ? "Replay ride" : "Play ride";
    }
    function scrub(v) {
      goal = clamp(v);
      distance = goal;
      setRunning(false);
      wake();
    }
    function scrollRide() {
      const b = world.getBoundingClientRect();
      if (run || drag || !enabled() || b.bottom < 0 || b.top > innerHeight) return;
      goal = clamp((innerHeight * 0.89 - b.top) / (innerHeight * 0.78 + b.height * 0.28));
    }
    addEventListener("scroll", scrollRide, { passive: true });
    scrollRide();
    distance = goal;
    slider.oninput = () => scrub(+slider.value / 1000);
    play.onclick = () => {
      if (distance >= 0.999) goal = distance = 0;
      setRunning(!run);
      wake();
    };
    world.onpointerdown = (e) => {
      world.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, v: distance };
    };
    world.onlostpointercapture = () => (drag = null);
    world.onpointermove = (e) => {
      if (drag) scrub(drag.v + (e.clientX - drag.x) / world.clientWidth);
    };
    document.addEventListener("hackwarts:effects", () => {
      setRunning(false);
      play.hidden = !enabled();
    });
    play.hidden = !enabled();
    return (t, dt) => {
      if (run) {
        goal = clamp(goal + dt * 0.064);
      }
      distance += (goal - distance) * (1 - exp(-10 * dt));
      if (abs(goal - distance) < 0.001) distance = goal;
      if (distance === 1) setRunning(false);
      slider.value = Math.round(distance * 1000);
      drawTrain(t);
    };
  }
  function lounge() {
    let hearth = 1;
    function room(t) {
      g.drawImage(img.room, 0, 0, W, H);
      const flare = 0.94 + 0.095 * sin(6 * t) + 0.09 * sin(13.2 * t + 2) + 0.03 * sin(23 * t);
      if (hearth) {
        const intensity = hearth === 2 ? 1.35 : 1;
        glow(774, 374, 296, 239, "#ff6d17", 0.23 * flare * intensity);
        fire(776, 381, 44, 101 * flare * intensity, t, 4, 0.74, true);
        fire(751, 376, 18, 67 * (2 - flare) * intensity, t, 2, 0.67);
        fire(799, 384, 20, 61 * flare * intensity, t, 9, 0.65);
        glow(760, 500, 441, 75, "#ff6418", 0.18 * flare);
        for (let i = 0; i < 50; i++) {
          const u = fract(t * (0.21 + 0.27 * rand(i + 43)) + rand(i)),
            x = 774 + (rand(i * 6) - 0.5) * 106 + sin(t * 3 + i + u * 3) * 17,
            y = 378 - 126 * u;
          glow(x, y, 4, 4, "#ff7104", 0.71 * sin(pi * u));
          oval(x, y, 0.95, 1.6, "rgba(255,198,90," + sin(pi * u) + ")");
        }
      } else rect(0, 0, W, H, "#09142750");
      for (let [x, y, s] of [
        [1325, 375, 1],
        [1176, 272, 0.47],
        [636, 72, 0.36],
        [653, 97, 0.4],
        [617, 98, 0.45],
        [933, 111, 0.45],
        [863, 410, 0.45],
      ]) {
        const k = 0.68 + 0.15 * cos(x + 5 * t) + 0.13 * sin(15 * t + x);
        glow(x, y, 80 * s, 104 * s, "#ff9816", k);
        group(x, y + 16 * s, 0.12 * cos(t * 8 + x), s, () => {
          oval(0, -13, 4, 11 * k + 8, "#fff5c6");
          glow(0, -14, 24, 35, "#ffb21d", k);
        });
      }
      glow(1323, 669, 136, 63, "#ee7912", 0.26 * flare);
      for (let i = 0; i < 49; i++) {
        const x = 133 + rand(i + 90) * 239,
          y = 53 + fract(rand(i) + t * 0.047) * 262;
        if ((x < 228 || x > 254) && (y < 193 || x > 285)) oval(x + 5 * sin(i + t), y, 1, 1.35, "#e3f3ffb5");
      }
      for (let i = 0; i < 74; i++) {
        const p = fract(rand(66 + i) + t * 0.045),
          x = 1440 * rand(i * 6) + sin(i + p * 8) * 32,
          y = 610 - p * 415;
        glow(x, y, 3, 3, "#ffbc67", 0.67 * sin(pi * p));
      }
    }

    const fireButton = $("#hearth");
    fireButton.onclick = () => {
      hearth = (hearth + 1) % 3;
      fireButton.textContent = ["Embers", "Steady fire", "Roaring fire"][hearth];
      wake();
    };
    const area = $(".room-illustration");
    for (const link of area.querySelectorAll('a[href^="#"]')) {
      link.addEventListener("click", () => {
        const section = $(link.hash);
        section.focus({ preventScroll: true });
      });
    }
    return room;
  }
})();
