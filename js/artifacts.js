// Hackwarts interactive map, treasure chest, hourglass and house banners.
// All scenes share the renderer and visibility clock in magic.js.
"use strict";
window.HWArtifacts = async function ({
  brush,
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
  closeFilm,
  houseNames,
}) {
  const gold = "#ffda81",
    cream = "#fff2bb",
    ink = "#482310",
    line = (d, c = ink, w = 1) => path(d, null, c, w);
  function rect(x, y, w, h, c) {
    brush.ctx.fillStyle = c;
    brush.ctx.fillRect(x, y, w, h);
  }
  function off(w, h, fn) {
    let orig = brush.ctx,
      c = surface(w, h);
    brush.ctx = c.getContext("2d");
    fn();
    brush.ctx = orig;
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
  function hall(t, fire = 0) {
    brush.ctx.drawImage(back, 0, 0);
    glow(720, 350, 720, 470, "#ed6c12", fire * 0.45);
    glow(720, 592, 320, 36, "#ffae32", 0.14 + fire * 0.62);
    for (let i = 0; i < 96; i++) {
      let p = fract(rand(i * 66) - t / 8),
        x = rand(161 + i) * W + sin((t * pi) / 4 + i) * 25;
      const s = rand(i + 44) * 1.6 + 0.5;
      oval(
        x,
        p * 720,
        s,
        s,
        "rgba(255,212,122," + (0.42 + 0.4 * sin(t * pi * 0.75 + i * 3)) * sin(pi * p) + ")",
      );
    }
  }
  function rays(x, y, t, alpha, count = 25) {
    group(
      x,
      y,
      0,
      1,
      () => {
        brush.ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < count; i++) {
          let ang = (rand(i + 12) - 0.5) * 2.4 + 0.14 * sin(i + t * 2),
            h = 120 + rand(52 + i) * 350,
            w = rand(i * 2 + 5) * 65 + 10;
          group(
            0,
            0,
            ang,
            1,
            () =>
              poly(
                [
                  [0, 0],
                  [-w, -h],
                  [w, -h],
                ],
                linear(0, 0, 0, -h, "#ff920095", "#ff9c1d00"),
              ),
            0.25 + 0.22 * sin(i + t * 4),
          );
        }
      },
      alpha,
    );
  }
  function dust(x, y, t, amount, spread = 220, clr = "#ffce4e") {
    group(
      x,
      y,
      0,
      1,
      () => {
        for (let j = 1; j <= 110; j++) {
          let u = fract(t * (0.45 + rand(j) * 0.65) + rand(j + 64)),
            r = rand(100 + j) * 2 + 1;
          let px = spread * (rand(j * 51) - 0.5) * (1 + u) + sin(j + u * 8) * 16,
            py = -u * (115 + rand(j + 426) * 320);
          group(
            px,
            py,
            0,
            1,
            () => {
              glow(0, 0, 5 * r, 5 * r, clr, 0.5);
              if (j % 4 === 1) star(0, 0, 3 * r, cream);
              else oval(0, 0, r, r, cream);
            },
            sin(u * pi),
          );
        }
      },
      amount,
    );
  }
  const art = img;
  let back, paper, route, atlas, cloths, weave;
  function prepareHall() {
    if (back) return;
    back = off(W, H, () => {
      brush.ctx.drawImage(art.hall, -360, 0, 2160, 720);
      rect(0, 0, W, H, "#08050ad6".slice(0, -2) + "64");
      let vign = brush.ctx.createRadialGradient(720, 337, 170, 720, 337, 810);
      rect(0, 0, W, H, stops(vign, ["#05061324", "#0a080c3d", "#030410d8"]));
    });
  }
  function preparePaper() {
    if (atlas) return;
    paper = off(W, H, () => {
      brush.ctx.drawImage(art.paper, 0, 0, W, H);
      rect(0, 0, W, H, "#fff2d153");
      for (let i = 0; i < 46000; i++)
        rect(W * rand(i + 5), H * rand(i * 4), rand(i * 29) * 3, 1, i % 2 ? "#68301120" : "#ffffdb42");
    });
    prepareMap();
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
      brush.ctx.lineWidth = 1.6;
      for (let i = 0; i < 11; i++) {
        let px = (i - 5) * 16,
          h = 44 + 73 * (1 - abs(i - 5) / 6) * (0.35 + rand(33 + i)),
          r = i === 5 ? 14 : 10;
        group(px, 0, 0, 1, () => {
          rect(-r, -h, r * 2, h, "#dcaf6f");
          rect(-r, -h, r * 0.7, h, "#935935");
          brush.ctx.strokeStyle = ink;
          brush.ctx.strokeRect(-r, -h, r * 2, h);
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
  function prepareMap() {
    route = document.createElementNS("http://www.w3.org/2000/svg", "path");
    route.setAttribute(
      "d",
      "M165 525 C255 420 334 586 432 424 S540 240 662 356 S781 522 920 421 S981 227 1114 258 S1210 352 1297 213",
    );
    atlas = off(W, H, () => {
      brush.ctx.drawImage(paper, 0, 0);
      brush.ctx.lineJoin = "round";
      for (let j = 0; j < 200; j++) {
        const x = rand(j * 88) * W,
          y = rand(j * 45 + 33) * H;
        oval(x, y, rand(j) * 55, rand(j * 11) * 28, "#78301808");
      }
      for (let j = 0; j < 18; j++) {
        let x = rand(j + 456) * 1290 + 60,
          y = rand(j + 67) * 530 + 82;
        for (let k = 0; k < 60; k++) {
          let a = rand(k + 99 * j) * TAU,
            r = rand(k + 323) * 66;
          group(x + cos(a) * r * 2, y + sin(a) * r * 0.65, 0, 1, () => line("M0 0l3 -1 6 1", "#7546153b", 1));
        }
      }
      for (let x of [355, 720, 1085]) {
        rect(
          x - 47,
          0,
          94,
          H,
          linear(x - 47, 0, x + 47, 0, "#41160100", "#6a300732", "#fff4cb73", "#41160100"),
        );
        rect(x - 1, 0, 2, H, "#78391345");
      }
      for (let y of [27, 32, 43, 677, 688, 693]) rect(0, y, W, y === 32 || y === 688 ? 3 : 1, ink);
      for (let k = 0; k < 2; k++) for (let x = 40; x < W; x += 22) star(x, k ? 683 : 38, 5, ink);
      // River and engraved water lines
      const river = "M785 0C781 194 969 177 862 268 S640 318 676 485 S530 550 529 729";
      line(river, "#713e24", 36);
      line(river, "#c2b180", 32);
      for (let i = -10; i <= 10; i += 5) group(i, 0, 0, 1, () => line(river, "#6a53357a", 1));
      for (const [x, y, n, range] of [
        [53, 345, 15, 297],
        [295, 193, 11, 289],
        [967, 154, 10, 206],
        [983, 607, 18, 400],
        [278, 650, 9, 195],
      ]) {
        for (let i = 0; i < n; i++) {
          let a = rand(i + y),
            sz = 38 + a * 64;
          group(
            x + (i * range) / n,
            y + 26 * rand(i + y * 3),
            0,
            sz / 80,
            () => {
              poly(
                [
                  [-49, 1],
                  [-20, -41],
                  [-14, -39],
                  [0, -74],
                  [26, -39],
                  [44, 1],
                ],
                "#e5bd82",
                "#674122",
                1.6,
              );
              brush.ctx.save();
              brush.ctx.clip();
              for (let u = 0; u < 37; u += 2)
                line("M" + u + " " + (-70 + u * 1.6) + "l-5 12 10 12-3 9", "#683916", 1.3);
              for (let j = 0; j < 49; j++) {
                const a = rand(j + 17) * 37 - 42,
                  b = -rand(j + 39) * 63;
                line("M" + a + " " + b + " l-4 5", "#68391670", 1.1);
              }
              brush.ctx.restore();
              line("M-24 -31l10 -5 4 -12 6 6 5 -9 8 2");
            },
            0.79,
          );
        }
      }
      for (let [x, y, w, h, n] of [
        [80, 408, 210, 54, 55],
        [308, 323, 114, 80, 39],
        [483, 526, 88, 98, 49],
        [770, 577, 144, 68, 53],
        [1171, 427, 178, 71, 74],
        [924, 210, 58, 98, 33],
        [1140, 152, 47, 38, 17],
      ]) {
        for (let i = 0; i < n; i++)
          group(
            x + w * rand(i * 6 + x),
            y + (h * i) / n,
            0,
            0.35 + 0.77 * rand(i + x),
            () => {
              path(
                "M0 -42L-6 -28L-2 -29L-10 -18L-5 -20L-13 -6L0 -10L11 -6L4 -18L9 -16L3 -29L6 -26Z",
                "#49301b",
              );
              line("M0 -34V0", ink, 1.5);
              line("M-3 -4l-13 4", "#674121");
            },
            0.74,
          );
      }
      compass(188, 183, 96);
      castle(1285, 186, 0.74);
      castle(165, 488, 0.53);
      group(682, 366, 0.68, 1, () => {
        brush.ctx.lineWidth = 1.4;
        for (let i = -42; i <= 45; i += 8) {
          rect(i, -21, 8, 42, "#ddaa61");
          brush.ctx.strokeStyle = ink;
          brush.ctx.strokeRect(i, -21, 8, 42);
        }
      });
      for (let [s, x, y] of [
        ["The Great Hall", 202, 585],
        ["House Grounds", 556, 253],
        ["The Crossing", 659, 496],
        ["Prize Vault", 1243, 361],
      ]) {
        brush.ctx.font = "bold italic 24px Georgia";
        brush.ctx.lineWidth = 7;
        brush.ctx.strokeStyle = "#ebc78fb8";
        brush.ctx.textAlign = "center";
        brush.ctx.strokeText(s, x, y - 2);
        text(s, x, y, 24, "#f4ca91", "bold italic");
        text(s, x, y - 2, 24, ink, "bold italic");
      }
      group(731, 106, 0, 1, () => {
        rect(-232, -39, 464, 80, "#efc88d");
        brush.ctx.strokeStyle = ink;
        brush.ctx.lineWidth = 2;
        brush.ctx.strokeRect(-226, -34, 452, 70);
        text("The Marauder’s Map", 0, 13, 35, ink, "bold");
        for (let x of [-214, 214]) star(x, 0, 11, ink);
      });
      text("H A C K W A R T S", 708, 654, 15, ink, "bold", 3);
      let vign = brush.ctx.createRadialGradient(720, 338, 190, 720, 338, 818);
      rect(0, 0, W, H, stops(vign, ["#43130000", "#721e000a", "#6522003c", "#310801bf"]));
      for (let x of [72, 1368])
        for (let y of [60, 660])
          group(x, y, 0, 1, () => {
            brush.ctx.scale(x === 72 ? 1 : -1, y === 60 ? 1 : -1);
            line("M0 52V0H52M10 42V10H42M0 25Q45 29 20 2M50 4L73 4M4 50V73", ink, 2);
            star(0, 0, 14, ink);
          });
      for (let x of [0, 1440])
        group(x, 0, 0, 1, () => {
          if (x) brush.ctx.scale(-1, 1);
          rect(
            0,
            0,
            68,
            H,
            linear(
              0,
              0,
              68,
              0,
              "#51220b",
              "#b66b2c",
              "#ffe1a1",
              "#d1934a",
              "#713500",
              "#4521049c",
              "#48210000",
            ),
          );
        });
    });
  }

  function mapScene(t) {
    brush.ctx.drawImage(atlas, 0, 0);
    const L = route.getTotalLength(),
      p = step(0.26, 6.6, t),
      end = L * p,
      pt = (d) => route.getPointAtLength(clamp(d, 0, L));
    brush.ctx.save();
    brush.ctx.setLineDash([3, 9]);
    brush.ctx.strokeStyle = "#82442382";
    brush.ctx.lineWidth = 1.8;
    brush.ctx.stroke(new Path2D(route.getAttribute("d")));
    brush.ctx.restore();
    for (let i = 0; i < 61; i++) {
      let d = (L * i) / 60;
      if (d > end + 1) break;
      const v = pt(d),
        a = pt(d - 1),
        b = pt(d + 1),
        f = step(-3, 22, end - d);
      group(
        v.x,
        v.y,
        Math.atan2(b.y - a.y, b.x - a.x) + pi / 2,
        1.18 - 0.18 * f,
        () => {
          const side = i % 2 ? 1 : -1;
          brush.ctx.translate(7 * side, 0);
          brush.ctx.scale(side, 1);
          path(
            "M-4 1C-7 -4 -5 -12 0 -12C6 -12 6 -4 4 1L1 1Z M-4 5H4V9Q0 14 -4 9Z",
            f > 0.45 ? "#361909" : "#a85512",
          );
        },
        0.93,
      );
    }

    let v = pt(end);
    glow(v.x, v.y, 49, 49, "#ff8611", 0.51);
    gleam(v.x, v.y, 14 + 3 * sin(t * 8));
    for (let i = 1; i < 31; i++) {
      let k = fract(t * 1.3 + rand(i)),
        a = pt(end - k * 88);
      star(a.x + sin(i * 61) * 19 * k, a.y - k * 43 * rand(i + 6), 4 * (1 - k), cream);
    }
    const arrival = step(6.27, 6.8, t);
    if (arrival) {
      rays(1297, 209, t, arrival * 0.42);
      glow(1286, 175, 95, 75, "#ff8215", arrival * 0.72);
      gleam(1297, 206, 25, arrival);
      dust(1290, 215, t, arrival, 85);
    }
    for (const d of [0, 0.32, 0.62, 1]) {
      let a = pt(L * d);
      oval(a.x, a.y, 12, 12, null, "#882518", 2.5);
      oval(a.x, a.y, 6, 6, p >= d ? "#982418" : "#512613");
    }
  }

  const bronze = [
    "#391606",
    "#a34e0d",
    "#fed16b",
    "#fff6b8",
    "#a4500a",
    "#62310b",
    "#e49022",
    "#ffee92",
    "#713205",
  ];
  function jewel(x, y, r) {
    oval(x, y, r, r, "#442109", gold, 1.2);
    oval(x, y, r * 0.79, r * 0.79, linear(x, y - r, x, y + r, "#ffed93", "#d27717", "#6b2f07"));
    oval(x - r * 0.2, y - r * 0.3, r * 0.29, r * 0.24, cream);
  }
  function coin(x, y, r, ang, flip) {
    group(x, y, ang, r / 20, () => {
      const q = abs(cos(flip));
      oval(0, 3, 20, 18 * q + 1, "#ad5806", "#582507", 1.6);
      for (let i = -18; i < 20; i += 3) rect(i, 18 * q * sqrt(1 - (i * i) / 400), 1.4, 3, "#ffcf53");
      brush.ctx.scale(1, q + 0.02);
      oval(
        0,
        0,
        20,
        18,
        linear(-15, -20, 14, 17, "#9e4704", "#ffcc38", "#fffb99", "#f89807", "#a54303"),
        "#ffe88a",
        1.6,
      );
      oval(0, 0, 16, 14, null, "#a95c05", 1.2);
      oval(0, -1, 15, 13, null, "#fff6a2", 1.1);
      star(0, 0, 12, "#a75500");
      star(-1, -1, 10, "#ffe37a");
    });
  }
  function plate(w, h, arches) {
    rect(
      -w / 2,
      0,
      w,
      h,
      linear(-w / 2, 0, w / 2, 0, "#210b09", "#5f2210", "#3e1512", "#854223", "#3e170b", "#190e0a"),
    );
    for (let i = 0; i < 115; i++) {
      let y = h * rand(i + 8);
      rect(-w / 2 + rand(i * 29) * w * 0.25, y, w * 0.75, rand(i + 9) * 1.7, i % 2 ? "#16050945" : "#ffaf541c");
    }
    for (let i = 0; i < arches; i++) {
      group(-w / 2 + ((i + 0.5) * w) / arches, 0, 0, 1, () => {
        brush.ctx.scale(w / arches / 100, 1);
        const arch = "M-41 135V77Q-37 50 0 26 Q37 50 41 77V135Z";
        path(arch, linear(-44, 0, 36, 77, "#180a0a", "#371112", "#642812", "#351009"), "#280907", 12);
        line(arch, "#bf6620", 7);
        line(arch, "#ffdb74", 1.9);
        for (let j of [-1, 1])
          group(0, 0, 0, 1, () => {
            brush.ctx.scale(j, 1);
            line("M0 128V92Q0 74 28 62Q33 88 10 96L0 110", "#c4772a", 3);
            line("M4 127V113Q5 105 25 98L29 128", "#87431b", 2);
          });
        star(0, 68, 17, "#f6bb51");
        jewel(0, 68, 4);
      });
    }
    for (let x of [-w / 2 + 16, w / 2 - 16]) {
      rect(x - 15, 0, 30, h, brass(x, 15));
      for (let y = 8; y < h; y += 18) jewel(x, y, 4);
    }
    for (let y of [0, 135]) {
      bevel(-w / 2, y, w, 26);
      for (let x = -w / 2 + 11; x < w / 2; x += 17) jewel(x, y + 12, 3.6);
    }
    for (let x of [-w / 2 + 16, w / 2 - 16])
      for (let y of [14, 145]) {
        group(x, y, pi * 0.25, 1, () => {
          rect(-16, -16, 32, 32, linear(0, -16, 0, 16, ...bronze));
          jewel(0, 0, 8);
        });
      }
  }
  let hoard;
  const lids = [];
  const plates = new Map();
  function chest(t, mini = false) {
    const open = step(0.9, 2.6, t) * (1 - step(6.25, 7.65, t)),
      energy = open * (0.8 + 0.18 * sin(t * 5)),
      theta = 1.49 * open;
    if (!mini) hall(t, energy);
    glow(718, 583, 298, 30, "#010308", 0.99, "source-over");
    group(720, 425, 0, 0.92, () => {
      const A = 0.943,
        B = 0.333,
        C = 0.158,
        D = 0.97;
      const proj = (x, y, z) => [A * x - B * z, D * y + C * (B * x + A * z)];
      const lid = (x, phi) => {
        let y = -116 * sin(phi),
          z = 120 + 120 * cos(phi);
        return proj(x, y * cos(theta) - z * sin(theta), -120 + y * sin(theta) + z * cos(theta));
      };
      const span = (x1, x2, f, fn) => {
        let a = f(x1),
          b = f(x2);
        group(...a, 0, 1, () => {
          brush.ctx.transform((b[0] - a[0]) / (x2 - x1), (b[1] - a[1]) / (x2 - x1), 0, 1, 0, 0);
          brush.ctx.translate(-x1, 0);
          fn();
        });
      };
      glow(0, 174, 344, 34, "#060304", 1, "source-over");
      // rear edge, wooden cavity, and the mouth of the vault
      poly(
        [proj(-245, 0, -120), proj(245, 0, -120), proj(245, 0, 120), proj(-245, 0, 120)],
        "#250e05",
        "#c78336",
        12,
      );
      function paintLid() {
        const lidSide = [];
        for (let i = 0; i <= 44; i++) lidSide.push(lid(245, (pi * i) / 44));
        // Rolled metal hoops follow a cylindrical roof about a fixed back hinge.
        const segments = mini ? 15 : 42;
        for (let i = segments; i > 0; i--) {
          const f = (i * pi) / 42,
            k = ((i - 1) * pi) / segments;
          if (sin(k + 0.03 + theta - 0.25) < 0 && k > pi / 2) continue;
          let l = lid(-245, k),
            r = lid(245, k);
          const wood = linear(...l, ...r, "#210900", "#5d2110", "#873c19", "#411208", "#75321d", "#2a0c07");
          poly([l, r, lid(245, f), lid(-245, f)], wood, wood, 1.6);
          if (i % 4 === 0) poly([l, r], null, "#270e04", 2);
          for (let x of [-228, -106, 0, 106, 228]) {
            let a = lid(x - 14, k),
              b = lid(x + 14, k);
            const metal = linear(...a, ...b, ...bronze);
            poly([a, b, lid(x + 14, f), lid(x - 14, f)], metal, metal, 1.4);
            if (i % 5 === 0) jewel(...lid(x, f), 3.6);
          }
        }
        poly(lidSide, "#4a1c0b", "#e89627", 7);
        poly(lidSide, null, "#fff2ae", 1.5);
        let front = lid(0, 0),
          rear = lid(0, pi);
        if (front[1] < rear[1]) {
          const inside = [lid(-245, 0), lid(245, 0), lid(245, pi), lid(-245, pi)];
          poly(inside, linear(...front, ...rear, "#32120c", "#1e0804", "#5f2106", "#fab32c"), "#a95716", 11);
          poly(inside, null, "#ffc75d", 3);
          for (let x = -227; x <= 227; x += 27) poly([lid(x, 0), lid(x, pi)], null, "#230b0675", 2);
          group(...front, 0, 1, () => {
            brush.ctx.transform(A, B * C, (rear[0] - front[0]) / 215, (rear[1] - front[1]) / 215, 0, 0);
            for (let s of [1, 0.93]) {
              brush.ctx.strokeStyle = "#c2843c";
              brush.ctx.lineWidth = 2;
              brush.ctx.strokeRect(-225 * s, 107 - 85 * s, 450 * s, 170 * s);
            }
            for (let d of [-1, 1])
              group(0, 110, 0, 1, () => {
                brush.ctx.scale(d, 1);
                line(
                  "M54 0H180L200 -20M80 0Q123 -42 158 -18Q185 1 194 -48M80 0Q123 42 158 18Q185 -1 194 48",
                  "#ecad53",
                  2,
                );
                star(158, 0, 14, gold);
              });
            oval(0, 110, 48, 48, null, gold, 2);
            star(0, 110, 48, gold);
            star(0, 110, 36, "#d8861b", pi / 4);
            jewel(0, 110, 12);
          });
        }
        span(
          -245,
          245,
          (x) => lid(x, 0),
          () => {
            bevel(-245, -10, 490, 18);
            for (let x = -230; x <= 230; x += 20) jewel(x, 0, 4);
            path("M-29 -6L-15 -26H15L29 -6V10L0 33L-29 10Z", brass(0, 32), gold, 2);
            jewel(0, 0, 12);
          },
        );
      }
      // At rest the brass, wood and hinges are identical on every tick.
      if (mini && (open === 0 || open === 1)) {
        lids[open] ??= off(660, 510, () => {
          brush.ctx.translate(330, 400);
          paintLid();
        });
        brush.ctx.drawImage(lids[open], -330, -400);
      } else paintLid();
      if (open > 0) {
        group(
          0,
          0,
          0,
          1,
          () => {
            rays(0, -15, t, 1, mini ? 16 : 42);
            glow(0, -48, 285, 179, "#fa7900", 0.85);
            hoard ??= off(464, 144, () => {
              brush.ctx.translate(232, 94);
              for (let i = 0; i < 128; i++) {
                const x = rand(i + 357) * 407 - 204,
                  y = 21 - (1 - (x * x) / 61900) * rand(i + 94) * 80;
                coin(x, y, 13 + rand(i * 52) * 9, rand(i + 7) - 0.5, rand(i * 44) + 0.4);
              }
            });
            brush.ctx.drawImage(hoard, -232, -94);
          },
          step(0.12, 0.54, open),
        );
      }
      // Project carved panels onto the front and right faces.
      for (const side of [true, false]) {
        let p = side ? proj(245, 0, 0) : proj(0, 0, 120);
        group(...p, 0, 1, () => {
          brush.ctx.transform(side ? B : A, side ? -A * C : B * C, 0, D, 0, 0);
          const w = side ? 240 : 490;
          if (!plates.has(w))
            plates.set(
              w,
              off(w + 16, 177, () => {
                brush.ctx.translate(w / 2 + 8, 8);
                plate(w, 161, side ? 3 : 5);
              }),
            );
          brush.ctx.drawImage(plates.get(w), -w / 2 - 8, -8);
          if (!side) {
            path("M-43 8L-26 -4H26L43 8L36 51L0 80L-36 51Z", brass(0, 44), gold, 2);
            oval(0, 32, 24, 24, "#5f2a12", "#ffc35d", 4);
            oval(0, 32, 21, 21, brass(0, 22));
            path("M-4 31a8 8 0 1 1 8 0L8 45H-8Z", "#190a05");
          }
        });
      }
      if (open) {
        glow(-27, 1, 319, 98, "#ff9316", energy * 0.95);
        glow(0, -24, 188, 49, "#ffe451", open * 0.86);
        dust(0, -3, t, step(0.22, 0.85, open), 355);
        for (let i = 0; i < 18; i++) {
          let u = (t - 1.89 - 0.113 * i) / 2.28;
          if (u < 0 || u > 1) continue;
          let x = (rand(i + 36) - 0.5) * 298 + sin(u * 5 + i) * 60,
            y = -25 - 4 * u * (1 - u) * (143 + rand(i + 31) * 170);
          coin(x, y, 13 + 9 * rand(i + 63), u * 7 + i, i + u * 15);
          if (i % 3 === 1) gleam(x - 10, y - 7, 10);
        }
      }
      for (let i = 0; i < 6; i++) {
        let u = sin(t * 3 + i * 61);
        if (u > 0.58) gleam(...proj(-228 + 91 * i, 9, 120), 16, (u - 0.58) * 2);
      }
    });
  }

  const bulb = "M-4 0C-4 -39 -99 -69 -103 -151Q-104 -181 -85 -198H85Q104 -181 103 -151C99 -69 4 -39 4 0Z";

  const countFrom = Date.parse(window.HW_CONFIG.COUNTDOWN_FROM);
  const countTo = Date.parse(window.HW_CONFIG.EVENT_START);
  function liveSand(now) {
    const duration = countTo - countFrom;
    const remaining = Math.max(0, countTo - now);
    const fraction = clamp(remaining / duration);
    return { remaining, fraction, flow: now >= countFrom && remaining > 0 };
  }
  // Integrate the width of the actual glass. Invert the area curve instead of
  // dropping the surface by a fixed height through both the waist and the bowl.
  let areas;
  function measureSand() {
    const ctx = surface(1, 1).getContext("2d"),
      shape = new Path2D(bulb);
    areas = [0];
    for (let row = 0; row < 792; row++) {
      const y = -198 + (row + 0.5) / 4;
      let lo = 0,
        hi = 110;
      for (let k = 0; k < 13; k++) {
        const x = (lo + hi) / 2;
        if (ctx.isPointInPath(shape, x, y)) lo = x;
        else hi = x;
      }
      areas.push(areas[row] + lo / 2);
    }
  }
  function fillHeight(f) {
    const goal = areas[792] * clamp(f);
    let i = 0,
      j = 792;
    while (j - i > 1) {
      const m = (i + j) >> 1;
      if (areas[m] < goal) i = m;
      else j = m;
    }
    return -198 + (i + (goal - areas[i]) / (areas[j] - areas[i])) / 4;
  }
  let sandTexture;
  function lens(upper, f) {
    group(0, 0, upper ? 0 : pi, 1, () => {
      path(
        bulb,
        linear(
          -110,
          0,
          110,
          0,
          "#89caff6b",
          "#6dabce3d",
          "#ffffff0b",
          "#040c234b",
          "#ffe7bf11",
          "#99d8ff59",
          "#f2ffff73",
        ),
        "#fbe7ac99",
        3,
      );
      brush.ctx.save();
      brush.ctx.clip(new Path2D(bulb));
      if (f > 0) {
        const y = fillHeight(upper ? 1 - 0.67 * f : 0.67 * f);
        const depth = upper ? -y : y + 198;
        const fill = linear(-118, -198, 112, 0, "#a54802", "#ffdb65", "#ffd230", "#cc7309", "#ffed99");
        rect(-112, upper ? y : -198, 224, depth, fill);
        brush.ctx.beginPath();
        brush.ctx.rect(-112, upper ? y : -198, 224, depth);
        brush.ctx.clip();
        sandTexture ??= off(224, 198, () => {
          brush.ctx.translate(112, 198);
          for (let j = 0; j < 1450; j++) {
            const x = rand(96 + j) * 211 - 105,
              h = rand(j + 700) * 198 - 198;
            rect(x, h, 1.2 + rand(j + 49) * 1.4, 1.8, j % 2 ? "#a55e037e" : "#ffffcba6");
          }
        });
        brush.ctx.drawImage(sandTexture, -112, -198);
        oval(0, y, 125, Math.min(4, depth), "#fff094", "#ffb835", 1.7);
      }
      brush.ctx.restore();
      path("M-83 -185Q-121 -127 -34 -49 Q-100 -127 -66 -185Z", "#fffded6b");
      path("M70 -183Q104 -139 44 -57 Q117 -132 87 -187Z", "#fffbea4e");
      line("M-72 -85Q-103 -132 -94 -165", "#edffff", 2);
      line("M58 -73Q31 -42 14 -32", "#f3ffa881", 1.6);
    });
  }
  let clockFrame;
  function timepiece(t, state, mini = false) {
    if (!areas) measureSand();
    if (!mini) hall(t, 0.24);
    const { fraction, flow } = state;
    glow(720, 558, 195, 55, "#f9aa26", 0.18);
    glow(720, 591, 212, 23, "#030206", 0.9, "source-over");
    group(720, 345, 0, 1, () => {
      for (let x of [-97, 97]) rect(x - 7, -202, 14, 404, brass(x, 8));
      glow(0, 0, 256, 286, "#ef7b0c", 0.19);
      lens(true, fraction);
      lens(false, 1 - fraction);
      if (flow) {
        const len = -fillHeight(0.67 * (1 - fraction));
        group(0, 0, 0, 1, () => {
          line("M0 -4V" + len, "#ffc35288", 1);
          for (let i = 0; i < 28; i++) {
            const q = fract(t * 0.88 + rand(i)),
              x = (rand(i + 83) - 0.5) * (2 + q * 4);
            oval(x, q * q * len, 0.9, 1.75, i % 2 ? "#ffce35" : "#fff3ad");
          }
          glow(0, len, 22, 9, "#ffc536", 0.66);
          for (let j = 0; j < 7; j++) {
            const f = fract(t * 1.2 + rand(j + 93));
            oval((rand(j + 26) - 0.5) * f * 24, len - 6 * sin(pi * f), 0.85, 0.92, cream);
          }
        });
      }
      glow(0, 0, 62, 50, "#ffb21a", 0.56 + 0.18 * sin(5 * t));
      // Only the sand and highlights move. Reuse the metal frame at both sizes.
      clockFrame ??= off(360, 504, () => {
        brush.ctx.translate(180, 252);
        for (let side of [-1, 1]) {
          const x = side * 136;
          group(x, 0, 0, 1, () => {
            rect(-7, -216, 14, 432, brass(0, 7));
            for (let d of [1, -1])
              group(0, 0, d === 1 ? 0 : pi, 1, () => {
                path("M-14 198L-16 167 Q-5 151 -7 130 H7 Q5 151 16 167L14 198Z", brass(0, 15), "#653610", 1);
                for (const [y, w] of [
                  [198, 19],
                  [187, 17],
                  [165, 17],
                  [151, 12],
                  [138, 10],
                  [66, 10],
                  [55, 10],
                  [18, 13],
                ])
                  bevel(-w, y, w * 2, 7);
                path("M-7 32Q-19 16 -9 0Q-19 -16 -7 -32H7Q19 -16 9 0Q19 16 7 32Z", brass(0, 13));
              });
            jewel(0, 0, 14);
            star(0, 0, 26, gold);
            oval(0, 0, 6, 6, "#62e8cb");
          });
          group(0, 0, side > 0 ? 0 : pi, 1, () => {
            for (const [y, w, h] of [
              [192, 114, 9],
              [198, 128, 9],
              [205, 165, 8],
              [212, 155, 23],
              [231, 166, 10],
              [239, 153, 5],
            ]) {
              rect(-w, y, 2 * w, h, brass(0, w));
              bevel(-w, y - 1, 2 * w, 4);
            }
            for (let i = -9; i <= 9; i++) {
              let x = 151 * sin(i * 0.16);
              star(x, 223, i % 3 ? 5 : 9, "#421802");
              star(x - 1, 222, i % 3 ? 4 : 8, gold);
            }
            for (let x of [-137, 137]) jewel(x, 214, 10);
          });
        }
      });
      brush.ctx.drawImage(clockFrame, -180, -252);
      gleam(136, -164, 21, 0.76 + 0.24 * sin(t * 4));
      gleam(-110, 208, 13, 0.55 + 0.39 * cos(t * 6));
    });
    if (!mini)
      for (let i = 0; i < 36; i++) {
        let a = (TAU * i) / 36 + (t * pi) / 30,
          r = 326 - abs(cos(a)) * 59;
        const x = 720 + 1.18 * r * cos(a),
          y = 345 + 0.97 * r * sin(a);
        group(
          x,
          y,
          a,
          1,
          () => {
            if (i % 3) line("M0 0h8", "#efbc67", 1.8);
            else star(0, 0, 11, gold);
          },
          0.34 + 0.2 * sin(5 * t + i),
        );
      }
  }

  function shading(width, height) {
    const canvas = surface(width, height);
    const ctx = canvas.getContext("2d");
    return { canvas, ctx, pixels: ctx.createImageData(width, height) };
  }
  const fullShade = shading(64, 36);
  const houses = houseNames;
  function emblem(n) {
    const metal = linear(-85, -66, 49, 83, "#a65c13", "#ffeea2", "#e4a13a", "#ffefb1", "#c6841d");
    brush.ctx.shadowColor = "#150801bb";
    brush.ctx.shadowBlur = 6;
    brush.ctx.shadowOffsetY = 4;
    if (n === 0) {
      path(
        "M-28 -73L-54 -67L-49 -55L-35 -56L-47 -45L-27 -48L-31 -28L-71 -44L-73 -57L-83 -59L-79 -49L-91 -47L-83 -38L-87 -32L-69 -34L-25 -1L-43 8L-65 1L-76 -6L-83 1L-77 5L-89 11L-81 18L-65 13L-34 27L-7 15L7 34Q-9 26 -21 44L-38 72L-54 68L-60 79L-28 83L-12 59L8 55L25 50L36 69L28 83L18 82L12 91H44L54 65L39 34L42 18L17 -6L28 -29L19 -27L30 -50L20 -47L15 -68L0 -77L-14 -84L-26 -78Z",
        metal,
        gold,
        2,
      );
      line("M32 24C104 11 24 -53 61 -73C97 -91 91 -51 83 -51Q78 -67 70 -56Q64 -41 86 -34", gold, 7);
      path("M86 -34Q91 -29 94 -48Q99 -24 82 -22L85 -15L67 -25Z", metal);
      path(
        "M-25 -69l9 1-6 4ZM-10 -60Q15 -53 0 -32L0 -43L-18 -26L-7 -50L-17 -47Z M10 -7L-10 -23L4 -3L1 7Z",
        "#5e380f",
      );
      path("M-41 -89L-46 -105L-30 -98L-23 -112L-14 -98L-2 -104L-5 -89Z", metal);
    } else if (n === 1) {
      path(
        "M-98 21L-79 9Q-77 -6 -49 -8Q-22 -28 29 -74L91 -99Q67 -71 20 -55Q72 -70 86 -73Q50 -47 14 -38L68 -48Q41 -23 2 -18L46 -24Q33 -6 6 0Q15 10 23 23L74 44L43 46L65 64L20 42L41 69L-4 39Q-24 42 -43 19L-69 9Z",
        metal,
        gold,
        2,
      );
      for (let i = 0; i < 6; i++)
        line("M-40 0Q-31 " + (-8 - i * 4) + " " + (12 + i * 6) + " " + (-20 - i * 9), "#845313", 2);
      oval(-69, 3, 3, 3, "#29170a");
      line("M-24 33l-7 24-13 8m13 -8l9 12M-6 37l-1 24-12 7m12 -7l13 5", gold, 3);
    } else if (n === 2) {
      const coil = "M-41 -71 C50 -102 91 -43 17 -14 C-96 25 -52 100 27 75 C98 52 60 8 17 22 Q-7 29 3 45";
      line(coil, "#78450e", 27);
      line(coil, metal, 23);
      brush.ctx.shadowBlur = 0;
      brush.ctx.shadowOffsetY = 0;
      group(0, -5, 0, 1, () => line(coil, cream, 2));
      path("M-25 -83L-52 -91L-79 -76L-69 -68L-86 -53L-50 -53L-23 -68Z", metal, gold, 2);
      oval(-58, -74, 3, 3, ink);
      line("M-79 -59L-94 -56L-104 -60M-94 -56L-99 -48", gold, 2);
      path("M-7 41Q-1 59 24 40Q12 46 9 40Z", metal);
    } else {
      for (let i = 0; i < 16; i++)
        group(0, 0, (i * pi) / 8, i % 4 ? (i % 2 ? 0.48 : 0.71) : 1, () => {
          poly(
            [
              [0, 0],
              [-13, -16],
              [0, -107],
              [13, -16],
            ],
            metal,
            gold,
            1.3,
          );
          poly(
            [
              [0, -107],
              [0, 0],
              [13, -16],
            ],
            "#bc7a20",
          );
        });
      oval(0, 0, 22, 22, metal, cream, 2);
      star(0, 0, 20, cream);
    }
  }
  function prepareCloth() {
    // All four banners use the same weave. Paint the grain once instead of
    // submitting 74,160 individual rectangles as they scroll into view.
    const grain = off(244, 504, () => {
      const pixels = brush.ctx.createImageData(244, 504);
      for (let i = 0; i < 18540; i++) {
        const k = 4 * (Math.floor(rand(i * 19) * 244) + 244 * Math.floor(rand(i + 22) * 503));
        for (const j of [k, k + 976]) {
          pixels.data[j] = 3;
          pixels.data[j + 1] = 8;
          pixels.data[j + 2] = 21;
          pixels.data[j + 3] += 41;
        }
      }
      brush.ctx.putImageData(pixels, 0, 0);
    });
    cloths = houses.map((h, n) =>
      off(244, 504, () => {
        brush.ctx.save();
        brush.ctx.beginPath();
        brush.ctx.moveTo(4, 0);
        brush.ctx.lineTo(240, 0);
        brush.ctx.lineTo(240, 498);
        brush.ctx.lineTo(122, 418);
        brush.ctx.lineTo(4, 498);
        brush.ctx.closePath();
        brush.ctx.clip();
        const color = ["#105843", "#782031", "#18505a", "#21355d"][n];
        rect(0, 0, 244, 504, color);
        for (let y = 0; y < 505; y += 2) rect(0, y, 244, 1, "#09081039");
        for (let x = 0; x < 245; x += 3) rect(x, 0, 1, 502, "#ffe7ae10");
        brush.ctx.drawImage(grain, 0, 0);
        for (let a of [0, 1, 2]) {
          let m = [7, 15, 24][a];
          line(
            "M" +
              m +
              " 0V" +
              (501 - m * 1.85) +
              "L122 " +
              (418 - m * 1.36) +
              "L" +
              (244 - m) +
              " " +
              (501 - m * 1.85) +
              "V0",
            a === 2 ? "#dc9c4b" : gold,
            a === 0 ? 7 : a === 1 ? 3 : 1,
          );
        }
        brush.ctx.setLineDash([3, 4]);
        line("M29 4V449L122 382L215 449V4", gold, 1);
        brush.ctx.setLineDash([]);
        for (let x of [35, 209]) for (let y of [41, 371]) star(x, y, 14, gold);
        for (let y of [86, 328]) {
          line("M63 " + y + "h118", "#e0aa59", 1.6);
          star(122, y, 13, gold);
          for (let x of [55, 189]) star(x, y, 6, gold);
        }
        group(122, 208, 0, 0.91, () => emblem(n));
        text(h.toUpperCase(), 122, 366, 19, gold, "bold", 1.8);
        bevel(0, 14, 244, 5);
        brush.ctx.restore();
      }),
    );
  }
  // An anchored cloth surface with wind waves travelling down the warp.
  // Each vertical thread is projected from depth and lit by its local normal.
  function fabric(n, t, wind, mini = false) {
    let cx = 252 + 312 * n,
      tex = cloths[n],
      K = (t * pi) / 4;
    const wave = (u, v) =>
      sin(u * 12 + sin(K * 2 + n) * 0.58 + v * 2.6 - K * 2 + n) * (0.7 + 0.4 * v) +
      0.36 * sin(26 * u + v * 3.9 - K * 3 + n) +
      0.63 * sin(5 * u + v * 4 - K * 3 + n);
    const point = (u, v) => {
      const billow = wind * (0.35 + 0.65 * v);
      let z = wave(u, v) * billow * 17;
      let dx = v * v * wind * (25 * sin(K * 2 + n * 0.83 - 2 * v) + 11 * cos(K * 3 + u * 3 + n));
      let dy = v * wind * (14 * sin(u * 6 + n + 2 * K - 2 * v) + 4 * sin(u * 19 - 3 * K) + z * 0.28);
      return [cx + 244 * (u - 0.5) + dx + ((cx - 720) * z) / 4500, 98 + v * 504 + dy, z];
    };
    const cols = mini ? 7 : 36,
      rows = mini ? 4 : 14,
      sw = 244 / cols,
      sh = 504 / rows;
    let prev = Array.from({ length: cols + 1 }, (_, i) => point(i / cols, 0));
    for (let j = 0; j < rows; j++) {
      const v = (j + 1) / rows;
      const next = Array.from({ length: cols + 1 }, (_, i) => point(i / cols, v));
      for (let i = 0; i < cols; i++) {
        let [x, y] = prev[i],
          a = prev[i + 1],
          b = next[i];

        brush.ctx.save();
        brush.ctx.transform((a[0] - x) / sw, (a[1] - y) / sw, (b[0] - x) / sh, (b[1] - y) / sh, x, y);
        brush.ctx.drawImage(
          tex,
          i * sw,
          j * sh,
          sw,
          sh,
          0,
          0,
          sw + (mini ? 1.7 : 0.7),
          sh + (mini ? 1.7 : 0.7),
        );
        brush.ctx.restore();
      }
      prev = next;
    }
    // Directional silk highlights, with a soft occlusion band beneath the rail.
    brush.ctx.save();
    brush.ctx.globalCompositeOperation = "source-atop";
    if (mini) {
      // At icon size a single diagonal band of folds follows the same wave.
      // Avoid a separate pixel buffer and texture upload for each small flag.
      const folds = brush.ctx.createLinearGradient(cx - 156, 320, cx + 156, 358);
      for (let i = 0; i <= 24; i++) {
        const u = (i / 24 - 0.5) * 1.28 + 0.5;
        const slope = (wave(u + 0.008, 0.5) - wave(u - 0.008, 0.5)) * 2.5;
        const light = cos(slope * 1.45 - 0.52) + 0.16 * wave(u, 0.5);
        folds.addColorStop(i / 24, light > 0.9
          ? `rgba(255,229,173,${(light - 0.9) * 0.74})`
          : `rgba(4,2,10,${clamp((0.9 - light) * 0.34 + 0.07, 0, 0.65)})`);
      }
      rect(cx - 170, 98, 340, 550, folds);
      brush.ctx.restore();
      return;
    }
    const { canvas: shade, ctx: q, pixels: buf } = fullShade;
    for (let j = 0; j < shade.height; j++) {
      const v = j / (shade.height - 1);
      for (let i = 0; i < shade.width; i++) {
        const u = ((i / (shade.width - 1)) * 340 - 48) / 244,
          z = wave(u, v),
          nx = (wave(u + 0.008, v) - wave(u - 0.008, v)) * 2.5;
        const d = cos(nx * 1.45 - 0.52) + 0.16 * z,
          k = (j * shade.width + i) * 4;
        if (d > 0.9) {
          buf.data[k] = 255;
          buf.data[k + 1] = 229;
          buf.data[k + 2] = 173;
          buf.data[k + 3] = clamp((d - 0.9) * 0.74, 0, 0.25) * 255;
        } else {
          buf.data[k] = 4;
          buf.data[k + 1] = 2;
          buf.data[k + 2] = 10;
          buf.data[k + 3] = clamp((0.9 - d) * 0.34 + 0.07, 0, 0.65) * 255;
        }
      }
    }
    q.putImageData(buf, 0, 0);
    brush.ctx.drawImage(shade, cx - 170, 98, 340, 541);
    rect(cx - 170, 98, 340, 550, linear(0, 98, 0, 652, "#030405ad", "#140c0900", "#00000000", "#0b02042b"));
    brush.ctx.restore();
  }
  function banners(t) {
    hall(t, 0.06);
    let wind = 0.96 + 0.28 * sin((pi * t) / 4);
    for (let n = 0; n < 4; n++) {
      let cx = 252 + n * 312;
      // Isolate the fabric so its shading never darkens the hall.
      let old = brush.ctx;
      brush.ctx = weave.getContext("2d");
      brush.ctx.clearRect(0, 0, 350, 720);
      brush.ctx.save();
      brush.ctx.translate(175 - cx, 0);
      fabric(n, t, wind);
      brush.ctx.restore();
      brush.ctx = old;
      brush.ctx.save();
      brush.ctx.shadowColor = "#000c";
      brush.ctx.shadowBlur = 28;
      brush.ctx.shadowOffsetY = 14;
      brush.ctx.shadowOffsetX = 14;
      brush.ctx.drawImage(weave, cx - 175, 0);
      brush.ctx.restore();
    }
    bevel(53, 82, 1334, 18);
    for (let x of [43, 1397]) {
      jewel(x, 91, 26);
      star(x, 91, 16, cream);
    }
    for (let i = 0; i < 4; i++)
      for (let j = -2; j <= 2; j++) {
        const x = 252 + i * 312 + 51 * j;
        rect(x - 6, 77, 12, 37, brass(x, 7));
        bevel(x - 7, 75, 14, 4);
        jewel(x, 111, 6);
      }
    gleam(65 + 1310 * step(0.4, 6.9, t), 86, 18, 0.86);
  }

  // Inline views crop the same model coordinates used by the full scene.
  const page = document.body.dataset.page;
  function mount(host, [x, y, w, h], draw, label, open) {
    if (!host) return;
    const scale = page === "event" ? 0.44 : 0.30;
    const canvas = surface(Math.round(w * scale), Math.round(h * scale));
    canvas.className = "artifact";
    canvas.setAttribute("aria-hidden", "true");
    let node = canvas;
    if (open) {
      node = document.createElement("button");
      node.type = "button";
      node.className = "artifact-trigger";
      node.setAttribute("aria-label", label);
      node.setAttribute("aria-haspopup", "dialog");
      node.title = label;
      node.append(canvas);
      node.addEventListener("click", open);
    }
    if (host.matches("img")) {
      host.classList.add("artifact-fallback");
      host.after(node);
    } else {
      host.classList.add("animated-slot");
      host.append(node);
    }
    layer(
      canvas,
      (t) => {
        brush.ctx.scale(canvas.width / w, canvas.height / h);
        brush.ctx.translate(-x, -y);
        draw(t % 8);
      },
      15,
    );
  }
  function actions(markup) {
    const nav = document.createElement("nav");
    nav.className = "artifact-actions";
    nav.innerHTML = markup;
    return nav;
  }
  function openMap() {
    preparePaper();
    const nav = actions(
      '<button type="button" data-replay>Replay</button><a href="event.html#tracks">Houses</a><a href="event.html#journey">Timeline →</a><a href="event.html#prizes">Prize Vault</a>',
    );

    play(mapScene, Infinity, "Marauder’s Map — follow the footprints to Hackwarts", nav);
    const scene = $(".artifact-film[open] > div");
    if (!scene) return;
    const sites = [
      [165, 525, "The Great Hall", "register.html"],
      [522, 304, "House Grounds", "event.html#tracks"],
      [884, 448, "The Crossing", "event.html#journey"],
      [1297, 213, "Prize Vault", "event.html#prizes"],
    ];
    const pins = document.createElement("div");
    pins.className = "map-pins";
    for (const [x, y, title, url] of sites) {
      const a = document.createElement("a");
      a.href = url;
      a.title = title;
      a.setAttribute("aria-label", title);
      a.style.left = (x / W) * 100 + "%";
      a.style.top = (y / H) * 100 + "%";
      pins.append(a);
      // Include both the route marker and its hand-lettered caption.
      const caption = a.cloneNode();
      const [tx, ty] = {
        "The Great Hall": [202, 580],
        "House Grounds": [556, 248],
        "The Crossing": [659, 491],
        "Prize Vault": [1243, 356],
      }[title];
      caption.style.left = (tx / W) * 100 + "%";
      caption.style.top = (ty / H) * 100 + "%";
      caption.className = "map-caption";
      caption.tabIndex = -1;
      caption.setAttribute("aria-hidden", "true");
      pins.append(caption);
    }
    scene.append(pins);
    scene.closest("dialog").addEventListener("close", () => pins.remove(), { once: true });
  }
  function openChest() {
    prepareHall();
    const controls = actions(
      '<span>The Prize Vault</span><button type="button" data-rewards>Reward details</button><button type="button" data-replay>Replay</button>',
    );
    controls.querySelector("[data-rewards]").onclick = () => {
      closeFilm();
      const extras = $("#extra-rewards");
      extras.open = true;
      extras.querySelector("summary").focus();
    };
    play((t) => chest(t % 8), Infinity, "The Prize Vault", controls);
  }
  function openHouses() {
    prepareHall();
    weave ??= surface(350, 720);
    play(
      (t) => banners(t % 8),
      Infinity,
      "The four Hackwarts houses",
      actions("<span>Innovate · Create · Automate · Beyond</span>"),
    );
  }
  // Use wall time, including after a tab is suspended or the effects are paused.
  function clockFace(mini, timer) {
    const now = Date.now(),
      state = liveSand(now);
    timepiece(clamp(now - countFrom, 0, countTo - countFrom) / 1000, state, mini);
    if (!timer) return;
    const seconds = Math.floor(state.remaining / 1000);
    const pad = (n) => String(n).padStart(2, "0");
    const label = state.remaining
      ? Math.floor(seconds / 86400) +
        "d " +
        pad(Math.floor(seconds / 3600) % 24) +
        "h " +
        pad(Math.floor(seconds / 60) % 60) +
        "m " +
        pad(seconds % 60) +
        "s remaining"
      : "Countdown complete";
    if (timer.textContent !== label) timer.textContent = label;
  }
  function openHour() {
    prepareHall();
    const nav = actions('<span role="timer"></span>');
    const timer = nav.firstElementChild;
    play(() => clockFace(false, timer), Infinity, "Time until Hackwarts begins", nav);
  }
  let rail;
  function banner(n, t) {
    if (!cloths) prepareCloth();
    const cx = 252 + n * 312;
    fabric(n, t, 0.96 + 0.28 * sin((pi * t) / 4), true);
    if (!rail) rail = off(300, 54, () => {
      bevel(5, 12, 290, 18);
      for (let j = -2; j <= 2; j++) {
        const x = 150 + 51 * j;
        rect(x - 6, 7, 12, 37, brass(x, 7));
        bevel(x - 7, 5, 14, 4);
        jewel(x, 41, 6);
      }
    });
    brush.ctx.drawImage(rail, cx - 150, 70);
  }
  if (page === "event") await load({ hall: "tournament-hall" });
  document.querySelectorAll(".exp-mini-banner,.house-banner-slot,#track-options label img").forEach((host) => {
    const name = host.dataset.art?.slice(6) || host.closest("label")?.querySelector("input")?.value;
    const n = houses.indexOf(name);
    if (n === -1) return;
    mount(
      host,
      [252 + 312 * n - 175, 68, 350, 590],
      (t) => banner(n, t),
      "View all four house banners",
      page === "event" ? openHouses : null,
    );
  });
  mount(
    $('.vault-chest, .experience-engraving[src*="award-"]'),
    [409, 59, 622, 552],
    (t) => chest(t, true),
    "Open the Prize Vault",
    page === "event" ? openChest : null,
  );
  if (Number.isFinite(countFrom) && Number.isFinite(countTo) && countTo > countFrom) {
    const size = [535, 85, 370, 520],
      draw = () => clockFace(true);
    mount(
      $('.experience-engraving[src*="hourglass-"],.timeturner-side'),
      size,
      draw,
      "View the live hourglass",
      page === "event" ? openHour : null,
    );
    mount($(".cd-label"), size, draw, "View the live hourglass", openHour);
  }
  const explore = $("#explore-map");
  if (explore) {
    await load({ paper: "letter-stock" });
    explore.addEventListener("click", (e) => {
      if (
        !enabled() ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.altKey ||
        e.button !== 0
      )
        return;
      openMap();
      e.preventDefault();
    });
  }
};
