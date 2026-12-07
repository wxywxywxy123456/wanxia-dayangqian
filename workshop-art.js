(() => {
  "use strict";

  const WIDTH = 390;
  const HEIGHT = 480;
  const TARGET_SCALE = 1.38;
  const positions = Object.freeze({
    source: Object.freeze([92, 355]),
    target: Object.freeze([220, 251]),
  });
  const ink = "#332231";
  const dark = "#55343f";
  const gold = "#ffc781";
  const cream = "#fff0ba";
  const ivory = "#fae1bf";
  const pale = "#f9dcc1";
  const shade = "#b98688";
  const wood = "#926047";
  const copper = "#bf7353";
  const copperLight = "#eea97b";
  const bronze = "#885047";
  const base = document.createElement("canvas");
  const sprites = document.createElement("canvas");
  base.width = WIDTH;
  base.height = HEIGHT;
  sprites.width = WIDTH / 2;
  sprites.height = HEIGHT / 2;
  const baseContext = base.getContext("2d");
  const spriteContext = sprites.getContext("2d");
  const kitchenBackdrop = new Image();
  const gardenBackdrop = new Image();
  let bakedBackdrop;
  let bakedWithImage = false;
  let bakedHeight = HEIGHT;
  let bakedWeather;

  function preload(garden = false) {
    const backdrop = garden ? gardenBackdrop : kitchenBackdrop;
    if (!backdrop.getAttribute("src")) {
      backdrop.decoding = "async";
      backdrop.src = garden ? "assets/garden-window.webp" : "assets/workbench.webp";
    }
  }

  function box(ctx, color, x, y, w, h) {
    if (w < 1 || h < 1) return;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function path(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fill();
  }

  function bevel(ctx, color, x, y, w, h, corner = 5) {
    path(ctx, color, [
      x + corner, y, x + w - corner, y, x + w, y + corner, x + w, y + h - corner,
      x + w - corner, y + h, x + corner, y + h, x, y + h - corner, x, y + corner,
    ]);
  }

  function ellipse(ctx, color, x, y, rx, ry) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function line(ctx, color, x1, y1, x2, y2, width = 2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function pourStream(ctx, color, x, y, landingX, landingY) {
    const drawRibbon = (stroke, width, offset) => {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x + offset, y);
      ctx.quadraticCurveTo(x - 3, y + 14, landingX + offset, landingY);
      ctx.stroke();
    };
    drawRibbon("#9e6953bd", 8, 1);
    drawRibbon(color, 4, 0);
    star(ctx, landingX, landingY + 1, 4, "#ffe2ae");
  }

  function star(ctx, x, y, size, color = cream) {
    box(ctx, color, x - size, y - 1, size * 2 + 1, 2);
    box(ctx, color, x - 1, y - size, 2, size * 2 + 1);
    box(ctx, "#fff4c4", x - 1, y - 1, 2, 2);
  }

  function bakeBackdrop(height, backdrop, weather) {
    const ready = backdrop.complete && backdrop.naturalWidth > 0;
    if (bakedBackdrop === backdrop && ready === bakedWithImage && height === bakedHeight && weather === bakedWeather) return;
    bakedBackdrop = backdrop;
    bakedWithImage = ready;
    bakedHeight = height;
    bakedWeather = weather;
    base.height = height;
    const offset = (height - HEIGHT) / 2;
    const ctx = baseContext;
    const wash = ctx.createLinearGradient(0, 0, 0, height);
    wash.addColorStop(0, "#383344");
    wash.addColorStop(.39, "#89605f");
    wash.addColorStop(.45, "#865345");
    wash.addColorStop(1, "#57363c");
    box(ctx, wash, 0, 0, WIDTH, height);
    if (ready) {
      const scale = Math.max(WIDTH / backdrop.naturalWidth, height / backdrop.naturalHeight);
      const w = backdrop.naturalWidth * scale;
      const h = backdrop.naturalHeight * scale;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(backdrop, (WIDTH - w) / 2, (height - h) / 2, w, h);
    } else {
      ctx.save();
      ctx.translate(0, offset);
      box(ctx, "#665564", 109, 18, 210, 156);
      box(ctx, "#94737a", 120, 28, 190, 126);
      box(ctx, "#c88c74", 127, 36, 175, 107);
      box(ctx, "#edb18d", 134, 42, 161, 92);
      path(ctx, "#bd8786", [133, 119, 162, 93, 184, 98, 215, 70, 263, 103, 298, 81, 298, 143, 133, 143]);
      path(ctx, "#886478", [125, 126, 166, 113, 196, 128, 223, 102, 245, 118, 274, 96, 303, 119, 303, 145, 125, 145]);
      box(ctx, "#563b47", 213, 32, 10, 122);
      box(ctx, "#563b47", 121, 84, 188, 8);
      box(ctx, "#e9ae8c", 109, 151, 209, 4);
      box(ctx, "#563744", 0, 182, WIDTH, 17);
      box(ctx, "#ad6d53", 0, 182, WIDTH, 3);
      ctx.restore();
    }
    if (weather === "rain" || weather === "mist") {
      const sky = ctx.createLinearGradient(0, 0, 0, Math.round(height * .49));
      if (weather === "rain") {
        sky.addColorStop(0, "rgba(47,56,90,.48)");
        sky.addColorStop(.55, "rgba(100,113,148,.34)");
        sky.addColorStop(1, "rgba(100,113,148,0)");
      } else {
        sky.addColorStop(0, "rgba(204,213,206,.16)");
        sky.addColorStop(.46, "rgba(230,220,214,.40)");
        sky.addColorStop(1, "rgba(230,220,214,0)");
      }
      box(ctx, sky, 0, 0, WIDTH, height);
    }
    const vignette = ctx.createRadialGradient(197, 234 + offset, 92, 186, 248 + offset, Math.max(290, height * .56));
    vignette.addColorStop(0, "rgba(46,27,33,0)");
    vignette.addColorStop(1, "rgba(32,18,44,.59)");
    box(ctx, vignette, 0, 0, WIDTH, height);
    if (!ready) {
      for (let n = 0; n < 31 + Math.floor(offset / 9); n++) {
        const x = (n * 49 + 17) % WIDTH;
        const y = 205 + offset + Math.floor(n * 43 % (260 + offset));
        box(ctx, n % 3 ? "#835546" : "#a66c53", x, y, 22 + n * 12 % 100, 1);
      }
      for (const y of [216, 282, 380, 467]) {
        box(ctx, "#523641", 0, y + offset, WIDTH, 3);
        box(ctx, "#a56b56", 0, y + offset + 3, WIDTH, 1);
      }
    }
  }

  function workBoard(ctx) {
    // A worn pastry board separates clickable tools from the shop behind it.
    path(ctx, "#2d1b2c9c", [131, 237, 310, 228, 349, 296, 339, 319, 111, 327, 101, 304]);
    path(ctx, "#482d38", [131, 220, 307, 220, 347, 288, 344, 306, 338, 312, 109, 312, 99, 304, 101, 286]);
    path(ctx, "#a46a56", [131, 220, 307, 220, 347, 288, 337, 300, 111, 300, 101, 286]);
    path(ctx, "#cc9370", [134, 224, 303, 224, 340, 287, 332, 294, 114, 294, 108, 286]);
    path(ctx, "#b47b5c", [136, 229, 301, 229, 332, 284, 327, 289, 121, 289, 116, 284]);
    line(ctx, "#ffd49b", 133, 225, 303, 225);
    line(ctx, "#e2a976", 110, 295, 334, 295);
    for (let i = 0; i < 21; i++) {
      const x = 130 + (i * 43 + 3) % 168;
      const y = 230 + i * 19 % 49;
      box(ctx, i % 3 === 0 ? "#ce936e" : "#a86f57", x, y, 8 + i * 7 % 29, 1);
    }
    box(ctx, "#6c4747", 118, 302, 210, 4);
    line(ctx, "#ddb186", 117, 292, 332, 292, 1);
  }

  function sourceLinen(ctx, dim = false) {
    const x = 92;
    const y = 372;
    ellipse(ctx, "#3921339c", x + 4, y + 9, 56, 20);
    path(ctx, "#775265", [42, 353, 133, 347, 151, 382, 122, 396, 41, 389, 34, 375]);
    path(ctx, dim ? "#ba9a97" : "#dfb79b", [42, 352, 133, 346, 148, 379, 120, 392, 42, 385, 36, 375]);
    path(ctx, "#ad827b", [36, 375, 72, 374, 75, 386, 42, 385]);
    line(ctx, "#f5d5ac", 45, 356, 132, 352, 2);
    line(ctx, "#c09288", 44, 382, 118, 388, 2);
    for (let i = 0; i < 9; i++) {
      const sx = 46 + i * 8;
      box(ctx, "#f5d5ac", sx, 380 + Math.floor(i / 3), 3, 2);
    }
  }

  function vesselShadow(ctx, width = 82, y = 30) {
    ellipse(ctx, "#4630429c", 4, y, width / 2, 9);
    ellipse(ctx, "#422a3c69", 8, y + 2, width * .43, 6);
  }

  function mug(ctx, details) {
    const level = Math.min(1, Math.max(0, details.fill || 0));
    const liquid = details.liquid || "#b66b4e";
    if (!details.small) vesselShadow(ctx, 73, 29);
    ellipse(ctx, "#684655", 0, 28, 35, 10);
    ellipse(ctx, "#d9a5a0", 0, 25, 34, 9);
    ellipse(ctx, ivory, -2, 22, 31, 8);
    ellipse(ctx, "#b98e96", 0, 21, 23, 5);
    bevel(ctx, ink, 17, -15, 25, 29, 8);
    bevel(ctx, "#e5bca7", 20, -13, 17, 23, 6);
    bevel(ctx, "#6e4b55", 23, -9, 10, 14, 4);
    path(ctx, "#432f43", [-30, -21, 29, -21, 26, 14, 20, 23, 13, 26, -15, 26, -25, 15]);
    path(ctx, shade, [-28, -19, 27, -19, 23, 14, 16, 22, -15, 22, -23, 14]);
    path(ctx, ivory, [-26, -18, 22, -18, 19, 13, 12, 19, -13, 18, -21, 12]);
    path(ctx, "#fff0cf", [-23, -13, -15, -11, -11, 13, -15, 15, -20, 8]);
    if (level > 0) {
      const fillHeight = Math.round(level * 23);
      path(ctx, liquid, [
        -19 + (23 - fillHeight) * .12, 14 - fillHeight, 18 - (23 - fillHeight) * .09, 14 - fillHeight,
        16, 13, 10, 18, -12, 17, -17, 12,
      ]);
      box(ctx, "#fff5cb96", -12, 15 - fillHeight, 20, 2);
    }
    box(ctx, "#ffffffa2", -22, -12, 3, 19);
    box(ctx, "#ffe0ca9e", -17, 7, 2, 6);
    ellipse(ctx, "#c69392", 0, -19, 30, 9);
    ellipse(ctx, "#fae3bf", 0, -21, 29, 8);
    ellipse(ctx, "#926461", 0, -21, 24, 5);
    if (level > .62) {
      ellipse(ctx, liquid, 0, -20, 21, 4);
      box(ctx, "#fbcc95", -10, -22, 12, 1);
      box(ctx, "#edb48b", 10, -19, 5, 1);
    } else {
      ellipse(ctx, "#7e5359", 0, -21, 21, 3);
      box(ctx, "#c59b99", -8, -18, 16, 1);
    }
    box(ctx, "#fff6dc", -16, -26, 21, 2);
    box(ctx, "#a66e7c", -16, 13, 28, 2);
    if (details.milk) {
      const swirl = details.stirred ? -5 : 1;
      ellipse(ctx, "#f7dfb2", swirl, -20, details.stirred ? 12 : 8, 2.5);
      box(ctx, "#e0b184", swirl + 1, -21, 5, 1);
    }
    if (details.honey) {
      ellipse(ctx, "#d9995d", -3, -20, 10, 2.5);
      box(ctx, "#f9d184", -9, -21, 9 + details.honey * 2, 1);
      box(ctx, "#f6b87a", 2, -19, 4, 1);
    }
    if (details.mint) {
      path(ctx, "#446b52", [0, -20, 2, -26, 11, -28, 15, -26, 12, -21, 7, -19]);
      line(ctx, "#96bb76", 1, -20, 11, -26, 1.5);
      path(ctx, "#7ca369", [-1, -20, -5, -26, -9, -25, -9, -22, -4, -19]);
    }
    if (details.floral && level > .62) {
      ellipse(ctx, "#fff0cc", 6, -21, 5, 2);
      ellipse(ctx, "#f9d383", 6, -21, 2, 1);
    }
    if (details.osmanthus) {
      for (const [x, y] of [[-12,-21],[-3,-23],[3,-19],[12,-22]]) box(ctx, "#ffe08a", x, y, 3, 2);
    }
  }

  function kettle(ctx, details) {
    if (!details.tilt) vesselShadow(ctx, 87, 28);
    bevel(ctx, ink, 12, -34, 39, 49, 10);
    bevel(ctx, "#814e49", 16, -31, 33, 43, 9);
    bevel(ctx, "#362532", 19, -25, 24, 31, 5);
    box(ctx, "#f4bc8b", 27, -32, 11, 3);
    box(ctx, "#af725a", 45, -23, 3, 18);
    path(ctx, ink, [-38, 9, -50, -1, -58, -26, -55, -33, -48, -32, -46, -22, -36, -13]);
    path(ctx, copper, [-36, 4, -47, -3, -55, -28, -51, -29, -44, -14, -36, -10]);
    line(ctx, "#f2b27d", -53, -27, -45, -7, 3);
    bevel(ctx, ink, -40, -22, 78, 50, 14);
    bevel(ctx, copper, -37, -19, 72, 43, 13);
    path(ctx, bronze, [23, -12, 35, 0, 35, 16, 26, 23, -24, 23, -32, 17, 16, 17]);
    path(ctx, copperLight, [-34, -3, -24, -16, -16, -17, -22, -8, -23, 8, -29, 12, -34, 8]);
    box(ctx, "#f9cb8e", -26, -8, 3, 13);
    box(ctx, "#ec9d73", -16, -13, 28, 3);
    box(ctx, "#e99a70", -15, 12, 34, 2);
    const lidX = details.open ? 10 : 0;
    const lidY = details.open ? -9 : 0;
    if (details.open) {
      ellipse(ctx, "#a96557", -4, -19, 24, 7);
      ellipse(ctx, "#593b44", -3, -19, 19, 4);
      box(ctx, "#ecb98c", -16, -15, 26, 2);
    }
    bevel(ctx, "#6c4249", -22 + lidX, -26 + lidY, 42, 8, 4);
    bevel(ctx, "#f0a879", -21 + lidX, -26 + lidY, 38, 5, 3);
    bevel(ctx, ink, -7 + lidX, -33 + lidY, 10, 7, 2);
    box(ctx, "#d78d65", -5 + lidX, -32 + lidY, 6, 2);
    if (details.fill > .18) box(ctx, "#fdc878", -19, -10, 3, 13);
  }

  function cookingPot(ctx, details, shallow = false) {
    const rim = shallow ? -14 : -23;
    const feet = shallow ? 19 : 28;
    if (!details.tilt) vesselShadow(ctx, 112, feet + 3);
    for (const side of [-1, 1]) {
      const x = side * (shallow ? 47 : 44) - 9;
      bevel(ctx, ink, x, rim + 5, 20, 9, 3);
      bevel(ctx, "#b98473", x + 2, rim + 5, 14, 4, 2);
    }
    const cobalt = shallow ? "#966158" : "#646181";
    const cobaltDark = shallow ? "#63434c" : "#403e62";
    path(ctx, ink, [-44, rim, 44, rim, 41, feet - 4, 30, feet + 3, -30, feet + 3, -41, feet - 4]);
    path(ctx, cobaltDark, [-42, rim, 42, rim, 38, feet - 6, 27, feet, -26, feet, -38, feet - 6]);
    path(ctx, cobalt, [-38, rim, 36, rim, 30, feet - 7, -25, feet - 6, -34, feet - 13]);
    line(ctx, shallow ? "#c7876f" : "#a38ca6", -34, rim + 12, 30, rim + 14);
    box(ctx, "#f6cfad", -34, rim + 12, 4, 10);
    ellipse(ctx, "#d69c83", 0, rim, 43, 12);
    ellipse(ctx, "#513744", 0, rim, 38, 9);
    ellipse(ctx, details.fill > 0 ? "#a25f41" : "#73505b", 0, rim + 1, 34, 7);
    line(ctx, "#f4cc9f", -24, rim - 8, 25, rim - 8, 2);
    if (details.apple || details.fill > .25) {
      for (const [x, y] of [[-20, -1], [-10, 3], [3, -1], [16, 1], [23, -2]]) {
        bevel(ctx, details.flips ? "#b86b42" : "#c87c46", x, rim + y, 8, 5, 2);
        box(ctx, details.flips > 1 ? "#efb66f" : "#f4b86a", x + 1, rim + y, 4, 2);
      }
      if (details.cinnamon) {
        line(ctx, "#75463a", -16, rim - 3, 0, rim + 3, 3);
        line(ctx, "#e2a16f", -13, rim - 2, -3, rim + 1, 1);
      }
    }
  }

  function dripper(ctx, details) {
    ctx.save();
    ctx.translate(0, 25);
    ctx.scale(.86, .86);
    mug(ctx, { ...details, small: true, fill: details.fill * .92, liquid: "#825047" });
    ctx.restore();
    bevel(ctx, dark, -38, 5, 76, 7, 3);
    bevel(ctx, "#ddb199", -37, 4, 73, 4, 2);
    bevel(ctx, ink, 24, -26, 25, 24, 7);
    bevel(ctx, "#c89482", 27, -24, 17, 17, 5);
    bevel(ctx, dark, 29, -21, 11, 10, 4);
    path(ctx, ink, [-35, -33, 35, -33, 19, 8, -19, 8]);
    path(ctx, "#e3ad96", [-33, -31, 33, -31, 17, 5, -18, 5]);
    for (const rib of [-24, -11, 4, 18]) {
      line(ctx, "#b97878", rib, -25, rib * .58, 3, 3);
      line(ctx, "#f6c6a3", rib + 4, -24, rib * .58 + 3, 3, 1);
    }
    ellipse(ctx, "#f5ccae", 0, -31, 36, 8);
    ellipse(ctx, "#8c5f65", 0, -31, 30, 5);
    if (details.filled || details.fill) {
      ellipse(ctx, "#70463e", 0, -30, 24, 4);
      ellipse(ctx, "#bd8060", -3, -30, 15, 3);
      ellipse(ctx, "#98644b", -3, -30, 10, 2);
      if (details.fill > .1) {
        for (const [x, y] of [[-12,-31],[-4,-32],[6,-29],[10,-32]]) {
          box(ctx, "#e5bd87", x, y, 2, 1);
        }
      }
    }
    if (details.flow) box(ctx, "#bd8057", -1, 11, 3, 6);
  }

  function grinder(ctx, details) {
    vesselShadow(ctx, 88, 32);
    bevel(ctx, ink, -41, -10, 82, 43, 5);
    bevel(ctx, "#76463f", -38, -8, 76, 37, 4);
    box(ctx, "#a86b4d", -35, -5, 68, 29);
    box(ctx, "#bc835a", -33, -4, 55, 3);
    box(ctx, "#865544", -35, 21, 68, 4);
    bevel(ctx, "#603c41", -25, 3, 49, 21, 3);
    bevel(ctx, "#cb9066", -23, 5, 45, 17, 2);
    bevel(ctx, "#ad7859", -20, 6, 40, 13, 1);
    box(ctx, "#4e3644", -6, 9, 12, 6);
    box(ctx, "#f2c584", -5, 9, 10, 3);
    for (const x of [-31, 28]) box(ctx, "#dfae76", x, 3, 3, 4);
    ellipse(ctx, "#69434a", 0, -11, 32, 11);
    ellipse(ctx, "#c18357", 0, -14, 31, 9);
    ellipse(ctx, "#583a41", 0, -15, 24, 6);
    if (details.units || details.filled) {
      for (let i = 0; i < 8; i++) {
        const bx = i * 19 % 36 - 17;
        const by = -17 + i * 7 % 5;
        ellipse(ctx, "#9b6950", bx, by, 4, 2);
      }
    }
    box(ctx, "#62434c", -3, -34, 6, 22);
    box(ctx, "#c4a0a0", -2, -34, 2, 17);
    const angle = (details.units || 0) * 1.71 - .32;
    const endX = Math.round(Math.cos(angle) * 29);
    const endY = Math.round(Math.sin(angle) * 11) - 33;
    line(ctx, ink, 0, -34, endX, endY, 6);
    line(ctx, "#dab29a", -1, -35, endX - 2, endY - 1, 2);
    bevel(ctx, "#5b3945", endX - 5, endY - 8, 12, 13, 4);
    bevel(ctx, "#c48159", endX - 4, endY - 7, 8, 10, 3);
  }

  function toaster(ctx, details) {
    vesselShadow(ctx, 102, 32);
    box(ctx, "#542f42", -31, 23, 14, 9);
    box(ctx, "#542f42", 23, 23, 13, 9);
    bevel(ctx, ink, -49, -25, 98, 53, 12);
    bevel(ctx, "#c38e82", -46, -23, 92, 47, 10);
    bevel(ctx, "#efbb9b", -44, -20, 86, 37, 9);
    bevel(ctx, "#ffddae", -42, -18, 77, 20, 6);
    bevel(ctx, "#804957", -27, -16, 55, 8, 3);
    bevel(ctx, details.fill > .28 ? "#d87546" : "#58384b", -24, -14, 49, 4, 2);
    if (details.filled) {
      ctx.save();
      ctx.translate(0, -24 - Math.round(details.fill * 5));
      ctx.scale(.62, .62);
      toast(ctx, { fill: details.fill, bare: true });
      ctx.restore();
      box(ctx, "#69424d", -30, -10, 60, 5);
    }
    box(ctx, "#bb7368", -39, 11, 76, 10);
    box(ctx, "#edaa86", -34, 9, 52, 3);
    bevel(ctx, "#835461", 23, 1, 13, 15, 4);
    bevel(ctx, "#e0a384", 24, 3, 10, 10, 4);
    const angle = Math.max(0, details.fill) * 3.7 - 2.5;
    line(ctx, "#5a3c49", 29, 8, 29 + Math.cos(angle) * 4, 8 + Math.sin(angle) * 4, 2);
    box(ctx, "#7d535d", 40, -7, 4, 22);
    box(ctx, "#a96c66", 43, details.fill > 0 ? 5 : -4, 9, 5);
    box(ctx, "#e2ac86", 43, details.fill > 0 ? 5 : -4, 7, 2);
  }

  function berry(ctx, x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    path(ctx, "#7b3c52", [-11, -4, -7, -10, 7, -10, 12, -3, 8, 6, 1, 11, -5, 8]);
    path(ctx, "#d65a62", [-9, -3, -6, -8, 6, -8, 10, -2, 6, 6, 1, 9, -5, 6]);
    path(ctx, "#ed8372", [-6, -6, 3, -7, 6, -3, 2, 3, -5, 4, -8, 0]);
    path(ctx, "#586943", [-8, -8, -11, -12, -3, -11, 0, -15, 3, -11, 9, -14, 8, -8, 0, -6]);
    box(ctx, "#a4aa62", -5, -11, 10, 2);
    for (const [sx, sy] of [[-5,-3], [2,-4], [6,1], [-1,1], [-4,4], [2,6]]) box(ctx, "#ffd394", sx, sy, 2, 2);
    ctx.restore();
  }

  function slicedApple(ctx, x, y, scale = 1, caramel = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    path(ctx, caramel ? "#87503f" : "#b45458", [-13, 9, -7, -5, 5, -11, 14, -8, 17, -2, 8, 6, -2, 10]);
    path(ctx, caramel ? "#dfa062" : "#ffdda1", [-11, 7, -5, -4, 6, -9, 13, -7, 15, -2, 7, 5, -1, 8]);
    line(ctx, "#fff2ba", -2, -4, 7, -7, 2);
    box(ctx, "#f2bb80", 1, 4, 7, 2);
    ctx.restore();
  }

  function toast(ctx, details) {
    const char = details.fill > .5;
    const bare = details.bare;
    const edge = char ? "#9c544b" : "#a96d58";
    if (!bare) vesselShadow(ctx, 100, 29);
    if (!bare) {
      ellipse(ctx, "#946b79", 0, 15, 48, 22);
      ellipse(ctx, ivory, -2, 12, 47, 20);
      ellipse(ctx, "#ce9d96", 0, 13, 38, 16);
      ellipse(ctx, "#f6cea4", 0, 13, 32, 13);
    }
    path(ctx, "#533642", [-29, -18, -23, -26, -10, -31, 16, -31, 27, -25, 32, -14, 29, -4, 26, -1, 28, 21, 22, 28, -22, 28, -28, 22, -26, -1, -31, -7]);
    path(ctx, edge, [-27, -17, -21, -24, -9, -28, 15, -28, 25, -22, 29, -13, 27, -5, 23, -1, 25, 20, 21, 24, -21, 24, -25, 20, -23, -3, -27, -8]);
    path(ctx, char ? "#edb36c" : "#fcdaa0", [-24, -16, -17, -23, -8, -25, 15, -25, 24, -19, 26, -11, 22, -5, 20, -2, 22, 17, 18, 21, -18, 21, -22, 17, -20, -5, -24, -10]);
    line(ctx, "#f7ce90", -17, 22, 17, 22, 2);
    for (let i = 0; i < 15; i++) {
      const x = i * 17 % 39 - 20;
      const y = i * 11 % 39 - 20;
      box(ctx, i % 3 === 0 ? "#fff1b1" : char ? "#cc8d5d" : "#e8b97f", x, y, 2 + i % 3, 2);
    }
    if (details.cream) {
      path(ctx, "#fff1cc", [-19,-12, -12,-20, 12,-21, 21,-14, 20,0, 15,12, -15,15, -20,8]);
      line(ctx, "#e7c5a3", -15, 7, 13, 3, 1);
      line(ctx, "#fff9e3", -12, 0, 11, -5, 2);
    }
    const count = Math.min(3, details.units || 0);
    if (details.fruit === "strawberry") {
      const berries = details.spots
        ? details.spots.map(({ position: [x, y] }) => [(x - positions.target[0]) / TARGET_SCALE, (y - positions.target[1]) / TARGET_SCALE])
        : [[-11,-10], [11,-3], [-3,10]];
      for (const [x, y] of berries.slice(0, count)) berry(ctx, x, y, .7);
    }
    if (details.fruit === "apple" && details.units) {
      for (const [x, y] of [[-11,-13], [4,-4], [-1,7]]) slicedApple(ctx, x, y, .88, true);
    }
    if (details.powder) {
      for (let i = 0; i < details.powder * 5; i++) {
        const x = i * 13 % 38 - 19;
        const y = i * 17 % 30 - 15;
        box(ctx, "#fff0ca", x, y, 2, 1);
      }
    }
  }

  function leafTin(ctx, grounds = false) {
    vesselShadow(ctx, 55, 24);
    bevel(ctx, dark, -23, -26, 48, 53, 5);
    bevel(ctx, grounds ? "#aa7158" : "#8b9480", -20, -24, 42, 47, 4);
    box(ctx, grounds ? "#cf9b69" : "#bec098", -18, -22, 7, 40);
    box(ctx, grounds ? "#89554b" : "#686d68", 14, -22, 5, 42);
    bevel(ctx, "#dcbf9f", -17, -8, 35, 23, 3);
    bevel(ctx, "#8e675e", -19, -28, 41, 11, 8);
    ellipse(ctx, "#ac8470", 0, -25, 19, 5);
    ellipse(ctx, grounds ? "#674333" : "#59624a", 1, -25, 16, 4);
    if (grounds) {
      for (const x of [-10, -5, 0, 7]) box(ctx, "#ab7654", x, -25 + (x % 2), 3, 1);
      ellipse(ctx, "#7c4d45", -3, 3, 9, 6);
      line(ctx, "#e8b883", -5, 0, 2, 6, 2);
    } else {
      path(ctx, "#788863", [-9, 6, -9, 1, -2, -4, 9, -4, 7, 2, 0, 8]);
      line(ctx, "#ebe3ac", -7, 6, 5, -1, 1.5);
    }
  }

  function beans(ctx) {
    vesselShadow(ctx, 53, 24);
    path(ctx, "#66444b", [-21,-25, 20,-25, 25,19, 17,26, -17,26, -25,19]);
    path(ctx, "#c68c67", [-19,-23, 18,-23, 22,18, 16,22, -16,22, -22,18]);
    path(ctx, "#dfac77", [-13,-22, 14,-22, 17,18, -15,19, -19,13]);
    box(ctx, "#926050", -18, -23, 36, 5);
    bevel(ctx, "#f3cd9d", -15, -8, 32, 22, 3);
    ellipse(ctx, "#765046", 0, 2, 9, 7);
    line(ctx, "#d79669", -4, -2, 3, 6, 2);
    box(ctx, "#f6c995", -11, -17, 13, 2);
  }

  function honey(ctx) {
    vesselShadow(ctx, 51, 23);
    bevel(ctx, "#6b4150", -21, -18, 43, 44, 8);
    bevel(ctx, "#d69756", -19, -16, 39, 38, 7);
    bevel(ctx, "#f1bf71", -17, -13, 34, 30, 6);
    box(ctx, "#fff0ad", -14, -10, 4, 19);
    box(ctx, "#c78158", 12, -7, 4, 23);
    bevel(ctx, "#fff0bd", -14, -1, 28, 15, 3);
    path(ctx, "#d09b61", [-5, 8, -4, 3, 1, 1, 5, 5, 4, 9, 0, 10]);
    bevel(ctx, ink, -17, -25, 34, 11, 4);
    box(ctx, "#b78660", -16, -22, 32, 6);
    line(ctx, "#f7ce8c", -12, -22, 10, -22, 2);
  }

  function milk(ctx, details) {
    if (!details.tilt) vesselShadow(ctx, 51, 26);
    path(ctx, dark, [-12,-30, 11,-30, 13,-14, 21,-3, 21,22, 15,28, -14,28, -20,22, -20,-3, -13,-14]);
    path(ctx, "#f9dec1", [-10,-27, 9,-27, 11,-13, 18,-3, 18,20, 13,25, -12,25, -17,21, -17,-3, -11,-13]);
    path(ctx, "#c39c9f", [7,-23, 9,-11, 17,-2, 17,19, 13,24, 2,24, 7,19, 7,-10, 4,-15]);
    box(ctx, "#fff1d7", -13, -2, 4, 19);
    path(ctx, "#877d93", [-17,1, 17,1, 17,15, -17,15]);
    line(ctx, "#aaa3ad", -14, 4, 14, 4, 2);
    path(ctx, "#f9e7bc", [-5,10, 0,5, 5,10, 2,13, -2,13]);
    if (details.uncapped) {
      ellipse(ctx, "#c4938c", 0, -28, 12, 4);
      ellipse(ctx, "#783f4c", 0, -29, 8, 2.5);
      box(ctx, "#f0c8a6", -8, -27, 16, 2);
    } else {
      bevel(ctx, "#a26364", -13, -32, 26, 9, 3);
      box(ctx, "#e8aba0", -11, -30, 20, 3);
    }
  }

  function spice(ctx, powder) {
    vesselShadow(ctx, 61, 19);
    if (powder) {
      bevel(ctx, dark, -15, -22, 30, 47, 6);
      bevel(ctx, "#ceb0a4", -13, -18, 26, 40, 5);
      bevel(ctx, "#f0e0ba", -10, -15, 21, 35, 4);
      box(ctx, "#fff1cb", -8, 4, 15, 12);
      bevel(ctx, "#a06e7b", -17, -24, 34, 10, 5);
      box(ctx, "#d8a89d", -12, -23, 22, 3);
      for (const x of [-8,0,8]) box(ctx, "#6c4b61", x, -20, 3, 2);
    } else {
      for (const [dx, dy] of [[0,0], [-7,8], [2,-8]]) {
        path(ctx, "#683d3e", [-29+dx,-10+dy, -23+dx,-14+dy, 26+dx,4+dy, 30+dx,10+dy, 23+dx,14+dy]);
        line(ctx, "#ab6948", -24+dx,-10+dy, 23+dx,8+dy, 5);
        line(ctx, "#df9666", -22+dx,-10+dy, 22+dx,7+dy, 2);
        box(ctx, "#4d2b3a", 23+dx,8+dy, 3, 3);
      }
    }
  }

  function plateFruit(ctx, key, details) {
    ellipse(ctx, "#6a4554", 1, 19, 33, 10);
    ellipse(ctx, "#dca894", 0, 15, 32, 10);
    ellipse(ctx, "#f3d4af", -2, 13, 30, 8);
    ellipse(ctx, "#bb927f", 0, 14, 23, 5);
    if (key === "strawberry") {
      const fruit = [[-13, 3, .9], [12, 8, 1], [3, -7, .83]];
      for (const [x, y, scale] of fruit.slice(0, details.remaining ?? fruit.length)) berry(ctx, x, y, scale);
      return;
    }
    for (const [x, y] of [[-13,2],[3,-1],[6,9]]) slicedApple(ctx, x, y, .92, key === "caramelApple");
  }

  function platter(ctx) {
    vesselShadow(ctx, 117, 32);
    path(ctx, "#543542", [-57,-24, 57,-24, 64,-16, 61,23, 52,31, -52,31, -62,23, -65,-16]);
    path(ctx, "#9f674f", [-55,-23, 56,-23, 60,-16, 57,22, 50,27, -50,27, -58,21, -61,-16]);
    bevel(ctx, "#d39c71", -57, -20, 112, 42, 5);
    bevel(ctx, "#a56d56", -50, -15, 98, 30, 4);
    for (const [x, y] of [[-55,-10],[-55,13],[52,-10],[52,13]]) box(ctx, "#69434a", x, y, 4, 4);
    line(ctx, "#dfaf84", -48, -17, 47, -17, 2);
    line(ctx, "#f2bd84", -52, 21, 49, 21, 2);
    ellipse(ctx, "#8c626a", 0, 2, 39, 16);
    ellipse(ctx, "#e2b797", -1, 0, 37, 16);
    ellipse(ctx, "#ffe4bd", -2, -2, 33, 13);
    ellipse(ctx, "#d6ab92", 0, -1, 26, 9);
    ellipse(ctx, "#eed1a9", 0, -2, 23, 7);
  }

  function spoon(ctx) {
    line(ctx, "#715163", -23, 15, 18, -9, 7);
    line(ctx, "#deb5a5", -22, 14, 17, -10, 4);
    ellipse(ctx, "#8f6979", 16, -11, 12, 7);
    ellipse(ctx, "#f4ccb0", 15, -12, 10, 6);
    ellipse(ctx, "#cba193", 17, -11, 7, 4);
    line(ctx, cream, 9, -15, 16, -17, 2);
  }

  function herb(ctx, crop, x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    line(ctx, "#405e49", 0, 0, 0, -26, 4);
    line(ctx, "#84a566", -1, 0, -1, -23, 1.5);
    for (const [side, top, size] of [[-1, -7, 11], [1, -13, 12], [-1, -19, 10]]) {
      path(ctx, "#3a644b", [0, top, side * 4, top - 7, side * size, top - 9, side * size, top - 5, side * 6, top]);
      line(ctx, "#9eb779", side * 3, top - 1, side * (size - 2), top - 6, 1.5);
    }
    if (crop === "osmanthus") {
      for (const [sx, sy] of [[-9,-28],[3,-32],[10,-25],[-4,-36]]) {
        ellipse(ctx, "#bb7d4b", sx, sy, 6, 5);
        box(ctx, "#ffe096", sx - 4, sy - 2, 7, 4);
        box(ctx, "#f3bb68", sx - 1, sy - 4, 3, 7);
        box(ctx, "#fff3b5", sx - 1, sy - 2, 3, 2);
      }
    } else if (crop === "chamomile") {
      ellipse(ctx, "#aa9161", 0, -29, 10, 7);
      for (const [dx, dy, w, h] of [[-8, -31, 16, 5], [-3, -37, 6, 16], [-6, -35, 5, 5], [3, -29, 5, 5]]) {
        box(ctx, "#fff1cd", dx, dy, w, h);
      }
      box(ctx, "#df9b51", -3, -33, 7, 7);
      box(ctx, "#ffe283", -2, -33, 4, 3);
    } else {
      path(ctx, "#669257", [0, -21, -5, -26, -4, -31, 1, -34, 5, -31, 5, -27]);
      line(ctx, "#b3c77b", 0, -23, 2, -31, 1.5);
    }
    ctx.restore();
  }

  function planter(ctx, details) {
    vesselShadow(ctx, 81, 29);
    path(ctx, "#4a3038", [-40, -10, 40, -10, 34, 12, 26, 28, -25, 28, -35, 13]);
    path(ctx, "#b86d54", [-36, -9, 36, -9, 30, 14, 23, 25, -22, 25, -31, 12]);
    path(ctx, "#d89169", [-34, -8, 13, -8, 16, 19, -21, 21, -29, 13]);
    line(ctx, "#f6bd89", -30, 4, -25, 14);
    line(ctx, "#8c5146", -25, 19, 25, 19);
    ellipse(ctx, "#674047", 0, -10, 41, 14);
    ellipse(ctx, "#e1a178", 0, -13, 39, 12);
    const wet = details.fill > .14;
    ellipse(ctx, wet ? "#58463b" : "#79513f", 0, -12, 34, 8);
    for (const [x, y] of [[-24,-12],[-14,-15],[-7,-10],[5,-16],[16,-11],[24,-13]]) {
      box(ctx, wet ? "#947764" : "#b4835d", x, y, 3, 2);
    }
    if (details.growth > 0) {
      const spread = details.growth * .8 + .28;
      const leaves = details.growth >= 1 ? details.crop : "mint";
      herb(ctx, leaves, -12, -11, spread * .79);
      herb(ctx, leaves, 8, -13, spread);
    } else if (!details.bare || details.units > 0) {
      ellipse(ctx, "#594036", 0, -12, 9, 3);
      if (!details.bare) box(ctx, "#c2a47b", -2, -13, 3, 2);
    }
    if (wet) {
      box(ctx, "#b3bba5", 19, -11, 6, 1);
      box(ctx, "#aab9b1", -18, -10, 5, 1);
    }
  }

  function wateringCan(ctx, details) {
    if (!details.tilt) vesselShadow(ctx, 65, 25);
    ellipse(ctx, "#33443e", 21, -10, 21, 20);
    ellipse(ctx, "#a4ae80", 21, -10, 17, 16);
    ellipse(ctx, "#394741", 22, -10, 12, 11);
    path(ctx, "#3e4a41", [-24, 15, -37, 8, -47, -5, -49, -14, -42, -15, -33, -1, -21, 4]);
    path(ctx, "#799178", [-23, 12, -35, 5, -46, -13, -42, -13, -32, 1, -22, 6]);
    line(ctx, "#cbd5a2", -45, -11, -34, 3, 2);
    bevel(ctx, "#324339", -28, -20, 59, 47, 9);
    bevel(ctx, "#688465", -25, -17, 53, 40, 8);
    bevel(ctx, "#9aac7f", -23, -16, 44, 33, 7);
    box(ctx, "#c6cc9a", -18, -11, 4, 19);
    box(ctx, "#ddc680", -13, 12, 33, 3);
    ellipse(ctx, "#d0c396", 3, -18, 19, 6);
    ellipse(ctx, "#425b53", 3, -18, 14, 3);
    bevel(ctx, "#e5c58e", -51, -15, 10, 8, 2);
    box(ctx, "#f3dca7", -50, -15, 6, 2);
  }

  function seedPacket(ctx, crop) {
    vesselShadow(ctx, 58, 27);
    bevel(ctx, "#674641", -24, -29, 48, 57, 4);
    bevel(ctx, "#f0d5a3", -21, -27, 42, 51, 3);
    box(ctx, "#bc9674", -19, -26, 38, 5);
    line(ctx, "#f8e6bd", -18, -18, 16, -18, 2);
    herb(ctx, crop, 0, 13, .63);
    line(ctx, "#9d7c6a", -13, 18, 13, 18, 1);
  }

  function soilStamp(ctx) {
    vesselShadow(ctx, 59, 24);
    bevel(ctx, "#60413d", -23, 9, 46, 16, 4);
    bevel(ctx, "#a77151", -21, 8, 42, 12, 3);
    box(ctx, "#d99c70", -16, 9, 29, 3);
    bevel(ctx, "#664340", -7, -24, 14, 34, 4);
    bevel(ctx, "#c89668", -5, -24, 10, 32, 3);
    bevel(ctx, "#8f5d4b", -16, -30, 32, 13, 5);
    bevel(ctx, "#edbd81", -14, -29, 28, 9, 4);
  }

  function herbBasket(ctx) {
    vesselShadow(ctx, 104, 30);
    ellipse(ctx, "#654738", 0, -13, 46, 19);
    path(ctx, "#754e3d", [-44, -13, 45, -13, 35, 23, 26, 28, -25, 28, -35, 22]);
    path(ctx, "#bc8e58", [-40, -9, 40, -9, 31, 21, 25, 25, -25, 25, -32, 18]);
    for (const y of [-4, 4, 12, 20]) {
      const start = Math.floor((y + 4) / 3);
      for (let x = -35 + start; x < 35 - start; x += 9) box(ctx, "#e2b979", x, y, 6, 3);
    }
    ellipse(ctx, "#e3ba80", 0, -14, 47, 16);
    ellipse(ctx, "#775747", 0, -14, 39, 11);
    ellipse(ctx, "#a6a783", 0, -13, 33, 8);
    box(ctx, "#ded1a6", -17, -15, 31, 2);
    for (const x of [-34, 34]) bevel(ctx, "#9b6e52", x - 5, -23, 10, 14, 2);
  }

  function creamBowl(ctx, details) {
    vesselShadow(ctx, 99, 30);
    path(ctx, "#49394d", [-47,-10, 48,-10, 41,12, 24,27, -26,27, -41,12]);
    path(ctx, "#839197", [-43,-8, 44,-8, 37,12, 23,24, -24,24, -38,11]);
    path(ctx, "#babda9", [-40,-4, 31,-3, 27,10, 16,19, -24,20, -34,12]);
    line(ctx, "#d6d7bc", -32, 9, -23, 18);
    ellipse(ctx, "#d2cdb6", 0, -10, 46, 13);
    ellipse(ctx, "#627077", 0, -10, 39, 9);
    if (!details.filled) return;
    ellipse(ctx, "#e2d3b1", 0, -9, 34, 7);
    line(ctx, "#fff1d4", -14, -11, 22, -11, 2);
    if (details.units) {
      path(ctx, "#fff2d7", [-21,-10, -13,-15, 0,-13, 9,-16-details.units*3, 10,-13, 20,-9, 9,-5, -13,-6]);
      line(ctx, "#c4a59c", -10, -9, 10, -10, 1);
    }
  }

  function creamScoop(ctx) {
    ellipse(ctx, "#6d475c", 1, 20, 37, 10);
    ellipse(ctx, "#dfb6a0", 0, 15, 37, 10);
    ellipse(ctx, "#f2cfac", -3, 13, 34, 8);
    path(ctx, "#fff2d3", [-25,12, -22,5, -14,1, -9,-7, 3,-8, 13,-17, 14,-7, 21,0, 25,10, 14,16, -12,17]);
    line(ctx, "#e5c6a7", -21, 8, 18, 6);
    line(ctx, "#fffbe0", -9, 1, 13, -6);
  }

  function whisk(ctx) {
    line(ctx, "#62464e", -26, 22, 7, 0, 8);
    line(ctx, "#d7a482", -25, 22, 8, 0, 4);
    for (const [x, y] of [[22,-9],[16,-15],[26,-3]]) {
      line(ctx, "#624f59", 1, 5, x, y, 4);
      line(ctx, "#f4dec2", 2, 4, x, y - 1, 2);
      line(ctx, "#c0a5a0", x, y, x - 9, y + 9, 2);
    }
  }

  function sinkBasin(ctx) {
    vesselShadow(ctx, 128, 42);
    path(ctx, "#492f44", [-63,-27, 63,-27, 67,22, 45,40, -48,40, -66,21]);
    path(ctx, "#bdc6b3", [-59,-25, 58,-25, 63,18, 43,34, -45,34, -62,18]);
    path(ctx, "#57777c", [-52,-18, 51,-18, 55,15, 37,28, -38,28, -54,14]);
    path(ctx, "#354b62", [-47,-13, 47,-13, 50,15, 34,25, -35,25, -49,13]);
    line(ctx, "#e6dbba", -48, -21, 48, -21, 2);
    line(ctx, "#809b97", -37, 25, 36, 25);
    ellipse(ctx, "#253c53", 1, 13, 10, 5);
    for (const x of [-5, 0, 5]) box(ctx, "#718d8e", x, 12, 2, 2);
  }

  function rinseTap(ctx) {
    path(ctx, "#533b45", [12,11, 12,-11, 4,-21, -17,-22, -27,-17, -26,-8, -18,-7, -17,-13, -1,-13, 3,-9, 3,11]);
    path(ctx, "#c08b59", [9,10, 9,-9, 3,-18, -16,-19, -24,-15, -23,-10, -19,-10, -15,-16, 1,-16, 6,-8, 6,10]);
    line(ctx, "#ffe19f", -15, -18, 2, -16, 2);
    bevel(ctx, "#8b5950", -4, 7, 24, 8, 3);
    box(ctx, "#ebbd81", -2, 7, 18, 2);
  }

  function dishStack(ctx, details) {
    if (details.dish === "cup") {
      const cups = Math.min(3, details.amount || 1);
      for (let num = cups - 1; num > 0; num--) {
        ellipse(ctx, "#845f69", 0, 24 + num * 4, 29, 7);
        ellipse(ctx, "#ebccaa", -1, 23 + num * 4, 29, 6);
      }
      mug(ctx, { fill: details.unwashed ? .22 : 0, liquid: "#98664e" });
    } else {
      const stacked = Math.min(5, details.amount || 1);
      vesselShadow(ctx, 102, 31);
      for (let num = stacked - 1; num >= 0; num--) {
        ellipse(ctx, "#6c505d", 1, num * 6 + 3, 47, 24);
        ellipse(ctx, "#c5a393", 0, num * 6 + 1, 45, 22);
        line(ctx, "#e5c1a3", -25, num * 6 + 20, 20, num * 6 + 20, 2);
      }
      ellipse(ctx, "#f5dfba", 0, -1, 45, 21);
      ellipse(ctx, "#88a197", 0, -1, 36, 17);
      ellipse(ctx, "#f6dfbc", 0, -1, 33, 15);
      box(ctx, "#fff3cc", -21, -19, 26, 2);
      if (details.dish === "mixed") {
        ctx.save();
        ctx.translate(12, -9);
        ctx.scale(.65, .65);
        mug(ctx, { fill: .18, liquid: "#98664e" });
        ctx.restore();
      }
    }
    if (details.unwashed) {
      ellipse(ctx, "#ac795b", -12, 1, 9, 4);
      box(ctx, "#ab7657", 9, -3, 4, 3);
      box(ctx, "#bf8462", 5, 9, 6, 3);
    }
  }

  function dishRack(ctx) {
    vesselShadow(ctx, 121, 35);
    bevel(ctx, "#4d384c", -55, -19, 112, 53, 5);
    bevel(ctx, "#ab755a", -52, -17, 106, 43, 4);
    bevel(ctx, "#586875", -47, -13, 95, 36, 4);
    for (const x of [-39, -27, -14, -1, 12, 25, 38]) {
      line(ctx, "#956b5a", x, 17, x + 2, -10, 5);
      line(ctx, "#edbe91", x - 1, 15, x + 1, -10, 2);
    }
    line(ctx, "#ffcc99", -42, 25, 42, 25);
    box(ctx, "#9ab6ac", 18, 18, 6, 2);
  }

  function dishwasher(ctx, details) {
    vesselShadow(ctx, 112, 51);
    bevel(ctx, "#3b394a", -52, -45, 104, 95, 7);
    bevel(ctx, "#73928b", -49, -43, 97, 88, 5);
    box(ctx, "#a8bcb0", -44, -41, 86, 16);
    box(ctx, "#4e6b68", -43, -26, 85, 5);
    bevel(ctx, "#496571", -40, -18, 79, 57, 6);
    bevel(ctx, "#afbdab", -37, -15, 74, 51, 5);
    bevel(ctx, "#354e64", -32, -8, 63, 34, 5);
    box(ctx, "#788f8b", -27, 21, 48, 3);
    if (details.loaded) {
      for (const x of [-21,-8,5,18]) ellipse(ctx, "#e0ceb6", x, 11, 7, 9);
    } else {
      for (const x of [-21,-8,5,18]) box(ctx, "#71999d", x, 20, 2, 4);
    }
    box(ctx, "#ead9af", -23, -13, 46, 3);
    box(ctx, details.flow ? "#fbd680" : "#576d68", 24, -36, 7, 4);
    if (details.flow) {
      for (let n = 0; n < 9; n++) {
        const y = 17 - (details.fill * 80 + n * 7) % 27;
        ellipse(ctx, "#b2e3daaa", -26 + n * 19 % 50, y, 4, 3);
      }
    }
    box(ctx, "#b7c3af", -40, 41, 71, 1);
  }

  function scrubGuide(ctx, frame, time) {
    for (const [index, [x, y]] of frame.step.scrubMarks.entries()) {
      if (index < frame.units) {
        ellipse(ctx, "#c1e2d7", x - 2, y + 1, 7, 4);
        ellipse(ctx, "#fff8e2", x + 2, y - 1, 4, 3);
        continue;
      }
      ellipse(ctx, "#ba8465", x, y, 8, 5);
      ellipse(ctx, "#dbab7a", x - 1, y - 1, 5, 2);
      if (index === frame.units) {
        const nudge = frame.reduced ? 0 : Math.round(Math.sin(time * 5));
        star(ctx, x + 9, y - 7, 4 + nudge);
        box(ctx, "#fff0b1", x - 12, y, 2, 3);
      }
    }
    const { x, y } = frame.sponge || { x: 93, y: 346 };
    bevel(ctx, "#665246", x - 13, y - 7, 28, 17, 3);
    bevel(ctx, "#ddac58", x - 12, y - 8, 25, 12, 3);
    box(ctx, "#8e9a67", x - 9, y + 4, 18, 4);
    for (const [dx, dy] of [[-8,-4],[-1,-1],[7,-5]]) box(ctx, "#ffe3a0", x + dx, y + dy, 2, 2);
  }

  function drawSprite(ctx, name, x, y, scale, details) {
    if (!name) return;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(scale, scale);
    if (details.tilt) ctx.rotate(details.tilt);
    switch (name) {
      case "teaLeaves": leafTin(ctx); break;
      case "grounds": leafTin(ctx, true); break;
      case "coffeeBeans": beans(ctx); break;
      case "honey": honey(ctx); break;
      case "milk": milk(ctx, details); break;
      case "powder": spice(ctx, true); break;
      case "cinnamon": spice(ctx, false); break;
      case "strawberry":
      case "apple":
      case "caramelApple": plateFruit(ctx, name, details); break;
      case "bread":
      case "toast": toast(ctx, details); break;
      case "kettle": kettle(ctx, details); break;
      case "cup": mug(ctx, details); break;
      case "dripper": dripper(ctx, details); break;
      case "grinder": grinder(ctx, details); break;
      case "toaster": toaster(ctx, details); break;
      case "pan": cookingPot(ctx, details, true); break;
      case "pot": cookingPot(ctx, details); break;
      case "tray": platter(ctx); break;
      case "spoon": spoon(ctx); break;
      case "creamBowl": creamBowl(ctx, details); break;
      case "cream": creamScoop(ctx); break;
      case "whisk": whisk(ctx); break;
      case "planter": planter(ctx, details); break;
      case "wateringCan": wateringCan(ctx, details); break;
      case "mintSeed": seedPacket(ctx, "mint"); break;
      case "chamomileSeed": seedPacket(ctx, "chamomile"); break;
      case "osmanthusSeed": seedPacket(ctx, "osmanthus"); break;
      case "mintSprig": herb(ctx, "mint", 0, 18, 1.55); break;
      case "chamomileBloom": herb(ctx, "chamomile", 0, 18, 1.55); break;
      case "osmanthusBloom": herb(ctx, "osmanthus", 0, 18, 1.55); break;
      case "soilStamp": soilStamp(ctx); break;
      case "herbBasket": herbBasket(ctx); break;
      case "sink": sinkBasin(ctx); break;
      case "dishStack": dishStack(ctx, details); break;
      case "dishRack": dishRack(ctx); break;
      case "dishwasher": dishwasher(ctx, details); break;
    }
    ctx.restore();
  }

  function steam(ctx, x, y, time, intensity, reduced) {
    if (!intensity) return;
    for (let band = 0; band < 3; band++) {
      const phase = reduced ? .35 + .13 * band : (time * .55 + .31 * band) % 1;
      const offset = band * 11 - 11;
      const drift = reduced ? 0 : Math.sin(phase * 5 + band) * 7;
      ctx.globalAlpha = intensity * (1 - phase) * .65;
      for (let i = 0; i < 4; i++) {
        box(ctx, "#fce3c2", x + offset + drift + (i % 2) * 3, y - phase * 61 - i * 4, 4 - (i % 2), 4);
      }
    }
    ctx.globalAlpha = 1;
  }

  function glint(ctx, x, y, time, reduced) {
    ctx.globalAlpha = reduced ? .85 : .62 + Math.sin(time * 3.6) * .22;
    star(ctx, x, y, 6);
    star(ctx, x + 21, y + 10, 3, gold);
    star(ctx, x - 14, y + 19, 2, gold);
    ctx.globalAlpha = 1;
  }

  function garnishGuide(ctx, spots, units, aimed) {
    for (let i = units; i < spots.length; i++) {
      const [x, y] = spots[i].position;
      if (i === units) {
        ellipse(ctx, aimed ? "#fff0a9a8" : "#9a614fbc", x, y, 11, 8);
        for (const side of [-1, 1]) {
          box(ctx, "#fff2be", x + side * 11 - 2, y - 7, 4, 2);
          box(ctx, "#fff2be", x + side * 11 - 2, y + 5, 4, 2);
        }
        box(ctx, "#fff2be", x - 1, y - 1, 2, 2);
      } else {
        ellipse(ctx, "#8e5947b8", x, y, 4, 2);
      }
    }
  }

  function recipeDetails(frame, step) {
    const heat = step.kind === "heat";
    const pour = step.kind === "pour";
    const handling = step.kind === "tap" || step.kind === "rhythm";
    const value = Math.max(0, Math.min(1, Number(frame.progress) || 0));
    const recipe = frame.recipeId || "";
    const finished = step.target === "tray";
    const milkStage = step.item === "milk" || step.item === "spoon" || finished;
    const darkDrink = step.target === "dripper" || recipe === "coffee" || recipe === "honeyLatte" && !milkStage;
    const apple = ["pan", "pot"].includes(step.target);
    const color = darkDrink ? "#865342" : /milkTea|honeyLatte/.test(recipe) ? "#dca175" :
      recipe === "mintTea" ? "#b9a962" : /chamomileTea|osmanthusTea/.test(recipe) ? "#e8b759" : "#a7664b";
    return {
      fill: heat || pour || step.kind === "cycle" ? value : finished || step.target === "toast" || step.target === "cup" ? 1 : 0,
      units: step.item === "powder" ? 3 : frame.units,
      filled: heat || handling || step.target === "dripper" && pour,
      liquid: color,
      flow: (pour || step.kind === "cycle") && frame.holding,
      milk: step.item === "milk" && value > .03 || step.item === "spoon" || finished && /milkTea|honeyLatte/.test(recipe),
      stirred: step.item === "spoon" && frame.units > 0 || finished && recipe === "honeyLatte",
      flips: step.item === "pan" ? frame.units : 0,
      honey: step.item === "honey" ? frame.units : finished && recipe === "honeyTea" ? 1 : 0,
      apple: apple && (heat || handling || step.item === "cinnamon"),
      cinnamon: recipe === "spiceApple" || recipe === "appleCrumble" && frame.index >= 3 || step.item === "cinnamon",
      cream: recipe === "creamToast" && step.item === "strawberry",
      fruit: step.item === "strawberry" || step.item === "powder" ? "strawberry" : step.item === "caramelApple" ? "apple" : null,
      powder: step.item === "powder" ? frame.units : 0,
      open: step.kind === "drop" && step.target === "kettle",
      crop: step.crop, growth: step.growth, bare: step.bare,
      spots: step.target === "toast" ? frame.steps?.find(part => part.spots)?.spots : undefined,
      mint: finished && recipe === "mintTea",
      floral: recipe === "chamomileTea",
      osmanthus: finished && recipe === "osmanthusTea",
      dish: step.dish, amount: step.amount, unwashed: step.unwashed, loaded: step.kind === "cycle",
    };
  }

  function draw(ctx, frame = {}) {
    const garden = frame.recipeId === "garden";
    const cleaning = frame.recipeId === "cleanup";
    preload(garden);
    const height = Math.max(HEIGHT, ctx.canvas.height);
    const offset = (height - HEIGHT) / 2;
    const step = frame.step || {};
    bakeBackdrop(height, garden ? gardenBackdrop : kitchenBackdrop, step.weather);
    const details = recipeDetails(frame, step);
    const time = Number(frame.time) || 0;
    const motion = Boolean(frame.reduced);
    const [sx, sy] = positions.source;
    const [tx, ty] = positions.target;
    const item = step.item;
    const target = step.target;
    const drop = step.kind === "drop";
    const pour = step.kind === "pour";
    const heat = step.kind === "heat";
    const rhythm = step.kind === "rhythm";
    const tapping = step.kind === "tap" || rhythm;
    const dragging = frame.drag;
    ctx.save();
    ctx.scale(ctx.canvas.width / WIDTH, ctx.canvas.height / height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(base, 0, 0);
    if (cleaning) box(ctx, "#273b4d39", 0, 0, WIDTH, height);
    if (step.weather === "rain" && !motion) {
      const windowHeight = height * .31;
      for (let i = 0; i < 11; i++) {
        const x = 118 + i * 49 % 176;
        const y = 15 + (i * 39 + time * (22 + i % 3 * 10)) % windowHeight;
        line(ctx, "rgba(213,227,239,.32)", x, y, x - 2, y + 8, 1);
      }
    }
    const layer = spriteContext;
    layer.clearRect(0, 0, sprites.width, sprites.height);
    layer.save();
    layer.scale(.5, .5);
    workBoard(layer);
    if (item && item !== target && (drop || tapping)) sourceLinen(layer, Boolean(dragging));
    if (cleaning && target === "dishStack") {
      drawSprite(layer, "sink", tx, ty, 1.44, details);
    }
    const aim = drop && (frame.targeted || frame.selected);
    if (aim && !step.spots) {
      ellipse(layer, "#faca867b", tx, ty + 28, 62, 20);
      for (const [x, y] of [[tx-55,ty+28],[tx+55,ty+28],[tx-40,ty+39],[tx+39,ty+39]]) {
        box(layer, "#ffe8a8", x, y, 5, 2);
      }
    }
    if (heat) {
      bevel(layer, "#503140", tx - 59, ty + 18, 119, 36, 7);
      bevel(layer, "#9f6359", tx - 56, ty + 18, 112, 28, 6);
      box(layer, "#d99a76", tx - 50, ty + 26, 94, 3);
      box(layer, "#684353", tx - 14, ty + 35, 30, 6);
      box(layer, details.fill > .05 ? "#fdb473" : "#87605b", tx - 11, ty + 37, Math.max(4, details.fill * 22), 2);
      if (details.fill > .06) {
        ellipse(layer, "#f3a543bb", tx, ty + 15, 34, 8);
        ellipse(layer, "#ffe59b", tx + 4, ty + 14, 21, 4);
      }
    }
    const flip = !motion && rhythm && target === "pan" && frame.status === "success" ? -.1 : 0;
    drawSprite(layer, target, tx, ty, target === "tray" ? 1.15 : TARGET_SCALE, { ...details, tilt: flip });
    if (step.spots) garnishGuide(layer, step.spots, frame.units, aim);
    if (step.kind === "scrub") {
      if (!frame.sponge) sourceLinen(layer);
      scrubGuide(layer, frame, time);
    }
    if (drop && item && item !== target) {
      const sourceDetails = item === "toast" && target === "tray"
        ? { fill: 1, units: 3, fruit: /apple/i.test(frame.recipeId) ? "apple" : "strawberry",
          cream: frame.recipeId === "creamToast", powder: frame.variantId === "powder" || frame.recipeId === "appleCrumble" ? 2 : 0,
          spots: frame.steps?.find(part => part.spots)?.spots }
        : { ...details, fill: target === "tray" ? 1 : 0, remaining: item === "strawberry" ? 3 - (frame.units || 0) : undefined };
      const lift = frame.selected && !motion ? 4 : 0;
      if (dragging && step.spots) {
        drawSprite(layer, item, sx, sy, 1, { ...sourceDetails, remaining: sourceDetails.remaining - 1 });
        berry(layer, dragging.x, dragging.y - 6, 1.08);
      } else if (dragging) {
        layer.globalAlpha = .35;
        drawSprite(layer, item, sx, sy, .83, sourceDetails);
        layer.globalAlpha = 1;
        drawSprite(layer, item, dragging.x, dragging.y - 3, 1.08, sourceDetails);
      } else {
        drawSprite(layer, item, sx, sy - lift, 1, sourceDetails);
      }
    } else if (step.rinse) {
      rinseTap(layer, tx + 33, ty - 48);
      if (frame.holding) pourStream(layer, "#b9eae0", tx + 13, ty - 56, tx + 4, ty - 7);
      for (let n = 0; n < 9 - Math.floor(details.fill * 9); n++) {
        const x = tx - 27 + n * 17 % 57;
        const y = ty - 12 + n * 11 % 28;
        ellipse(layer, "#ebf0d8", x, y, 5, 3);
        box(layer, "#fffbe6", x - 2, y - 2, 2, 1);
      }
    } else if (pour && item && item !== target) {
      const watering = item === "wateringCan";
      const [pourX, pourY] = [tx + (item === "milk" ? 36 : 59), ty - 83];
      const tilt = frame.holding ? (item === "milk" ? -1.14 : -.39) : -.07;
      const scale = .86;
      drawSprite(layer, item, pourX, pourY, scale, { ...details, tilt, fill: 1, uncapped: item === "milk" });
      if (frame.holding) {
        const color = watering ? "#b3d3cc" : item === "milk" ? "#fff0d0" : item === "pot" ? "#c48463" : "#e4a26b";
        const [tipX, tipY] = watering ? [-47, -13] : item === "milk" ? [-2, -29] : item === "kettle" ? [-52, -31] : [-42, -26];
        const startX = pourX + scale * (Math.cos(tilt) * tipX - Math.sin(tilt) * tipY);
        const startY = pourY + scale * (Math.sin(tilt) * tipX + Math.cos(tilt) * tipY);
        pourStream(layer, color, startX, startY, tx + 5, ty - (watering ? 16 : target === "dripper" ? 41 : 27));
        if (watering && !motion) {
          const splash = Math.floor(time * 12) % 6;
          box(layer, "#d5ebe1", tx + 13 + splash, ty - 19 - splash, 2, 2);
          box(layer, "#b0c9bc", tx - 6 - splash, ty - 16 - splash / 2, 2, 2);
        }
      }
    } else if (tapping && item && item !== target) {
      drawSprite(layer, item, sx, sy, 1, details);
      if (item === "honey" || item === "cinnamon") drawSprite(layer, "spoon", sx + 44, sy + 10, .75, details);
    }
    if (rhythm) {
      const x = item === target ? tx + 52 : sx + 29;
      const y = item === target ? ty - 42 : sy - 29;
      if (frame.inZone) {
        ellipse(layer, "#ffc67d70", x, y, 14, 12);
        star(layer, x, y, 7);
      } else {
        bevel(layer, "#644747", x - 5, y - 5, 10, 10, 3);
        box(layer, "#cfaa7c", x - 2, y - 2, 4, 4);
      }
    }
    if (pour && step.ranked && frame.inZone && frame.holding) {
      star(layer, tx + 29, ty - (target === "dripper" ? 45 : 28), 4);
    }
    if (!garden && !cleaning && (heat || pour || target === "cup" && tapping)) {
      const intensity = Math.max(heat ? details.fill : .36, .12);
      steam(layer, tx + 1, target === "dripper" ? ty - 41 : ty - 32, time, intensity, motion);
    }
    if (aim || frame.status === "success" || frame.status?.tone === "success") glint(layer, tx + 51, ty - 47, time, motion);
    if (!motion) {
      for (let i = 0; i < 6; i++) {
        const phase = (time * .15 + i * .173) % 1;
        const x = 44 + i * 62 % 305 + Math.sin(time + i) * 6;
        const y = 156 + (1 - phase) * 231;
        layer.globalAlpha = Math.sin(phase * Math.PI) * .48;
        box(layer, "#ffd8a3", x, y, 2, 2);
      }
      layer.globalAlpha = 1;
    }
    layer.restore();
    ctx.drawImage(sprites, 0, offset, WIDTH, HEIGHT);
    ctx.restore();
  }

  window.WorkbenchArt = Object.freeze({ positions, preload, draw });
})();
