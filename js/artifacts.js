// Hackwarts treasure chest, hourglass and house banners.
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
  function dust(x, y, t, amount, spread = 220, clr = "#ffce4e", count = 110) {
    if (amount <= 0) return;
    group(
      x,
      y,
      0,
      1,
      () => {
        for (let j = 1; j <= count; j++) {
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
  let cloths;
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
  // Coins share their geometry. Cache the foreshortened faces, then rotate
  // and translate them independently along the existing flight paths.
  const faces = [];
  function coin(x, y, r, ang, flip) {
    const tilt = Math.round(abs(cos(flip)) * 16);
    faces[tilt] ??= off(48, 48, () => {
      brush.ctx.translate(24, 22);
      const q = tilt / 16;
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
    group(x, y, ang, r / 20, () => brush.ctx.drawImage(faces[tilt], -24, -22));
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
  function chest(t) {
    const open = step(0.9, 2.6, t) * (1 - step(6.25, 7.65, t)),
      energy = open * (0.8 + 0.18 * sin(t * 5)),
      pose = Math.round(open * 14),
      theta = (1.49 * pose) / 14;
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
        const segments = 15;
        for (let i = segments; i > 0; i--) {
          const f = (i * pi) / segments,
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
      // Reuse the same hinge positions on opening and closing, at icon resolution.
      lids[pose] ??= off(330, 255, () => {
        brush.ctx.scale(0.5, 0.5);
        brush.ctx.translate(330, 400);
        paintLid();
      });
      brush.ctx.drawImage(lids[pose], -330, -400, 660, 510);
      if (open > 0) {
        group(
          0,
          0,
          0,
          1,
          () => {
            rays(0, -15, t, 1, 16);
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
        dust(0, -3, t, step(0.22, 0.85, open), 355, "#ffce4e", 36);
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
    // Integrate the two Bezier segments of the symmetric bowl once, from
    // the base to the neck, instead of probing the path thousands of times.
    areas = [{ y: -198, x: 85, area: 0 }];
    function sample(x, y) {
      const prev = areas.at(-1);
      const area = prev.area + (y - prev.y) * (x + prev.x);
      areas.push({ x, y, area });
    }
    for (let i = 1; i <= 48; i++) {
      const t = i / 48, u = 1 - t;
      sample(85*u*u + 208*u*t + 103*t*t, -198*u*u - 362*u*t - 151*t*t);
    }
    for (let i = 1; i <= 128; i++) {
      const t = i / 128, u = 1 - t;
      sample(103*u*u*u + 297*u*u*t + 12*u*t*t + 4*t*t*t,
        -151*u*u*u - 207*u*u*t - 117*u*t*t);
    }
  }
  function fillHeight(f) {
    const goal = areas.at(-1).area * clamp(f);
    let i = 0, j = areas.length - 1;
    while (j - i > 1) {
      const m = (i + j) >> 1;
      if (areas[m].area < goal) i = m;
      else j = m;
    }
    return mix(areas[i].y, areas[j].y, (goal - areas[i].area) / (areas[j].area - areas[i].area));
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
          for (let j = 0; j < 650; j++) {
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
  function timepiece(t, state) {
    if (!areas) measureSand();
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
  }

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
  let clothGrain;
  const clothCache = [];
  function prepareCloth(n) {
    // Paint the weave grain once and each house banner lazily so scrolling
    // into the gallery never builds all four offscreen textures in one frame.
    clothGrain ??= off(244, 504, () => {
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
    cloths ??= clothCache;
    if (clothCache[n]) return;
    const h = houses[n];
    clothCache[n] = off(244, 504, () => {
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
      brush.ctx.drawImage(clothGrain, 0, 0);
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
    });
  }
  // An anchored cloth surface with wind waves travelling down the warp.
  // Each vertical thread is projected from depth and lit by its local normal.
  function fabric(n, t, wind) {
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
    const cols = 7,
      rows = 4,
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
          sw + 1.7,
          sh + 1.7,
        );
        brush.ctx.restore();
      }
      prev = next;
    }
    // Directional silk highlights, with a soft occlusion band beneath the rail.
    brush.ctx.save();
    brush.ctx.globalCompositeOperation = "source-atop";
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
  }

  // Inline artwork is decorative. Links and form labels own the interaction.
  const page = document.body.dataset.page;
  function mount(host, [x, y, w, h], draw) {
    if (!host) return;
    const scale = host.matches(".cd-label") ? 0.2 : page === "event" ? 0.38 : 0.3;
    const canvas = surface(Math.round(w * scale), Math.round(h * scale));
    canvas.className = "artifact";
    canvas.setAttribute("aria-hidden", "true");
    if (host.matches("img")) {
      host.classList.add("artifact-fallback");
      host.after(canvas);
    } else {
      host.classList.add("animated-slot");
      host.append(canvas);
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
  // Use wall time even after a tab is suspended or effects are paused.
  function clockFace() {
    const now = Date.now();
    timepiece(clamp(now - countFrom, 0, countTo - countFrom) / 1000, liveSand(now));
  }
  let rail;
  function banner(n, t) {
    prepareCloth(n);
    const cx = 252 + n * 312;
    fabric(n, t, 0.96 + 0.28 * sin((pi * t) / 4));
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
  document.querySelectorAll(".exp-mini-banner,.house-banner-slot,#track-options label img").forEach((host) => {
    const name = host.dataset.art?.slice(6) || host.closest("label")?.querySelector("input")?.value;
    const n = houses.indexOf(name);
    if (n === -1) return;
    mount(host, [252 + 312 * n - 175, 68, 350, 590], (t) => banner(n, t));
  });
  mount($('.vault-chest, .experience-engraving[src*="award-"]'), [409, 59, 622, 552], chest);
  if (Number.isFinite(countFrom) && Number.isFinite(countTo) && countTo > countFrom) {
    const size = [535, 85, 370, 520];
    mount($('.experience-engraving[src*="hourglass-"],.timeturner-side'), size, clockFace);
    mount($(".cd-label"), size, clockFace);
  }
};
