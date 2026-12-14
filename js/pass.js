// Shared by the final frame of the registration film and the downloadable card.
window.HWPass = function (canvas) {
  "use strict";
  const g = canvas.getContext("2d");
  const accent = { Innovate: "#095448", Create: "#7c2135", Automate: "#0e5267", Beyond: "#392965" };

  let entry, member, photo;
  const art = {};
  for (const key of ["masthead-crest", "letter-stock", "bridge-castle", "academy-at-dusk"]) {
    const im = new Image();
    im.onload = () => {
      art[key] = im;
      if (entry) paint();
    };
    im.src = "assets/img/" + key + ".webp";
  }
  function ink(str, x, y, px, c, max, style = "", font = "Georgia") {
    g.fillStyle = c;
    g.font = style + " " + px + "px " + font;
    g.fillText(str, x, y, max);
  }
  function paint() {
    const { team, college, track } = entry.data,
      name = member ? entry.data["m" + (member + 1) + "n"] : entry.data.name,
      color = accent[track] || accent.Innovate;
    canvas.setAttribute(
      "aria-label",
      name + ", " + team + ", " + college + ", " + track + ", demo pass " + entry.reference + ". No admission.",
    );
    g.fillStyle = "#f3d9aa";
    g.fillRect(0, 0, 1320, 720);
    if (art["letter-stock"]) g.drawImage(art["letter-stock"], 0, 0, 1320, 720);
    if (art["bridge-castle"]) {
      g.globalAlpha = 0.11;
      g.globalCompositeOperation = "multiply";
      g.drawImage(art["bridge-castle"], 0, 152, 990, 568);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
    }
    g.fillStyle = color;
    g.fillRect(0, 0, 1320, 152);
    g.fillRect(990, 0, 330, 720);
    if (art["academy-at-dusk"]) {
      g.globalAlpha = 0.32;
      g.drawImage(art["academy-at-dusk"], 0, -72, 1320, 224);
      g.globalAlpha = 1;
    }
    for (const pad of [13, 22]) {
      g.strokeStyle = "#d8a24c";
      g.lineWidth = pad === 13 ? 4 : 2;
      g.strokeRect(pad, pad, 1320 - 2 * pad, 720 - 2 * pad);
    }
    const gold = "#ffe0a0",
      black = "#351910";
    if (art["masthead-crest"]) g.drawImage(art["masthead-crest"], 52, 34, 111, 88);
    ink("Hackwarts", 179, 104, 72, gold, 385, "bold");
    const yearMatch = HW_CONFIG.labels.final.match(/\b\d{4}\b/);
    ink("IPEC" + (yearMatch ? "   ✦   " + yearMatch[0] : ""), 708, 94, 34, gold, 243);
    g.save();
    g.beginPath();
    g.roundRect(59, 208, 230, 298, [106, 106, 10, 10]);
    g.fillStyle = color;
    g.fill();
    g.clip();
    if (photo) {
      const s = Math.max(230 / photo.width, 298 / photo.height);
      g.drawImage(
        photo,
        174 - (photo.width * s) / 2,
        357 - (photo.height * s) / 2,
        photo.width * s,
        photo.height * s,
      );
    } else {
      g.textAlign = "center";
      ink("✦", 174, 297, 49, gold, 90);
      ink(
        (name || "")
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
          .toUpperCase(),
        174,
        396,
        88,
        gold,
        195,
      );
      ink("✧", 174, 468, 44, gold, 70);
    }
    g.strokeStyle = "#b8883e";
    g.lineWidth = 11;
    g.stroke();
    g.restore();
    ink(member ? "TEAM MEMBER" : "TEAM LEAD", 336, 245, 28, "#71331a", 562, "bold");
    ink(name, 332, 325, 65, black, 617, "bold");
    ink(college, 335, 384, 35, black, 610, "italic");
    ink(team, 335, 463, 45, black, 614, "bold");
    ink("House of " + track, 335, 518, 37, color, 575, "bold");
    g.beginPath();
    g.moveTo(60, 567);
    g.lineTo(928, 567);
    g.lineWidth = 2;
    g.strokeStyle = "#92612b";
    g.stroke();
    ink(HW_CONFIG.labels.final.toUpperCase() + "    ✦    GHAZIABAD    •    TENTATIVE", 63, 638, 31, black, 863, "bold");
    g.textAlign = "center";
    ink("DEMO PASS", 1155, 97, 36, gold, 262, "bold");
    const ref = entry.reference + "-" + (member + 1);
    const qr = new HWQR(2, 0);
    qr.addData("DEMO:" + ref);
    qr.make();
    g.fillStyle = "#fff4d5";
    g.fillRect(1023, 202, 264, 264);
    g.fillStyle = "#171311";
    for (let r = 0; r < 25; r++)
      for (let c = 0; c < 25; c++) if (qr.isDark(r, c)) g.fillRect(1055 + 8 * c, 234 + 8 * r, 8, 8);
    ink(ref, 1155, 526, 29, gold, 268, "bold", "monospace");
    ink("✦", 1155, 587, 38, gold, 55);
    ink("NO ADMISSION", 1155, 647, 26, gold, 267, "bold");
    g.textAlign = "start";
  }

  return (team, index = 0, bitmap = null) => {
    entry = team;
    member = index;
    photo = bitmap;
    paint();
  };
};
