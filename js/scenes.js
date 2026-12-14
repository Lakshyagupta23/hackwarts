window.HWPages.scenes = function (scope) {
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
  const glowCache = new Map();
  function glow(x, y, w, h, col, op = 1, mode = "lighter") {
    if (op <= 0 || w <= 0 || h <= 0) return;
    g.save();
    g.globalCompositeOperation = mode;
    g.globalAlpha *= clamp(op);
    g.translate(x, y);
    g.scale(w, h);
    let r = glowCache.get(col);
    if (!r) {
      r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      r.addColorStop(0, col);
      r.addColorStop(0.42, col + "70");
      r.addColorStop(1, col + "00");
      glowCache.set(col, r);
    }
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
    const w = large ? 104 : 44,
      hh = large ? 124 : 62;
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
        data[k + 2] = 6 + 170 * bright * bright * bright * bright;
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

  const cream = "#fff2bb";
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

  const enabled = () => document.body.classList.contains("scene-motion");
  const img = {};
  let time = 0,
    visible = false,
    last = 0,
    pending = false,
    render;
  const world = $("[data-landscape]");
  const compact = matchMedia("(max-width: 640px)").matches;
  const castleFile = compact ? "lakeside-castle-small" : "lakeside-castle";
  const lowPower = compact || navigator.hardwareConcurrency <= 4 || navigator.connection?.saveData;
  const frameInterval = 1000 / (lowPower ? 20 : 30);
  let due = 0;
  function canDraw() {
    if (document.hidden || scope.signal.aborted) return false;
    const modal = $("dialog[open]");
    if (!modal) return visible;
    return modal.id === "lake-view" || (modal.id === "room-desk" && !$("#window")?.hidden);
  }
  function wake() {
    if (!pending && render && canDraw()) {
      pending = true;
      scope.frame(loop);
    }
  }
  function loop(now) {
    pending = false;
    if (!canDraw()) {
      last = due = 0;
      return;
    }
    const moving = enabled();
    if (moving && now < due - 1) {
      wake();
      return;
    }
    const dt = moving && last ? Math.min((now - last) / 1000, 0.08) : 0;
    due = (now - due > frameInterval ? now : due) + frameInterval;
    last = now;
    time += dt;
    g = world.getContext("2d");
    g.save();
    g.scale(world.width / W, world.height / H);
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
    // The opening frame is already present. Yield the main thread to the first paint.
    if ($(".home-hero") && location.hash !== "#lake") {
      await new Promise((resolve) => {
        if ("requestIdleCallback" in window) requestIdleCallback(() => resolve(), { timeout: 600 });
        else setTimeout(resolve, 60);
      });
      if (scope.signal.aborted) return;
    }
    const [key, file, init] = {
      home: ["castle", castleFile, lakeside],
      room: ["room", "common-room", lounge],
    }[document.body.dataset.page];
    const image = new Image();
    if (key === "castle") {
      // Have the browser choose a single supported encoding before fetching.
      const picture = document.createElement("picture");
      const source = document.createElement("source");
      source.type = "image/avif";
      source.srcset = "assets/img/" + file + ".avif";
      picture.append(source, image);
    }
    image.src = "assets/img/" + file + ".webp";
    await image.decode();
    if (scope.signal.aborted) return;
    img[key] = image;
    // Render the embedded lake at its displayed size. The expanded panorama
    // always gets the full resolution of its canvas.
    if (key === "castle") {
      function fit() {
        const width = $("#lake-view").open ? W :
          Math.min(W, Math.max(480, Math.ceil(world.clientWidth * Math.min(devicePixelRatio, 2) / 2) * 2));
        if (world.width !== width) {
          world.width = width;
          world.height = width / 2;
          wake();
        }
      }
      fit();
      scope.observe(new ResizeObserver(fit)).observe(world);
      scope.observe(new MutationObserver(fit)).observe($("#lake-view"), { attributeFilter: ["open"] });
    }
    g = world.getContext("2d");
    render = init(world);
    // Paint before exposing the interactive controls, also for a direct #lake visit.
    g.save();
    g.scale(world.width / W, world.height / H);
    render(0, 0);
    g.restore();
    world.closest("[data-stage]").classList.add("scene-ready");
    scope.listen(document, "hackwarts:effects", wake);
    scope.listen(document, "visibilitychange", wake);
    scope.listen(document, "close", wake, { capture: true });
    scope.listen(document, "hw:resume", wake);
    scope.listen(window, "resize", wake);
    scope
      .observe(
        new IntersectionObserver(
          ([entry]) => {
            visible = entry.isIntersecting;
            wake();
          },
          { threshold: 0 },
        ),
      )
      .observe(world);
  }
  start().catch((e) => console.warn("Landscape unavailable", e));
  // Atmospheric planes, water and foreground silhouettes
  const silhouettes = new Map();
  function pine(x, y, h, color) {
    group(x, y, 0, h / 160, () => {
      // Reuse a handful of silhouettes across the distant mountainside.
      const variant = Math.floor(rand(x) * 8);
      const key = color + variant;
      if (h < 65 && silhouettes.has(key)) {
        g.drawImage(silhouettes.get(key), -36, -172);
        return;
      }
      if (h < 65) {
        const tree = off(72, 180, () => {
          g.translate(36, 172);
          branches(variant + 1, color);
        });
        silhouettes.set(key, tree);
        g.drawImage(tree, -36, -172);
      } else branches(x, color);
    });
  }
  function branches(x, color) {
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
      if (!frame) frame = scope.frame(draw);
    }
    const resize = scope.observe(new ResizeObserver(schedule));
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
    scope.listen(document, "selectionchange", () => {
      if (active) schedule();
    });
    scope.listen(document, "hackwarts:effects", schedule);
  }
  function createPanorama(aim) {
    const scapes = new Map();
    // Paint the mist once per palette. Crossfade the ends of the noise
    // field so each bank can drift without a visible seam.
    function mistBank(day) {
      const w = 320,
        h = 64;
      const layer = surface(w, h);
      const ctx = layer.getContext("2d");
      const pixels = ctx.createImageData(w, h);
      const [r, g, b] = day ? [255, 224, 178] : [184, 218, 241];
      for (let row = 0; row < h; row++) {
        const v = row / h;
        const fade = sin(v * pi) ** 2;
        function field(x) {
          return 0.55 * n2(x * 6, v * 3) + 0.3 * n2(x * 16, v * 7) + 0.15 * n2(x * 51, v * 12);
        }
        for (let col = 0; col < w; col++) {
          const u = col / w;
          const cloud = u < 0.67 ? field(u) : mix(field(u), field(u - 1), step(0.67, 1, u));
          const density = step(0.22, 0.78, cloud) * fade;
          const index = 4 * (row * w + col);
          pixels.data[index] = r;
          pixels.data[index + 1] = g;
          pixels.data[index + 2] = b;
          pixels.data[index + 3] = 184 * density;
        }
      }
      ctx.putImageData(pixels, 0, 0);
      return layer;
    }
    function drift(layer, offset, top, width, height, alpha) {
      g.save();
      g.globalAlpha *= alpha;
      for (let left = fract(offset / width) * width - width; left < W; left += width)
        g.drawImage(layer, Math.round(left), top, width + 1, height);
      g.restore();
    }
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
      // The cloud bank is deliberately diffuse. Sample its noise on a coarser grid.
      const cloud = off(475, 145, () => {
        const im = g.createImageData(475, 145);
        for (let y = 0; y < 145; y++) {
          const fade = sin((y * pi) / 145) ** 1.5 * (0.36 + (0.64 * y) / 145);
          for (let x = 0; x < 475; x++) {
            let v = 0,
              a = 0.64;
            for (let k = 1; k <= 32; k *= 2) {
              v += a * n2((x * k) / 58, (y * k) / 17.5);
              a *= 0.53;
            }
            const i = (y * 475 + x) * 4;
            im.data[i] = day ? 255 : 164;
            im.data[i + 1] = day ? 244 : 206;
            im.data[i + 2] = day ? 208 : 240;
            im.data[i + 3] = (day ? 136 : 124) * clamp((v - 0.54) * 3) * fade;
          }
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
      const result = { sky, cloud, ranges, trees, moon, mist: mistBank(day) };
      scapes.set(day, result);
      return result;
    }
    const water = surface(W, 284);
    function panorama(t, day) {
      const { sky, cloud, ranges, trees, moon, mist } = prepareSky(day);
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
      const breeze = document.body.classList.contains("magic") ? t : 0;
      drift(mist, breeze * 9 + x * 20, level - 185, 1860, 224, 0.68);
      const scale = 0.497;
      group(339 + x * 32, level - 983 * scale, 0, scale, () => {
        g.drawImage(img.castle, 0, 0, 1536, 1024);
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
      const top = Math.floor(level);
      // Only the band above the waterline can appear in the reflection.
      const q = water.getContext("2d"), pixelScale = g.canvas.height / H;
      q.drawImage(g.canvas, 0, (top - water.height) * pixelScale, g.canvas.width,
        water.height * pixelScale, 0, 0, W, water.height);
      const strip = pixelScale < 0.6 ? 4 : 3;
      for (let row = top; row < H; row += strip) {
        const v = row - top,
          wave = (1 + v * 0.047) * (sin(v * 0.41 + t * 2) + sin(0.17 * v - t * 1.54) + sin(v * 4.5 + t));
        g.drawImage(water, 0, water.height - 5 - v * 1.43 + sin(v * 3 + t) * 2, W, 4, wave - 16, row, 1472, strip + 0.05);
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
      drift(mist, 470 - breeze * 14 + x * 43, level - 118, 1550, 172, 0.55);
      drift(mist, 840 + breeze * 21 + x * 57, level - 42, 1330, 112, 0.32);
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

    return panorama;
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
    const panorama = createPanorama(aim);
    const tower = $(".tower-door");
    tower.hidden = false;
    function caption() {
      $("#lake-switch").textContent = day ? "☾ Nox" : "☀ Lumos";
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
    tower.onclick = () => {
      viewer.showModal();
      zoom.drawImage(world, 0, 0, W, H);
      wake();
    };
    $("#lake-close").onclick = () => viewer.close();
    viewer.onclose = () => {
      target.x = target.y = 0;
      wake();
    };
    $("#lake-switch").onclick = () => moon.click();
    function lighting() {
      if (day === hero.classList.contains("lumos")) return;
      day = !day;
      caption();
      if (enabled()) transition = { before: off(W, H, () => g.drawImage(world, 0, 0, W, H)), start: time };
      wake();
    }
    scope.observe(new MutationObserver(lighting)).observe(hero, { attributeFilter: ["class"] });
    caption();
    if (location.hash === "#lake") tower.click();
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

      if (viewer.open) zoom.drawImage(world, 0, 0, W, H);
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
    // The window reuses the same landscape as the home page, inside the room.
    const windowPanel = $("#window");
    const view = windowPanel.querySelector("canvas");
    let panorama;
    windowPanel.addEventListener("reveal", async () => {
      if (!panorama) {
        const image = new Image();
        image.src = "assets/img/" + castleFile + ".webp";
        try {
          await image.decode();
          if (scope.signal.aborted) return;
          img.castle = image;
          panorama = createPanorama({ x: 0, y: 0 });
        } catch {
          windowPanel.querySelector("p").textContent = "The lake view could not load.";
          return;
        }
      }
      windowPanel.querySelector("p").hidden = true;
      view.hidden = false;
      wake();
    });
    return (t) => {
      if (!$("#room-desk").open) room(t);
      if (panorama && !windowPanel.hidden && $("#room-desk").open) {
        const context = g;
        g = view.getContext("2d");
        panorama(t, false);
        g = context;
      }
    };
  }
};
