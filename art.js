(() => {
  "use strict";

  const VIEW_WIDTH = 390;
  const VIEW_HEIGHT = 640;
  const themes = {
    cafe:     { sky: ["#292037", "#ad587b", "#f4a577"], town: "#61415f", stone: "#704657", trim: "#be7971", grout: "#4e3043" },
    slope:    { sky: ["#2d234f", "#b36d91", "#ffba85"], town: "#62466c", stone: "#76546f", trim: "#d4948b", grout: "#4a3658" },
    bakery:   { sky: ["#2e234a", "#ad6481", "#ef9a73"], town: "#593852", stone: "#754955", trim: "#c18472", grout: "#492f42" },
    tram:     { sky: ["#272245", "#785576", "#cd837c"], town: "#4e3c60", stone: "#574565", trim: "#ac7c86", grout: "#3b304a" },
    terminus: { sky: ["#262145", "#70587d", "#d39289"], town: "#514261", stone: "#695369", trim: "#b28489", grout: "#413147" },
    lantern:  { sky: ["#232344", "#694574", "#b87780"], town: "#493557", stone: "#714c64", trim: "#b97f81", grout: "#493145" },
    tower:    { sky: ["#202344", "#5d4871", "#a97584"], town: "#403750", stone: "#5f526e", trim: "#a88492", grout: "#3b344d" },
    feast:    { sky: ["#222249", "#6c4d7b", "#dc8e84"], town: "#57446b", stone: "#6d526a", trim: "#c48a85", grout: "#41344c" },
    morningCafe:   { sky: ["#3c3f51", "#af896f", "#f7c18c"], town: "#87656d", stone: "#85626a", trim: "#d4a388", grout: "#63494f" },
    morningMarket: { sky: ["#37484f", "#8f9f91", "#eac6a0"], town: "#697979", stone: "#747b7c", trim: "#afb0a0", grout: "#48555e" },
    serviceCafe:   { sky: ["#50444b", "#b9806a", "#f3bb83"], town: "#935e65", stone: "#88606a", trim: "#cf977e", grout: "#624654" },
    cafeShop:      { sky: ["#4a4150", "#a47d6e", "#eebc8e"], town: "#7b606a", stone: "#815c66", trim: "#ce9c83", grout: "#58404e" }
  };
  const atlasSlots = { cafe: 0, slope: 1, bakery: 2, tram: 3, terminus: 3, lantern: 4, tower: 5, feast: 5 };
  const atlasFloor = [432, 430, 411, 424, 438, 429];
  const atlas = new Image();
  atlas.src = "assets/backdrops.webp";
  const morningAtlas = new Image();
  const morningScenes = {
    morningCafe: { tile: 0, fallback: "cafe", crop: .56, focus: .98 },
    morningMarket: { tile: 1, fallback: "bakery", crop: .55, focus: .78 },
    serviceCafe: { tile: 2, fallback: "cafe", crop: .59, focus: .94 },
    cafeShop: { tile: 0, fallback: "cafe", crop: .46, focus: .82 }
  };

  const foregroundCache = new Map();
  const backdropCache = new Map();
  const spriteCache = new Map();
  let finaleStart = null;
  let slopeLampWasLit = null;
  let slopeLampLitAt = null;
  const offscreen = (width, height) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  };

  const ink = "#261a2a";
  const woodDark = "#4b2c3b";
  const wood = "#835149";
  const gold = "#f9bd77";
  const cafeDoorGap = { x: 94, y: 507 };

  function rect(ctx, color, x, y, width, height) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), width, height);
  }

  function polygon(ctx, color, ...points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fill();
  }

  function pixelPolygon(ctx, color, points) {
    const first = Math.min(...points.map((point) => point[1]));
    const last = Math.max(...points.map((point) => point[1]));
    for (let y = first; y < last; y++) {
      const row = y + 0.5;
      const intersections = [];
      for (let i = 0; i < points.length; i++) {
        const [x1, y1] = points[i];
        const [x2, y2] = points[(i + 1) % points.length];
        if (row >= Math.min(y1, y2) && row < Math.max(y1, y2)) {
          intersections.push(x1 + (x2 - x1) * (row - y1) / (y2 - y1));
        }
      }
      intersections.sort((a, b) => a - b);
      for (let i = 0; i + 1 < intersections.length; i += 2) {
        const x = Math.ceil(intersections[i] - 0.5);
        const width = Math.ceil(intersections[i + 1] - 0.5) - x;
        if (width > 0) rect(ctx, color, x, y, width, 1);
      }
    }
  }

  function tileText(ctx, value, x, y, color, size = 12) {
    ctx.textAlign = "center";
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  function hash(seed) {
    const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return value - Math.floor(value);
  }

  function glow(ctx, x, y, radius, color = "255,173,104", strength = 0.36) {
    const light = ctx.createRadialGradient(x, y, 1, x, y, radius);
    light.addColorStop(0, `rgba(${color},${strength})`);
    light.addColorStop(0.45, `rgba(${color},${strength * 0.35})`);
    light.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function sparkle(ctx, x, y, size, color = "#ffe4ad") {
    rect(ctx, color, x - size, y, size * 2 + 1, 1);
    rect(ctx, color, x, y - size, 1, size * 2 + 1);
    rect(ctx, "#fff0cb", x, y, 1, 1);
  }

  function atlasReady(image) {
    return image.complete && image.naturalWidth > 0;
  }

  function loadMorningAtlas() {
    if (!morningAtlas.getAttribute("src")) morningAtlas.src = "assets/morning-backdrops.webp";
  }

  function sceneAtlas(id, shop) {
    const morning = morningScenes[id];
    if (morning && atlasReady(morningAtlas)) {
      let index = morning.tile;
      if (id === "cafeShop") {
        if (shop?.weather === "rain") index = 3;
        else if (shop?.phase === "summary" || shop?.weather === "breeze") index = 2;
      }
      return { image: morningAtlas, index, rows: 2, floor: .8, morning: true,
        crop: morning.crop, focus: morning.focus };
    }
    const index = atlasSlots[morning?.fallback || id] ?? 0;
    return atlasReady(atlas) ? { image: atlas, index, rows: 3, floor: atlasFloor[index] / 512 } : null;
  }

  function backdrop(id, theme, powered, layout, width, shop) {
    const key = [id, layout?.index, layout?.morning, powered, width, shop?.weather].join(":");
    if (backdropCache.has(key)) return backdropCache.get(key);
    const canvas = offscreen(width, VIEW_HEIGHT);
    const ctx = canvas.getContext("2d");
    const sky = ctx.createLinearGradient(0, 10, 0, 550);
    theme.sky.forEach((color, index) => sky.addColorStop(index / 2, color));
    rect(ctx, sky, 0, 0, canvas.width, canvas.height);

    if (layout) {
      const { image, index, rows, floor, morning } = layout;
      const cellWidth = Math.floor(image.naturalWidth / 2);
      const cellHeight = Math.floor(image.naturalHeight / rows);
      const trim = Math.max(2, Math.floor(Math.min(cellWidth, cellHeight) * 0.012));
      const availableWidth = cellWidth - trim * 2;
      const sourceWidth = Math.round(availableWidth * (layout.crop || 1));
      const cropOffset = Math.round((availableWidth - sourceWidth) * (layout.focus || 0));
      const sourceX = cellWidth * (index % 2) + trim + cropOffset;
      const sourceY = cellHeight * Math.floor(index / 2) + trim;
      ctx.imageSmoothingEnabled = false;
      const sourceHeight = cellHeight - trim * 2;
      const sourceFloorY = Math.round(floor * cellHeight) - trim;
      const floorY = 507;
      ctx.drawImage(image, sourceX, sourceY, sourceWidth, sourceFloorY, 0, 0, canvas.width, floorY);
      ctx.drawImage(image, sourceX, sourceY + sourceFloorY, sourceWidth, sourceHeight - sourceFloorY,
        0, floorY, canvas.width, VIEW_HEIGHT - floorY);
      if (id === "tower" || id === "feast") {
        ctx.save();
        ctx.scale(canvas.width / sourceWidth, floorY / sourceFloorY);
        clockDial(ctx, 158 * cellWidth / 512 - trim, 173 * cellHeight / 512 - trim,
          25 * cellWidth / 512, powered);
        ctx.restore();
      }
      const shade = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
      shade.addColorStop(0, morning ? "rgba(42,31,45,.13)" : "rgba(22,15,35,.26)");
      shade.addColorStop(0.55, "rgba(22,15,35,.04)");
      shade.addColorStop(1, morning ? "rgba(32,21,43,.33)" : "rgba(32,21,43,.5)");
      rect(ctx, shade, 0, 0, canvas.width, VIEW_HEIGHT);
      if (id === "cafeShop" && shop?.weather === "mist") {
        const haze = ctx.createLinearGradient(0, 100, 0, 520);
        haze.addColorStop(0, "rgba(184,202,222,.04)");
        haze.addColorStop(0.5, "rgba(185,209,217,.20)");
        haze.addColorStop(1, "rgba(185,209,217,0)");
        rect(ctx, haze, 0, 100, canvas.width, 420);
      }
    } else {
      drawSkyline(ctx, theme, id, canvas.width);
    }
    backdropCache.set(key, canvas);
    return canvas;
  }

  function drawSkyline(ctx, theme, id, width) {
    const evening = ["tram", "terminus", "lantern", "tower", "feast"].includes(id);
    glow(ctx, width * 0.63, 347, 240, "255,172,122", evening ? 0.29 : 0.56);
    for (let i = 0; i < 65; i++) {
      const x = hash(i * 21) * width;
      const y = 38 + hash(i * 21 + 1) * 235;
      if (hash(i + 85) > 0.8) sparkle(ctx, x, y, 2, "#e4b0a3");
      else rect(ctx, "rgba(249,216,197,.58)", x, y, 1, 1);
    }
    for (let band = 0; band < 5; band++) {
      for (let i = 0; i < 32; i++) {
        const x = hash(i + band * 19) * width - 60;
        const y = 112 + band * 49 + hash(i + band * 8) * 29;
        const w = 10 + hash(i * 19 + 2) * 83;
        rect(ctx, band % 2 ? "rgba(235,140,134,.19)" : "rgba(251,172,151,.22)", x, y, w, 2 + hash(i) * 5);
      }
    }
    for (let band = 0; band < 3; band++) {
      let x = -15;
      let i = 0;
      while (x < width + 10) {
        const seed = i * 137 + band * 15;
        const w = 13 + Math.floor(hash(seed) * 34);
        const y = 330 + band * 41 + Math.round(hash(seed + 2) * 78);
        const building = [theme.town, "#55415f", "#46354f"][band];
        if (i % 3 === 0) {
          polygon(ctx, building, x - 3, y + 5, x + w * 0.55, y - 19, x + w + 3, y + 5);
          rect(ctx, building, x + w * 0.7, y - 16, 4, 11);
        }
        rect(ctx, building, x, y, w, 212);
        rect(ctx, "#795567", x, y + 4, w, 2);
        for (let wy = y + 13; wy < 530; wy += 18) {
          for (let wx = x + 5; wx < x + w - 3; wx += 8) {
            if (hash(seed + wx * 18 + wy) > 0.48) {
              rect(ctx, band === 2 ? "#b77879" : "#cf8b84", wx, wy, 2, 4);
            }
          }
        }
        x += w - 1;
        i++;
      }
    }
  }

  function lamp(ctx, x, feet, height, lit = true) {
    const y = feet - height;
    if (lit) glow(ctx, x, y + 7, 55);
    rect(ctx, "#292335", x - 2, y + 19, 5, height - 19);
    rect(ctx, "#71505a", x - 1, y + 20, 1, height - 22);
    rect(ctx, "#332639", x - 8, feet - 5, 17, 5);
    polygon(ctx, ink, x - 12, y + 3, x, y - 4, x + 12, y + 3);
    rect(ctx, ink, x - 9, y + 3, 19, 18);
    rect(ctx, lit ? "#ffcc8b" : "#6d5468", x - 6, y + 5, 13, 13);
    rect(ctx, lit ? "#fff0bb" : "#8c6171", x - 4, y + 5, 4, 11);
    rect(ctx, "#865f68", x + 1, y + 4, 2, 15);
    rect(ctx, ink, x - 8, y + 20, 17, 3);
  }

  function slopeLampBrightness(frame) {
    const lit = Boolean(frame.flags.slopeLampLit ?? frame.flags.cakeRecovered);
    if (lit && slopeLampWasLit === false) slopeLampLitAt = frame.time;
    if (!lit || slopeLampWasLit === null) slopeLampLitAt = null;
    slopeLampWasLit = lit;
    if (!lit) return 0;
    if (!frame.time || slopeLampLitAt === null) return 1;
    const rise = Math.max(0, Math.min(1, (frame.time - slopeLampLitAt) / 0.62));
    const eased = 1 - (1 - rise) ** 2;
    return Math.min(1, eased * (1 + 0.22 * (1 - rise) * Math.sin(rise * 31)));
  }

  function slopeRightLight(ctx, brightness) {
    const shade = ctx.createRadialGradient(631, 496, 26, 631, 496, 187);
    const shadow = 0.77 - brightness * 0.32;
    shade.addColorStop(0, `rgba(16,14,34,${shadow})`);
    shade.addColorStop(0.68, `rgba(22,19,43,${shadow * 0.45})`);
    shade.addColorStop(1, "rgba(22,19,43,0)");
    rect(ctx, shade, 444, 309, 374, 374);

    if (brightness > 0) {
      const beam = ctx.createLinearGradient(0, 346, 0, 548);
      beam.addColorStop(0, `rgba(255,213,147,${0.28 * brightness})`);
      beam.addColorStop(0.65, `rgba(248,171,91,${0.24 * brightness})`);
      beam.addColorStop(1, "rgba(243,152,79,0)");
      polygon(ctx, beam, 635, 347, 649, 347, 666, 405, 666, 539, 581, 546,
        542, 519, 553, 490, 571, 462, 601, 402);
      glow(ctx, 608, 493, 93, "255,184,105", 0.43 * brightness);
    }
    lamp(ctx, 641, 423, 92, brightness > 0.3);
  }

  function slopeLampRing(ctx, x, y, frame, brightness) {
    const chain = x - 8;
    const ring = y + 16;
    rect(ctx, "#342634", chain - 2, y + 3, 4, 13);
    for (let link = y + 4; link < ring - 3; link += 4) {
      rect(ctx, "#9f785a", chain - 1, link, 2, 2);
      rect(ctx, "#594151", chain, link + 2, 1, 2);
    }
    rect(ctx, "#302535", chain - 4, ring - 5, 8, 2);
    rect(ctx, "#302535", chain - 5, ring - 3, 2, 6);
    rect(ctx, "#302535", chain + 3, ring - 3, 2, 6);
    rect(ctx, "#302535", chain - 4, ring + 3, 8, 2);
    rect(ctx, "#d3a16d", chain - 3, ring - 4, 6, 2);
    rect(ctx, "#ba895f", chain - 4, ring - 2, 2, 5);
    rect(ctx, "#88634f", chain + 2, ring - 2, 2, 5);
    rect(ctx, "#ad7a57", chain - 3, ring + 3, 6, 1);
    if (frame.flags.slopeUp && brightness === 0) {
      const catchingLight = !frame.time || Math.sin(frame.time * 2) > 0.58;
      rect(ctx, catchingLight ? "#ffe0a4" : "#d3a16d", chain - 3, ring - 4, 2, 1);
    }
  }

  function slopeDirectionSign(ctx, x, y, brightness, label) {
    rect(ctx, "#1d1929", x - 4, y + 7, 7, 27);
    rect(ctx, "#362b3c", x - 4, y + 7, 2, 25);
    rect(ctx, "#1b1928", x - 33, y - 13, 66, 27);
    rect(ctx, "#332a3c", x - 31, y - 11, 62, 23);
    rect(ctx, "#211d2d", x - 29, y - 8, 58, 18);
    rect(ctx, "#393044", x - 27, y + 8, 52, 1);
    if (brightness <= 0) return;

    ctx.save();
    ctx.globalAlpha = brightness;
    rect(ctx, "#69464c", x - 4, y + 9, 6, 25);
    rect(ctx, "#a16b53", x - 3, y + 10, 2, 21);
    rect(ctx, "#523247", x - 33, y - 13, 66, 27);
    rect(ctx, "#c58c66", x - 31, y - 11, 62, 23);
    rect(ctx, "#765044", x - 29, y - 9, 58, 19);
    rect(ctx, "#a47556", x - 27, y + 8, 54, 1);
    rect(ctx, "#ecbc81", x - 26, y - 6, 2, 2);
    tileText(ctx, label, x - 4, y + 5, "#fff1c3", 13);
    rect(ctx, "#f3c485", x + 19, y, 7, 2);
    rect(ctx, "#f3c485", x + 23, y - 2, 2, 6);
    ctx.restore();
  }

  function brick(ctx, x, y, width, height, theme, spacingX = 24, spacingY = 15) {
    rect(ctx, theme.grout, x, y, width, height);
    for (let row = 0; row * spacingY < height; row++) {
      for (let tx = row % 2 ? -Math.floor(spacingX / 2) : 0; tx < width; tx += spacingX) {
        const dy = row * spacingY;
        const left = Math.max(tx, 0);
        const w = Math.min(tx + spacingX - 1, width) - left;
        const h = Math.min(spacingY - 1, height - dy);
        if (w <= 0 || h <= 0) continue;
        rect(ctx, theme.stone, x + left, y + dy, w, h);
        if (hash(tx * 15 + row * 61) > 0.37) {
          rect(ctx, theme.trim, x + left + 1, y + dy + 1, Math.max(1, w - 4), 1);
        }
        if (h > 5 && w > 7) {
          rect(ctx, theme.grout, x + left + 3 + hash(left + dy) * (w - 5), y + dy + 5, 2, 1);
        }
      }
    }
  }

  function arch(ctx, color, x, y, width, height) {
    const r = width / 2;
    ctx.beginPath();
    ctx.moveTo(x, y + height);
    ctx.lineTo(x, y + r);
    ctx.arc(x + r, y + r, r, Math.PI, Math.PI * 2);
    ctx.lineTo(x + width, y + height);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function windowArch(ctx, x, y, width, height, lit = true) {
    if (lit) glow(ctx, x + width / 2, y + height / 2, width * 1.4, "255,164,104", 0.26);
    arch(ctx, "#392636", x - 3, y - 3, width + 6, height + 5);
    arch(ctx, "#bb7f71", x, y, width, height);
    arch(ctx, lit ? "#db905e" : "#4b3c63", x + 4, y + 4, width - 8, height - 7);
    if (lit) {
      rect(ctx, "#f5b275", x + 7, y + width / 2, width - 14, height - width / 2 - 5);
      rect(ctx, "#ffcc86", x + 8, y + width / 2, 4, height - width / 2 - 8);
    }
    rect(ctx, "#5f3948", x + width / 2 - 2, y + 5, 4, height - 8);
    rect(ctx, "#5f3948", x + 4, y + height * 0.63, width - 8, 3);
    rect(ctx, "#422938", x - 5, y + height, width + 10, 5);
    rect(ctx, "#d18e76", x - 5, y + height, width + 10, 2);
  }

  function cherryTree(ctx, x, y, size, seed) {
    const palette = ["#41304b", "#874b74", "#b8628b", "#d588a6", "#eea8b7", "#f7c2b7"];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    polygon(ctx, "#33283d", -12, 0, -1, -47, 0, -118, -13, -158, -7, -165, 9, -121, 13, -44, 20, 0);
    polygon(ctx, "#754753", 1, -1, 5, -62, 2, -110, 6, -120, 11, -51, 14, 0);
    for (let n = 0; n < 5; n++) {
      const side = n % 2 ? 1 : -1;
      const base = -66 - n * 14;
      polygon(ctx, "#443047", 2, base, side * 30, base - 39, side * (69 - n * 6), base - 52,
        side * 38, base - 31, 4, base + 9);
    }
    for (let i = 0; i < 180; i++) {
      const a = hash(i * 9 + seed) * Math.PI * 2;
      const r = Math.sqrt(hash(i * 11 + seed));
      const px = Math.cos(a) * r * 102;
      const py = -154 + Math.sin(a) * r * 71 - Math.abs(px) * 0.1;
      const w = 5 + Math.round(hash(i * 29 + seed) * 15);
      const h = 4 + Math.round(hash(i * 31 + seed) * 9);
      const color = palette[Math.min(5, Math.floor(hash(i * 33 + seed) * 6))];
      rect(ctx, color, px - w / 2 + 2, py - h / 2, w - 4, h);
      rect(ctx, color, px - w / 2, py - h / 2 + 2, w, Math.max(2, h - 4));
      if (i % 5 === 0) rect(ctx, "#ffcbbf", px - 2, py - 2, 3, 2);
    }
    ctx.restore();
  }

  function flowerBeds(ctx, start, end, y, seed) {
    const foliage = ["#33483e", "#526049", "#6e6a54", "#423648"];
    for (let x = start; x < end; x += 4) {
      const r = hash(x * 23 + seed);
      if (r < 0.22) continue;
      rect(ctx, foliage[Math.floor(r * foliage.length)], x, y - 3 - r * 12, 5, 4 + r * 12);
      if (r > 0.74) {
        const c = r > 0.9 ? "#f7b6ad" : "#b37199";
        rect(ctx, c, x - 1, y - 11 - r * 5, 5, 2);
        rect(ctx, c, x + 1, y - 13 - r * 5, 2, 6);
      }
    }
  }

  function pavement(ctx, scene, theme, flags, width) {
    const getY = (x) => scene.walkY ? scene.walkY(x, flags) : (scene.ground || 525);
    const surface = [];
    for (let x = 0; x < width; x += 6) {
      const y = getY(x);
      surface.push(y);
      rect(ctx, theme.grout, x, y, 6, 660 - y);
      rect(ctx, theme.trim, x, y, 6, 3);
      rect(ctx, theme.stone, x, y + 3, 6, 12);
    }
    for (let row = 0; row < 7; row++) {
      for (let x = row % 2 ? -10 : 0; x < width; x += 24) {
        const index = Math.min(surface.length - 1, Math.max(0, Math.floor(x / 6)));
        const y = surface[index] + 17 + row * 17;
        rect(ctx, row % 2 ? theme.stone : theme.grout, x + 1, y + 1, 22, 15);
        if (hash(x * 19 + row * 13) > 0.3) rect(ctx, theme.trim, x + 4, y + 1, 12, 1);
        if (hash(x * 27 + row * 79) > 0.52) rect(ctx, theme.grout, x + 6, y + 8, 6, 2);
      }
    }
    const shadow = ctx.createLinearGradient(0, 535, 0, 660);
    shadow.addColorStop(0, "rgba(25,17,37,0)");
    shadow.addColorStop(1, "rgba(23,16,35,.72)");
    rect(ctx, shadow, 0, 535, width, 125);
  }

  function cafeInterior(ctx, width, ground) {
    const walls = ctx.createLinearGradient(0, 0, 0, ground);
    walls.addColorStop(0, "#2c1e33");
    walls.addColorStop(0.54, "#624051");
    walls.addColorStop(1, "#402937");
    rect(ctx, walls, 0, 72, width, ground - 72);
    for (let x = 7; x < width; x += 13) {
      rect(ctx, "rgba(246,181,154,.10)", x, 137, 1, ground - 137);
      if (x % 4 === 0) rect(ctx, "rgba(26,17,34,.35)", x + 3, 153, 1, ground - 153);
    }
    rect(ctx, "#392331", 0, ground - 76, width, 8);
    rect(ctx, "#a66c61", 0, ground - 76, width, 2);
    rect(ctx, "#311f2d", 0, 114, width, 14);
    rect(ctx, "#744855", 0, 114, width, 3);
    const windowX = Math.round(width * 0.56);
    const windowW = Math.min(126, width - windowX - 45);
    windowArch(ctx, windowX, 214, windowW, 181, true);
    const dawn = ctx.createLinearGradient(0, 236, 0, 390);
    dawn.addColorStop(0, "#b46d88");
    dawn.addColorStop(0.78, "#ffb787");
    dawn.addColorStop(1, "#e08e76");
    arch(ctx, dawn, windowX + 5, 219, windowW - 10, 171);
    for (let dx = 8; dx < windowW - 9; dx += 10) {
      const y = 357 + hash(dx * 13) * 21;
      rect(ctx, "#8c607b", windowX + dx, y, 9, 388 - y);
      rect(ctx, "#ffd8a4", windowX + dx + 3, y + 4, 2, 3);
    }
    rect(ctx, "#704353", windowX + windowW / 2 - 2, 220, 4, 171);
    rect(ctx, "#704353", windowX + 4, 332, windowW - 8, 5);
    glow(ctx, windowX + windowW / 2, 405, 120, "255,170,113", 0.25);
    for (let i = 0; i < 4; i++) {
      const x = 54 + i * 24;
      const y = 277 - (i % 2) * 4;
      rect(ctx, ink, x - 2, y - 2, 15, 29);
      rect(ctx, ["#9b6771", "#bfa48c", "#b88372", "#7e8b81"][i], x, y, 11, 24);
      rect(ctx, "#dbc2a3", x + 2, y + 7, 7, 10);
      rect(ctx, "#603d50", x - 1, y - 3, 13, 4);
    }
    rect(ctx, "#412939", 42, 302, 113, 8);
    rect(ctx, "#9b6358", 42, 302, 113, 2);
    rect(ctx, "#573645", 58, 309, 5, 14);
    rect(ctx, "#573645", 139, 309, 5, 14);
    const pendantX = Math.round(width * 0.35);
    rect(ctx, "#382436", pendantX - 1, 127, 3, 64);
    glow(ctx, pendantX, 206, 92, "255,188,115", 0.31);
    polygon(ctx, "#4d2c3d", pendantX - 21, 200, pendantX - 8, 187, pendantX + 9, 187, pendantX + 22, 200);
    rect(ctx, "#e09778", pendantX - 18, 199, 36, 2);
    rect(ctx, "#ffe6ac", pendantX - 9, 201, 18, 4);
  }

  function cafeCounter(ctx, x, y, width) {
    rect(ctx, "#2c1d2c", x, y, width, 80);
    rect(ctx, "#79504f", x + 4, y + 7, width - 8, 66);
    rect(ctx, "#ba8168", x - 4, y, width + 8, 5);
    rect(ctx, "#3a2430", x - 4, y + 5, width + 8, 5);
    for (let px = x + 10; px < x + width - 9; px += 15) {
      rect(ctx, "#946051", px, y + 12, 1, 57);
      rect(ctx, "#5b3b43", px + 1, y + 12, 1, 57);
    }
    rect(ctx, "#4e3240", x, y + 70, width, 5);
  }

  function bakeryShop(ctx, width, ground) {
    const x = Math.round(width * 0.17);
    const wallWidth = Math.round(width * 0.68);
    brick(ctx, x, 218, wallWidth, ground - 218, themes.bakery, 28, 16);
    rect(ctx, "#3d2536", x - 10, 221, wallWidth + 20, 16);
    rect(ctx, "#a86d62", x - 9, 222, wallWidth + 18, 4);
    polygon(ctx, "#4a2d41", x - 12, 218, x + 20, 182, x + wallWidth - 9, 171, x + wallWidth + 14, 218);
    for (let ry = 184; ry <= 216; ry += 6) {
      rect(ctx, "#694355", x + Math.max(0, 218 - ry), ry, wallWidth - Math.max(0, 218 - ry) * 2, 2);
    }
    rect(ctx, "#3d2a3a", x + 33, 264, wallWidth - 66, 32);
    rect(ctx, "#d78e70", x + 35, 266, wallWidth - 70, 28);
    rect(ctx, "#563445", x + 38, 269, wallWidth - 76, 22);
    tileText(ctx, "陈记面包铺", x + wallWidth / 2, 285, "#ffdcad", 14);
    const paneX = x + 26;
    const paneY = 319;
    const paneW = Math.round(wallWidth * 0.57);
    glow(ctx, paneX + paneW / 2, 382, 120, "255,182,106", 0.35);
    rect(ctx, "#3b2c3d", paneX - 5, paneY - 4, paneW + 11, 118);
    rect(ctx, "#d28961", paneX, paneY, paneW, 111);
    rect(ctx, "#ffbe82", paneX + 6, paneY + 5, paneW - 12, 101);
    for (let dx = 0; dx < paneW + 10; dx += 17) {
      const color = dx % 2 ? "#c07678" : "#ecb0a0";
      polygon(ctx, color, paneX - 5 + dx, paneY - 12, paneX + 12 + dx, paneY - 12,
        paneX + 17 + dx, paneY + 12, paneX + dx, paneY + 12);
      rect(ctx, "#603c55", paneX + dx, paneY + 12, 17, 3);
    }
    for (let ry = 365; ry < 418; ry += 22) {
      rect(ctx, "#82514d", paneX + 6, ry, paneW - 12, 3);
      for (let px = paneX + 15; px < paneX + paneW - 11; px += 15) {
        rect(ctx, "#b77957", px - 2, ry - 6, 12, 6);
        rect(ctx, "#e6a661", px, ry - 8, 9, 5);
        rect(ctx, "#ffce85", px + 1, ry - 8, 5, 1);
      }
    }
    rect(ctx, "#734450", paneX + paneW / 2, paneY + 13, 4, 94);
    windowArch(ctx, x + wallWidth - 60, 333, 38, ground - 333, true);
    flowerBeds(ctx, x + 4, x + 35, ground, 11);
    flowerBeds(ctx, x + wallWidth - 36, x + wallWidth, ground, 24);
  }

  function ruins(ctx, x, y, width, height, theme, archCount = 3) {
    const openingW = Math.floor(width / (archCount * 1.48));
    const gap = Math.floor((width - archCount * openingW) / (archCount + 1));
    brick(ctx, x, y, width, height, theme, 24, 15);
    for (let i = 0; i < archCount; i++) {
      const ax = x + gap * (i + 1) + openingW * i;
      arch(ctx, theme.trim, ax - 5, y + 15, openingW + 10, height - 14);
      arch(ctx, theme.grout, ax, y + 20, openingW, height - 19);
      arch(ctx, "#362e48", ax + 3, y + 24, openingW - 6, height - 23);
    }
    rect(ctx, theme.trim, x - 4, y, width + 8, 5);
    rect(ctx, theme.grout, x - 4, y + 5, width + 8, 4);
  }

  function tramPlatform(ctx, width, ground, terminal) {
    const base = terminal ? 56 : 19;
    ruins(ctx, base, ground - 139, width - base * 2, 139, terminal ? themes.terminus : themes.tram, 4);
    rect(ctx, "#312535", 0, 318, width, 2);
    rect(ctx, "#b18488", 0, 319, width, 1);
    for (let x = 35; x < width; x += 176) {
      rect(ctx, "#3b2b40", x, 311, 4, ground - 311);
      rect(ctx, "#ac797d", x, 312, 1, ground - 312);
      rect(ctx, "#382a3e", x - 12, 316, 29, 3);
    }
    const sx = width * 0.52;
    rect(ctx, "#3e2a42", sx - 47, 343, 94, 26);
    rect(ctx, "#b88783", sx - 45, 345, 90, 22);
    rect(ctx, "#65475f", sx - 42, 347, 84, 18);
    tileText(ctx, terminal ? "终点站" : "夜班电车", sx, 360, "#ffddb1", 12);
  }

  function lanternAlley(ctx, width, ground) {
    const passage = Math.round(width * 0.38);
    const entrance = Math.round(width * 0.25);
    brick(ctx, 0, 178, passage, ground - 178, themes.lantern, 25, 16);
    brick(ctx, passage + entrance, 201, width - passage - entrance, ground - 201, themes.lantern, 25, 16);
    const beam = "#533648";
    for (let x = -8; x < width; x += 22) {
      rect(ctx, beam, x, 280, 16, 8);
      rect(ctx, "#9e666b", x, 280, 16, 2);
    }
    rect(ctx, "#443043", 0, 271, width, 10);
    rect(ctx, "#b07875", 0, 271, width, 3);
    windowArch(ctx, Math.round(passage * 0.24), 326, Math.round(passage * 0.44), 92, true);
    const right = passage + entrance + Math.round((width - passage - entrance) * 0.24);
    windowArch(ctx, right, 340, 61, 72, false);
    ctx.strokeStyle = "#b9817a";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(passage + 2, ground);
    ctx.lineTo(passage + 2, 375);
    ctx.quadraticCurveTo(passage + entrance / 2, 270, passage + entrance - 2, 375);
    ctx.lineTo(passage + entrance - 2, ground);
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const x = 25 + i * (width - 50) / 4;
      if (i % 2 === 0) {
        rect(ctx, "#674457", x, 285, 1, 20 + (i % 3) * 7);
        paperLantern(ctx, x, 318 + (i % 3) * 7, "#a46974", false, "");
      }
    }
    flowerBeds(ctx, 9, passage - 16, ground, 31);
    flowerBeds(ctx, passage + entrance + 10, width - 10, ground, 33);
  }

  function towerFacade(ctx, width, ground, running) {
    const center = Math.round(width * 0.52);
    const bodyWidth = Math.min(232, width - 36);
    const left = center - bodyWidth / 2;
    const top = 103;
    brick(ctx, left, top, bodyWidth, ground - top, themes.tower, 24, 16);
    polygon(ctx, "#453950", left - 22, top, center, top - 61, left + bodyWidth + 22, top);
    polygon(ctx, "#75546a", left + 6, top - 3, center, top - 52, left + bodyWidth - 5, top - 3);
    rect(ctx, "#b6848d", left - 13, top - 2, bodyWidth + 26, 5);
    rect(ctx, "#42344b", left - 7, top + 10, bodyWidth + 14, 7);
    for (const x of [left + 13, left + bodyWidth - 19]) {
      rect(ctx, "#514057", x, top + 17, 7, ground - top - 17);
      rect(ctx, "#9e7485", x, top + 17, 2, ground - top - 17);
    }
    windowArch(ctx, left + 22, 293, 36, 92, running);
    windowArch(ctx, left + bodyWidth - 58, 293, 36, 92, running);
    arch(ctx, "#48394e", center - 40, 308, 80, ground - 308);
    arch(ctx, "#6a5067", center - 30, 318, 60, ground - 318);
    arch(ctx, "#382d47", center - 24, 322, 48, ground - 322);
    if (running) glow(ctx, center, 207, 104, "255,185,102", 0.47);
    ctx.beginPath();
    ctx.arc(center, 207, 54, 0, Math.PI * 2);
    ctx.fillStyle = "#413047";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(center, 207, 49, 0, Math.PI * 2);
    ctx.fillStyle = "#c0988c";
    ctx.fill();
    clockDial(ctx, center, 207, 44, running);
  }

  function clockDial(ctx, x, y, radius, running) {
    const face = ctx.createLinearGradient(x, y - radius, x, y + radius);
    face.addColorStop(0, running ? "#ffe4a6" : "#edcb99");
    face.addColorStop(1, running ? "#df9e68" : "#c99575");
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = face;
    ctx.fill();
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      const mark = i % 3 ? radius / 24 : radius / 12;
      rect(ctx, "#76545d", x + Math.sin(a) * radius * 0.86 - mark / 2,
        y + Math.cos(a) * radius * 0.86 - mark / 2, mark, mark);
    }
    const timeAngles = running ? [Math.PI * 1.08, Math.PI * 0.78] : [Math.PI * 1.08, Math.PI];
    ctx.strokeStyle = "#50374b";
    ctx.lineWidth = radius / 16;
    ctx.beginPath();
    for (let i = 0; i < 2; i++) {
      const length = radius * (i ? 0.76 : 0.54);
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.sin(timeAngles[i]) * length, y - Math.cos(timeAngles[i]) * length);
    }
    ctx.stroke();
    const pin = Math.max(2, radius / 8);
    rect(ctx, "#b87668", x - pin / 2, y - pin / 2, pin, pin);
  }

  function bench(ctx, x, y, width = 60) {
    rect(ctx, ink, x - width / 2 + 4, y - 5, 4, 14);
    rect(ctx, ink, x + width / 2 - 8, y - 5, 4, 14);
    rect(ctx, woodDark, x - width / 2, y - 18, width, 19);
    rect(ctx, "#9b685d", x - width / 2, y - 18, width, 3);
    rect(ctx, wood, x - width / 2 + 1, y - 11, width - 2, 3);
    rect(ctx, "#b18169", x - width / 2 - 2, y - 3, width + 4, 4);
  }

  function terrace(ctx, x, y, width, height, theme) {
    brick(ctx, x, y, width, height, theme, 25, 16);
    rect(ctx, "#4b344e", x - 4, y, width + 8, 7);
    rect(ctx, theme.trim, x - 4, y, width + 8, 3);
    for (let bx = x; bx < x + width; bx += 10) {
      rect(ctx, "#594050", bx, y - 27, 3, 27);
      rect(ctx, "#a06b6d", bx, y - 27, 1, 24);
    }
    rect(ctx, "#78505e", x - 2, y - 28, width + 4, 4);
    flowerBeds(ctx, x + 10, x + width - 10, y, 58);
  }

  function foreground(scene, frame, theme, usingAtlas) {
    const ground = scene.ground || 525;
    const width = scene.width || VIEW_WIDTH;
    const flags = frame.flags;
    const powered = Boolean(flags.feastStarted || flags.feastDone);
    const geometry = frame.id === "slope"
      ? [Boolean(flags.ladderSet), Boolean(flags.slopeUp)]
      : [];
    const key = [frame.id, width, ground, usingAtlas, powered, ...geometry].join(":");
    if (foregroundCache.has(key)) return foregroundCache.get(key);
    const canvas = offscreen(width, 700);
    const ctx = canvas.getContext("2d");
    if (!usingAtlas) switch (frame.id) {
      case "cafe": {
        cafeInterior(ctx, width, ground);
        break;
      }
      case "morningCafe": case "serviceCafe": case "cafeShop":
        cafeInterior(ctx, width, ground);
        break;
      case "morningMarket":
        bakeryShop(ctx, width, ground);
        break;
      case "slope": {
        cherryTree(ctx, 92, ground - 29, 1.45, 13);
        cherryTree(ctx, width - 18, ground - 59, 1.15, 72);
        break;
      }
      case "bakery": bakeryShop(ctx, width, ground); break;
      case "tram": tramPlatform(ctx, width, ground, false); break;
      case "terminus": tramPlatform(ctx, width, ground, true); break;
      case "lantern": lanternAlley(ctx, width, ground); break;
      case "tower": towerFacade(ctx, width, ground, powered); break;
      case "feast": {
        ruins(ctx, 0, ground - 152, width, 92, themes.feast, 5);
        windowArch(ctx, 26, 259, 58, 113, true);
        windowArch(ctx, width - 91, 243, 58, 125, true);
        break;
      }
    }
    if (!usingAtlas || frame.id === "slope") {
      const terrainFlags = frame.id === "slope" ? { ...flags, slopeUp: false } : flags;
      pavement(ctx, scene, theme, terrainFlags, width);
    }
    if (frame.id === "cafe") {
      cafeCounter(ctx, 177, ground - 75, 273);
    }
    if (frame.id === "morningCafe") {
      cafeCounter(ctx, 115, ground - 74, Math.min(330, width - 142));
    }
    if (frame.id === "serviceCafe") {
      cafeCounter(ctx, 204, ground - 62, 150);
    }
    if (frame.id === "morningMarket") {
      cafeCounter(ctx, 146, ground - 90, 327);
      for (let x = 153; x < 467; x += 21) {
        rect(ctx, "#7e8e7b", x, ground - 88, 11, 6);
        rect(ctx, "#bac0a0", x, ground - 89, 11, 2);
      }
    }
    if (frame.id === "cafeShop") {
      cafeCounter(ctx, 19, ground - 81, 350);
    }
    if (frame.id === "tram") {
      rect(ctx, "#332936", 0, ground + 12, width, 3);
      rect(ctx, "#a68a8b", 0, ground + 11, width, 2);
      rect(ctx, "#332936", 0, ground + 26, width, 3);
      rect(ctx, "#907481", 0, ground + 25, width, 2);
      for (let x = 11; x < width; x += 25) rect(ctx, "#543b4a", x, ground + 14, 5, 10);
    }
    if (frame.id === "terminus" && !usingAtlas) bench(ctx, width * 0.48, ground - 8, 103);
    if (frame.id === "slope") {
      terrace(ctx, 500, 423, width - 500, ground - 423, theme);
      flowerBeds(ctx, 10, width * 0.37, ground + 2, 24);
    }
    if (frame.id === "feast") {
      flowerBeds(ctx, 0, width * 0.27, ground + 2, 54);
      flowerBeds(ctx, width * 0.73, width, ground + 2, 56);
    }
    foregroundCache.set(key, canvas);
    return canvas;
  }

  const people = {
    player:  { hair: "#241d29", sheen: "#53404d", coat: "#363043", shade: "#262334", trim: "#b19096" },
    driver:  { hair: "#332b3d", sheen: "#615464", coat: "#506680", shade: "#2b3f5a", trim: "#98a4a4" },
    baker:   { hair: "#573740", sheen: "#8e5d60", coat: "#a45969", shade: "#673c54", trim: "#f1ba92" },
    child:   { hair: "#513440", sheen: "#8d565e", coat: "#877e9c", shade: "#4e526e", trim: "#eec3a2" },
    grandma: { hair: "#a391a0", sheen: "#d4bcb6", coat: "#826a90", shade: "#5c466b", trim: "#c5a8a3" },
    courier: { hair: "#452d3c", sheen: "#8e6264", coat: "#6a8c84", shade: "#3c5a63", trim: "#f3be8c" },
    vendor:  { hair: "#544044", sheen: "#8a6b61", coat: "#78946d", shade: "#4e695b", trim: "#ebc797" },
    helper:  { hair: "#593f40", sheen: "#9a6f59", coat: "#759c93", shade: "#536c70", trim: "#f4d4a5" }
  };

  function cacheSprite(key, width, height, paint) {
    if (!spriteCache.has(key)) {
      const bitmap = offscreen(width, height);
      paint(bitmap.getContext("2d"));
      spriteCache.set(key, bitmap);
    }
    return spriteCache.get(key);
  }

  function personSprite(kind, stride, blinking) {
    return cacheSprite(`${kind}:${stride}:${blinking}`, 32, 43, (ctx) => {
      const c = people[kind];
      const shape = (color, ...coordinates) => pixelPolygon(ctx, color, coordinates);
      if (kind === "player") {
        shape("#1d1724", [4, 14], [5, 7], [9, 3], [16, 1], [23, 2], [28, 5], [30, 10], [29, 22],
          [25, 27], [24, 34], [21, 37], [7, 39], [2, 35], [4, 29]);
        shape(c.hair, [5, 14], [7, 7], [13, 3], [22, 3], [27, 6], [29, 12], [27, 22], [22, 28],
          [21, 35], [7, 37], [4, 34], [6, 26]);
        shape("#3b2c3a", [7, 12], [9, 7], [14, 4], [22, 4], [26, 7], [20, 6], [12, 7], [8, 13]);
        shape("#4c3948", [6, 33], [8, 19], [10, 17], [9, 31], [8, 34]);
        shape("#674952", [10, 9], [14, 7], [21, 6], [25, 7], [20, 8], [14, 8], [10, 11]);
      } else {
        shape(ink, [4, 14], [5, 8], [9, 4], [23, 4], [28, 9], [30, 15], [29, 23], [24, 28],
          [9, 27], [5, 22]);
        shape(c.hair, [5, 15], [7, 8], [12, 5], [22, 5], [27, 9], [28, 17], [25, 23], [9, 25], [6, 21]);
        shape(c.sheen, [8, 10], [13, 6], [22, 6], [25, 8], [13, 8], [9, 12]);
      }
      const shoe = "#221b2a";
      const firstFoot = 11 + stride;
      const secondFoot = 19 - stride;
      rect(ctx, shoe, firstFoot, 34, 5, 7);
      rect(ctx, shoe, secondFoot, 34, 5, 7 - Math.abs(stride) / 2);
      rect(ctx, "#73616b", firstFoot + 1, 35, 1, 4);
      rect(ctx, "#73616b", secondFoot + 1, 35, 1, 4);
      rect(ctx, shoe, firstFoot, 40, 7, 2);
      rect(ctx, shoe, secondFoot, 40 - Math.abs(stride) / 2, 7, 2);
      rect(ctx, c.trim, firstFoot + 1, 40, 3, 1);
      rect(ctx, c.trim, secondFoot + 1, 40 - Math.abs(stride) / 2, 3, 1);
      shape("#251d2b", [12, 22], [22, 22], [25, 27], [25, 30], [27, 35], [25, 37], [9, 37], [9, 35], [11, 29]);
      shape(c.coat, [13, 23], [21, 23], [24, 27], [22, 30], [25, 35], [11, 35], [13, 30], [11, 27]);
      shape(c.shade, [15, 29], [20, 29], [21, 34], [13, 34]);
      if (kind === "player") {
        for (let i = 12; i < 25; i += 4) rect(ctx, c.trim, i, 35, 2, 1);
        rect(ctx, "#dab39b", 17, 27, 2, 1);
        rect(ctx, "#957486", 14, 30, 8, 1);
      } else if (kind === "baker") {
        shape("#dfaf91", [16, 25], [20, 25], [23, 34], [14, 34]);
        rect(ctx, "#9b635e", 15, 31, 7, 1);
      } else if (kind === "helper") {
        shape("#dac59b", [14, 27], [22, 27], [23, 35], [12, 35]);
        rect(ctx, "#b5906d", 16, 31, 5, 2);
      } else {
        rect(ctx, c.trim, 15, 26, 7, 2);
        rect(ctx, c.shade, 17, 28, 1, 4);
      }
      rect(ctx, "#e7a58b", 22, 26, 4, 3);
      rect(ctx, "#f7c19f", 24, 27, 3, 2);
      rect(ctx, "#c78078", 22, 29, 4, 1);
      shape("#bd7a74", [12, 12], [24, 10], [27, 14], [28, 17], [29, 18], [27, 21],
        [24, 23], [16, 23], [12, 21], [11, 17]);
      shape("#f2b799", [13, 12], [24, 11], [27, 15], [27, 18], [28, 18], [26, 21],
        [23, 22], [16, 22], [13, 20], [12, 17]);
      rect(ctx, "#ffccab", 15, 13, 9, 4);
      rect(ctx, "#ef9e92", 14, 18, 4, 2);
      rect(ctx, "#f1a092", 24, 18, 3, 1);
      rect(ctx, "#2f2033", 17, 15, 3, 3);
      rect(ctx, "#392435", 24, 15, 2, 2);
      rect(ctx, "#fbe0c1", 18, 15, 1, 1);
      rect(ctx, "#fbddc0", 24, 15, 1, 1);
      if (blinking) {
        rect(ctx, "#f7bd9d", 17, 15, 3, 3);
        rect(ctx, "#f4b498", 24, 15, 2, 2);
        rect(ctx, "#75505a", 17, 16, 3, 1);
        rect(ctx, "#75505a", 24, 16, 2, 1);
      }
      rect(ctx, "#a55269", 22, 20, 2, 1);
      shape(c.hair, [8, 15], [10, 9], [17, 7], [24, 8], [27, 11], [27, 14], [24, 13],
        [22, 11], [20, 14], [17, 14], [16, 12], [13, 15], [12, 19], [9, 17]);
      rect(ctx, c.sheen, 14, 9, 9, 1);
      rect(ctx, c.sheen, 11, 11, 2, 2);
      if (kind === "player") {
        rect(ctx, "#a87a83", 12, 12, 3, 1);
        rect(ctx, "#483645", 7, 22, 1, 8);
      }
      if (kind === "driver") {
        shape(ink, [4, 10], [7, 5], [12, 3], [22, 3], [26, 5], [29, 10], [30, 13], [5, 12]);
        shape(c.coat, [6, 9], [9, 5], [22, 5], [25, 6], [28, 10]);
        rect(ctx, "#a9a4a5", 9, 8, 16, 1);
        rect(ctx, gold, 18, 7, 3, 2);
        rect(ctx, "#302839", 17, 11, 14, 2);
      }
      if (kind === "grandma") {
        shape("#a7929e", [4, 11], [1, 8], [1, 5], [4, 3], [9, 3], [12, 7], [8, 11]);
        rect(ctx, "#d7bdb7", 3, 5, 5, 1);
        rect(ctx, "#68465b", 15, 16, 13, 1);
        rect(ctx, "#dba996", 16, 17, 2, 1);
        rect(ctx, "#dba996", 24, 17, 2, 1);
      }
      if (kind === "child") {
        rect(ctx, "#e28a94", 7, 9, 5, 3);
        rect(ctx, "#fad6ac", 9, 8, 2, 5);
      }
      if (kind === "helper") rect(ctx, "#dca777", 8, 10, 5, 2);
      if (kind === "courier") {
        shape("#a3664d", [6, 28], [11, 28], [13, 35], [5, 36], [4, 31]);
        rect(ctx, "#f1bb77", 6, 30, 4, 1);
        rect(ctx, "#ab7b5b", 10, 28, 2, 4);
      }
      if (kind === "vendor") {
        shape("#dab68a", [6, 9], [8, 5], [14, 3], [22, 3], [27, 6], [29, 9]);
        rect(ctx, "#a57862", 6, 9, 24, 2);
        rect(ctx, "#efcb92", 11, 6, 12, 1);
      }
    });
  }

  function person(ctx, kind, x, feet, frame, facing = 1, moving = false) {
    const scale = kind === "player" ? 2.05 : kind === "child" ? 1.42 : 1.68;
    const stride = moving ? [-2, 0, 2, 0][Math.floor(frame.time * 12) % 4] : 0;
    const blinking = Boolean(morningScenes[frame.id] && frame.time &&
      (frame.time + hash(Math.round(x))) % 4.2 < 0.115);
    const image = personSprite(kind, stride, blinking);
    const base = Math.round(feet - (moving ? Math.abs(stride) : 0));
    rect(ctx, "rgba(30,20,36,.42)", x - 19, feet - 1, 38, 3);
    ctx.save();
    ctx.translate(Math.round(x), base);
    ctx.scale(facing < 0 ? -1 : 1, 1);
    ctx.drawImage(image, -Math.round(image.width * scale / 2), -Math.round(image.height * scale),
      Math.round(image.width * scale), Math.round(image.height * scale));
    ctx.restore();
  }

  function pupSprite() {
    return cacheSprite("pup", 30, 23, (ctx) => {
      const shape = (color, ...coordinates) => pixelPolygon(ctx, color, coordinates);
      shape("#54445f", [4, 7], [8, 5], [12, 3], [20, 3], [24, 5], [27, 8], [29, 11], [28, 14],
        [25, 16], [22, 15], [22, 20], [20, 22], [12, 22], [9, 20], [7, 16], [3, 17], [1, 14], [1, 10]);
      shape("#fff0e0", [4, 8], [9, 6], [13, 4], [20, 4], [24, 6], [28, 10], [27, 14],
        [24, 15], [21, 13], [21, 18], [19, 21], [12, 21], [10, 19], [9, 14], [5, 16], [2, 14], [2, 11]);
      shape("#dbc5da", [3, 12], [6, 13], [9, 10], [10, 13], [7, 15], [3, 15]);
      shape("#e1cdda", [22, 8], [25, 11], [27, 11], [27, 14], [24, 14], [22, 13]);
      shape("#dcbdd2", [10, 16], [17, 18], [22, 15], [20, 19], [16, 21], [12, 21]);
      rect(ctx, "#ffdaca", 11, 12, 4, 2);
      rect(ctx, "#ffd5c6", 20, 12, 3, 2);
      rect(ctx, "#365172", 13, 10, 2, 3);
      rect(ctx, "#365172", 20, 10, 2, 3);
      rect(ctx, "#84b5c6", 13, 10, 1, 1);
      rect(ctx, "#84b5c6", 20, 10, 1, 1);
      rect(ctx, "#627692", 16, 13, 3, 1);
      rect(ctx, "#576786", 17, 14, 1, 1);
      shape("#b35a79", [11, 15], [18, 16], [21, 14], [21, 17], [16, 19], [11, 17]);
      rect(ctx, "#ed91a0", 12, 16, 6, 1);
      rect(ctx, "#ffe0a5", 16, 17, 2, 2);
      rect(ctx, "#fff8eb", 13, 6, 6, 2);
    });
  }

  function pup(ctx, x, y, time, facing = 1, moving = false, lit = false) {
    const image = pupSprite();
    const offset = moving ? -Math.round(Math.abs(Math.sin(time * 13)) * 4) : 0;
    if (lit) {
      glow(ctx, x - facing * 21, y + 5 + offset, 25, "255,196,105", 0.4);
      sparkle(ctx, x - facing * 23, y + 3 + offset, 2);
    }
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y + offset));
    ctx.scale(facing < 0 ? -1 : 1, 1);
    ctx.drawImage(image, -25, -20, 51, 39);
    ctx.restore();
  }

  function berry(ctx, x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    polygon(ctx, "#643149", -8, -4, 7, -4, 10, 0, 6, 7, 1, 11, -6, 8, -10, 1);
    polygon(ctx, "#d75b74", -7, -3, 6, -3, 8, 0, 5, 7, 1, 9, -5, 7, -8, 1);
    polygon(ctx, "#83a87a", -6, -3, -5, -6, -1, -5, 2, -8, 4, -4, 8, -4, 5, -1, 0, -3, -3, 0);
    rect(ctx, "#fa9c9d", -5, 0, 3, 2);
    rect(ctx, "#ffd4a6", 3, 0, 1, 2);
    rect(ctx, "#ffc49e", -3, 4, 1, 2);
    rect(ctx, "#ffc49e", 3, 5, 1, 1);
    ctx.restore();
  }

  function cake(ctx, x, y, slice = false) {
    if (slice) {
      polygon(ctx, "#834957", x - 1, y - 15, x + 17, y - 10, x + 14, y + 10, x - 16, y + 10);
      polygon(ctx, "#ffe2b3", x - 1, y - 10, x + 15, y - 8, x + 12, y + 8, x - 13, y + 8);
      polygon(ctx, "#dd8a91", x - 9, y + 1, x + 14, y - 1, x + 13, y + 3, x - 11, y + 5);
      berry(ctx, x + 2, y - 11, 0.52);
      return;
    }
    rect(ctx, "#593044", x - 29, y + 12, 58, 4);
    rect(ctx, "#c2838d", x - 27, y + 10, 54, 4);
    rect(ctx, "#7e3f55", x - 25, y - 5, 50, 17);
    rect(ctx, "#f1b67d", x - 23, y - 4, 46, 14);
    rect(ctx, "#fff0c8", x - 23, y - 5, 46, 6);
    rect(ctx, "#f6c9b5", x - 23, y + 4, 46, 3);
    rect(ctx, "#9e5364", x - 17, y - 15, 34, 10);
    rect(ctx, "#ffcf9e", x - 15, y - 14, 30, 9);
    rect(ctx, "#fff0cd", x - 16, y - 15, 32, 4);
    for (let i = -1; i <= 1; i++) berry(ctx, x + i * 10, y - 20 - (i ? 0 : 3), 0.62);
    for (let i = -2; i <= 2; i++) {
      rect(ctx, "#da7684", x + i * 9 - 2, y + 4, 5, 4);
      rect(ctx, "#f1a5a3", x + i * 9 - 1, y + 4, 3, 2);
    }
  }

  function paper(ctx, x, y, type) {
    const w = type === "pattern" ? 39 : 32;
    rect(ctx, "#483047", x - w / 2 - 2, y - 12, w + 4, 26);
    rect(ctx, "#d99c80", x - w / 2, y - 11, w, 24);
    rect(ctx, "#ffe5bb", x - w / 2 + 1, y - 11, w - 2, 21);
    if (type === "order") {
      polygon(ctx, "#d79788", x - w / 2 + 1, y - 9, x, y + 2, x + w / 2 - 1, y - 9, x, y - 1);
      sparkle(ctx, x + 7, y + 3, 2, "#b77477");
    } else {
      for (let i = 0; i < 3; i++) rect(ctx, "#9a6971", x - 12, y - 5 + i * 5, 12 + i * 5, 1);
      sparkle(ctx, x + 10, y - 3, 3, "#dca87b");
    }
  }

  const commissionColors = {
    window: "#b77a58", umbrella: "#7a8fa1", paperstar: "#bd8995", letters: "#8d9b75",
  };

  function commissionMark(ctx, x, y, key, color) {
    if (key === "umbrella") {
      rect(ctx, color, x - 2, y - 3, 5, 1);
      rect(ctx, color, x - 3, y - 2, 7, 2);
      rect(ctx, color, x, y, 1, 4);
      rect(ctx, color, x, y + 3, 3, 1);
    } else if (key === "paperstar") {
      sparkle(ctx, x, y, 3, color);
    } else if (key === "letters") {
      rect(ctx, color, x - 3, y - 3, 7, 6);
      rect(ctx, "#8d9b75", x - 2, y - 2, 5, 4);
      polygon(ctx, color, x - 2, y - 2, x, y, x + 3, y - 2, x, y + 1);
    } else {
      rect(ctx, color, x - 3, y - 1, 7, 4);
      rect(ctx, color, x - 2, y - 2, 5, 1);
      rect(ctx, "#b77a58", x - 1, y, 1, 2);
      rect(ctx, "#b77a58", x + 2, y - 1, 1, 2);
    }
  }

  function commissionLetter(ctx, x, y, signed) {
    rect(ctx, "#4b3242", x - 20, y - 13, 41, 28);
    rect(ctx, "#ca957c", x - 18, y - 11, 37, 24);
    rect(ctx, "#ffe6ba", x - 16, y - 10, 33, 20);
    polygon(ctx, "#ddac90", x - 16, y - 9, x, y + 2, x + 17, y - 9, x, y - 2);
    rect(ctx, "#cfab89", x - 13, y + 6, 14, 1);
    rect(ctx, signed ? "#a4a570" : "#ad6871", x + 2, y - 1, 8, 8);
    rect(ctx, signed ? "#e6cd8c" : "#f0ae96", x + 3, y, 4, 2);
    sparkle(ctx, x + 6, y + 3, 2, signed ? "#fbe8ab" : "#d58489");
  }

  function takeawayBag(ctx, x, y, bright) {
    rect(ctx, "#5a4046", x - 9, y - 1, 19, 15);
    polygon(ctx, "#deb281", x - 8, y, x + 7, y, x + 9, y + 12, x - 9, y + 12);
    rect(ctx, "#a67860", x + 5, y + 2, 3, 10);
    rect(ctx, "#eec694", x - 7, y + 2, 2, 9);
    rect(ctx, "#695046", x - 5, y - 6, 11, 6);
    rect(ctx, "#cfaa81", x - 3, y - 5, 7, 5);
    rect(ctx, "#634549", x - 2, y - 3, 5, 3);
    rect(ctx, bright ? "#9ca06f" : "#b87975", x - 2, y + 4, 6, 5);
    rect(ctx, "#fff0bb", x, y + 5, 2, 1);
  }

  function cafeSink(ctx, x, y, dirty) {
    rect(ctx, "#453245", x - 24, y + 9, 48, 5);
    polygon(ctx, "#d9b999", x - 24, y, x + 24, y, x + 20, y + 10, x - 20, y + 10);
    rect(ctx, "#7d9692", x - 21, y + 1, 42, 5);
    rect(ctx, "#4f6773", x - 16, y + 3, 32, 3);
    rect(ctx, "#704951", x - 17, y - 9, 4, 12);
    rect(ctx, "#cb986a", x - 16, y - 7, 2, 9);
    rect(ctx, "#dcb280", x - 16, y - 10, 11, 3);
    rect(ctx, "#cc986b", x - 7, y - 8, 3, 4);
    for (let n = 0; n < Math.min(3, dirty); n++) {
      rect(ctx, "#f4d7af", x + 7, y + 3 - 3 * n, 13, 3);
      rect(ctx, "#ad7f6d", x + 19, y + 3 - 3 * n, 2, 2);
    }
  }

  function windowPlanter(ctx, x, y, pot, time) {
    rect(ctx, "#512f3e", x - 21, y + 11, 43, 4);
    polygon(ctx, "#58383f", x - 17, y - 5, x + 18, y - 5, x + 12, y + 12, x - 12, y + 12);
    polygon(ctx, "#c67f61", x - 15, y - 4, x + 16, y - 4, x + 10, y + 10, x - 10, y + 10);
    rect(ctx, "#ebaa78", x - 10, y, 3, 8);
    rect(ctx, "#9e5c50", x - 10, y + 8, 21, 2);
    rect(ctx, "#644047", x - 18, y - 9, 36, 6);
    rect(ctx, "#dfaa7f", x - 16, y - 10, 32, 5);
    rect(ctx, pot.watered ? "#654640" : "#9e6b50", x - 13, y - 10, 26, 3);
    if (pot.watered) {
      rect(ctx, "#b9c5ab", x - 9, y - 9, 3, 1);
      rect(ctx, "#d0d1a3", x + 8, y - 9, 2, 1);
    }
    if (!pot.plant) return;
    if (!pot.growth) {
      rect(ctx, "#c19669", x - 2, y - 10, 4, 2);
      return;
    }
    const sway = Math.round(Math.sin(time * 1.7 + x) * (time ? 1.15 : 0));
    for (const [dx, height] of pot.mature ? [[-8,14],[0,22],[8,16]] : [[-2,10],[4,14]]) {
      const top = y - 8 - height;
      const tip = x + dx + sway;
      const stem = x + Math.round(dx * .62);
      polygon(ctx, "#425a46", stem - 1, y - 8, tip - 1, top, tip + 1, top, stem + 1, y - 8);
      polygon(ctx, "#7d9b60", tip, top + 7, tip - 5, top + 2, tip - 8, top + 2, tip - 7, top + 6, tip - 2, top + 9);
      polygon(ctx, "#8aa96e", tip, top + 11, tip + 4, top + 5, tip + 8, top + 4, tip + 7, top + 8, tip + 2, top + 12);
      if (pot.mature && pot.plant === "chamomile") {
        rect(ctx, "#fff0c2", tip - 4, top - 2, 9, 4);
        rect(ctx, "#fff0c2", tip - 2, top - 4, 5, 8);
        rect(ctx, "#efba63", tip - 1, top - 1, 3, 3);
      } else if (pot.mature && pot.plant === "osmanthus") {
        for (const [dx, dy] of [[-4,-1],[1,-3],[5,1],[-1,2]]) {
          rect(ctx, "#dc9a56", tip + dx - 1, top + dy - 1, 4, 4);
          rect(ctx, "#ffe39c", tip + dx, top + dy, 2, 2);
        }
      } else {
        rect(ctx, "#a8b778", tip - 2, top - 1, 4, 3);
      }
    }
  }

  function cafeThreshold(ctx) {
    const { x, y } = cafeDoorGap;
    polygon(ctx, "#412a38", x - 25, y - 1, x - 21, y - 5, x + 1, y - 5, x + 5, y - 1);
    rect(ctx, "#251a2b", x - 19, y - 4, 20, 3);
    rect(ctx, "#9a695c", x - 23, y - 1, 26, 1);
    rect(ctx, "#bd8668", x - 16, y, 13, 1);
  }

  function cafeOrder(ctx, x, y, opening) {
    const falling = opening?.phase === "letter";
    if (falling && opening.progress <= 0.08) return;
    const progress = falling ? (opening.progress - 0.08) / 0.92 : 1;
    const moving = falling && !opening.reduced;
    const travel = moving ? 1 - (1 - progress) ** 2 : 1;
    const flight = moving ? Math.max(0, Math.min(1, (progress - 0.13) / 0.66)) : 1;
    const rebound = moving ? Math.max(0, (progress - 0.79) / 0.21) : 0;
    const lift = Math.sin(flight * Math.PI) * 22 + Math.sin(rebound * Math.PI) * 4;
    const paperX = cafeDoorGap.x + (x - cafeDoorGap.x) * travel;
    const paperY = cafeDoorGap.y - 2 + (y - cafeDoorGap.y + 2) * travel - lift;
    const depth = moving ? 0.2 + Math.min(1, progress / 0.34) * 0.8 : 1;
    const angle = -0.09 + (moving ? Math.sin(progress * Math.PI * 2) * (1 - progress) * 0.56 : 0);
    const shadowY = y + 13;
    const shadowWidth = 14 - lift * 0.2;

    ctx.save();
    if (moving) {
      ctx.beginPath();
      ctx.rect(cafeDoorGap.x, y - 60, 86, 78);
      ctx.clip();
    } else if (falling) {
      ctx.globalAlpha = Math.min(1, progress * 1.7);
    }
    polygon(ctx, `rgba(35,22,39,${0.32 - lift * 0.007})`,
      paperX - shadowWidth, shadowY, paperX + shadowWidth, shadowY - 1,
      paperX + shadowWidth + 3, shadowY + 2, paperX - shadowWidth + 3, shadowY + 4);
    ctx.save();
    ctx.translate(Math.round(paperX), Math.round(paperY));
    ctx.rotate(angle);
    ctx.scale(1, depth);
    paper(ctx, 0, 0, "order");
    rect(ctx, "#fff1d0", -13, -10, 9, 1);
    ctx.restore();
    if (moving && rebound > 0) {
      ctx.globalAlpha = Math.sin(Math.PI * rebound) * 0.6;
      rect(ctx, "#efd09f", x - 13 - rebound * 11, shadowY - 2 - rebound * 10, 2, 1);
      rect(ctx, "#f9dbb1", x + 13 + rebound * 9, shadowY - 2 - rebound * 7, 2, 2);
    }
    ctx.restore();
  }

  function cakeBox(ctx, x, y, lid = false) {
    if (!lid) {
      rect(ctx, "#6a4557", x - 26, y - 7, 52, 23);
      rect(ctx, "#b78880", x - 24, y - 5, 48, 18);
      rect(ctx, "#e6bd9b", x - 22, y - 5, 44, 14);
      rect(ctx, "#fff0be", x - 22, y - 6, 44, 3);
      rect(ctx, "#965a6a", x - 3, y + 3, 6, 5);
    }
    polygon(ctx, "#744e61", x - 25, y - 7, x - 16, y - 16, x + 20, y - 16, x + 26, y - 7);
    polygon(ctx, lid ? "#e9b3a4" : "#fae1b9", x - 22, y - 8, x - 14, y - 15, x + 18, y - 15, x + 23, y - 8);
    if (lid) berry(ctx, x + 2, y - 11, 0.4);
  }

  function fork(ctx, x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    rect(ctx, "#866a79", -1, -2, 4, 16);
    rect(ctx, "#efdbc3", -1, -2, 2, 14);
    rect(ctx, "#b49ba3", -5, -5, 11, 5);
    for (const px of [-5, -2, 1, 4]) rect(ctx, "#f5dbc4", px, -13, 2, 9);
    rect(ctx, "#fff0d3", -4, -5, 9, 1);
    ctx.restore();
  }

  function plate(ctx, x, y) {
    polygon(ctx, "#6b4d61", x - 21, y - 4, x - 14, y - 9, x + 14, y - 9, x + 21, y - 4,
      x + 17, y + 7, x - 17, y + 7);
    polygon(ctx, "#f4cbb0", x - 19, y - 4, x - 13, y - 7, x + 13, y - 7, x + 19, y - 4,
      x + 15, y + 5, x - 15, y + 5);
    rect(ctx, "#b78e9b", x - 12, y, 24, 2);
    rect(ctx, "#ffead5", x - 14, y - 5, 22, 2);
  }

  function basket(ctx, x, y) {
    arch(ctx, "#694353", x - 19, y - 27, 38, 27);
    arch(ctx, "#ba8c72", x - 16, y - 24, 32, 24);
    arch(ctx, "#79606a", x - 12, y - 20, 24, 20);
    polygon(ctx, "#664251", x - 25, y - 5, x + 25, y - 5, x + 20, y + 16, x - 20, y + 16);
    polygon(ctx, "#b67b62", x - 23, y - 3, x + 23, y - 3, x + 18, y + 13, x - 18, y + 13);
    rect(ctx, "#f1af81", x - 23, y - 2, 46, 4);
    for (let dy = 4; dy < 13; dy += 4) {
      rect(ctx, "#83555a", x - 17, y + dy, 34, 1);
      for (let dx = -16 + dy % 3; dx < 17; dx += 6) rect(ctx, "#d39573", x + dx, y + dy - 1, 3, 2);
    }
    paper(ctx, x + 11, y - 9, "order");
  }

  function ladder(ctx, x, y, width, height, slot = false) {
    const flat = width > height && !slot;
    const long = flat ? Math.min(105, width - 3) : Math.min(112, height - 4);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(flat ? -Math.PI / 2.3 : -0.13);
    if (slot) {
      for (const dy of [-long / 2, long / 2 - 5]) {
        rect(ctx, "rgba(255,212,151,.4)", -17, dy - 3, 34, 10);
        rect(ctx, "#f0bd8e", -14, dy, 28, 3);
      }
      rect(ctx, "rgba(254,214,166,.24)", -11, -long / 2 + 7, 2, long - 15);
      rect(ctx, "rgba(254,214,166,.24)", 9, -long / 2 + 7, 2, long - 15);
    } else {
      for (const dx of [-12, 9]) {
        rect(ctx, "#4b3042", dx, -long / 2, 6, long);
        rect(ctx, "#bd8768", dx + 1, -long / 2 + 2, 3, long - 4);
      }
      for (let dy = -long / 2 + 7; dy < long / 2 - 3; dy += 13) {
        rect(ctx, "#6b4350", -8, dy, 18, 5);
        rect(ctx, "#ce946c", -8, dy, 18, 2);
      }
    }
    ctx.restore();
  }

  function board(ctx, x, y, width = 59, height = 29, label = "", stick = false) {
    if (stick) {
      rect(ctx, woodDark, x - 4, y - 1, 7, 34);
      rect(ctx, "#b18068", x - 3, y, 2, 33);
    }
    rect(ctx, "#403147", x - width / 2 - 2, y - height / 2 - 2, width + 4, height + 4);
    rect(ctx, "#b98c77", x - width / 2, y - height / 2, width, height);
    rect(ctx, "#654857", x - width / 2 + 2, y - height / 2 + 2, width - 4, height - 4);
    if (label) tileText(ctx, label, x, y + 4, "#f4dbb5", 10);
  }

  function cafeSign(ctx, x, y, face, opening) {
    const turning = opening?.phase === "flip";
    const progress = turning ? opening.progress : 0;
    const closed = face === "打烊" || (turning && progress >= 0.5);
    const moves = turning && !opening.reduced;
    const angle = Math.PI * progress * progress * (3 - 2 * progress);
    const width = moves ? Math.max(0.065, Math.abs(Math.cos(angle))) : 1;
    const tilt = moves ? 0.12 * Math.sin(progress * Math.PI) : 0;

    rect(ctx, woodDark, x - 4, y - 1, 7, 32);
    rect(ctx, "#b18068", x - 3, y, 2, 29);
    rect(ctx, "#503044", x - 10, y + 27, 19, 4);
    rect(ctx, "#a3735f", x - 7, y + 27, 13, 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(width, 1);
    if (turning && opening.reduced) ctx.globalAlpha = 0.48 + 0.52 * Math.abs(2 * progress - 1);
    board(ctx, 0, 0, 63, 26);
    rect(ctx, closed ? "#614354" : "#614d45", -28, -10, 56, 20);
    rect(ctx, closed ? "#b67b84" : "#c78f68", -27, -9, 54, 1);
    rect(ctx, closed ? "#8d626c" : "#94725c", -27, 8, 54, 1);
    for (const screwX of [-25, 24]) rect(ctx, "#d5a275", screwX, -1, 2, 2);
    if (width > 0.24) tileText(ctx, closed ? "打烊" : "营业", 0, 5, "#ffdfaf", 14);
    ctx.restore();
  }

  function tram(ctx, x, y, width, height, riding) {
    const w = Math.min(width || 170, 225);
    const h = Math.min(height || 106, 144);
    const left = x - w / 2;
    const top = y - h / 2;
    for (const dx of [w * 0.21, w * 0.75]) {
      rect(ctx, "#33253a", left + dx - 12, top + h - 22, 25, 25);
      rect(ctx, "#795973", left + dx - 7, top + h - 17, 15, 15);
      rect(ctx, "#343046", left + dx - 3, top + h - 13, 7, 7);
    }
    polygon(ctx, "#433249", left - 5, top + 17, left + 6, top + 4, left + w - 5, top + 4, left + w + 6, top + 17);
    rect(ctx, "#c78879", left + 2, top + 13, w - 4, 5);
    rect(ctx, "#492b42", left, top + 18, w, h - 29);
    rect(ctx, "#ab6677", left + 2, top + 20, w - 4, h - 35);
    rect(ctx, "#d39487", left + 2, top + h - 43, w - 4, 4);
    rect(ctx, "#73445c", left + 2, top + h - 36, w - 4, 14);
    for (let i = 0; i < 4; i++) {
      const wx = left + 10 + (w - 17) * i / 4;
      const ww = Math.floor((w - 23) / 4) - 4;
      const wh = h - 66;
      rect(ctx, "#4f384b", wx, top + 25, ww, wh);
      rect(ctx, "#e1a67f", wx + 2, top + 27, ww - 4, wh - 4);
      rect(ctx, "#ffcf95", wx + 3, top + 28, ww - 6, wh - 11);
      rect(ctx, "#9e6971", wx + ww / 2, top + 27, 2, wh - 4);
      rect(ctx, "#ffe3a9", wx + 4, top + 28, 2, wh - 7);
      if (riding && i < 3) {
        const occupant = wx + 10;
        const sill = top + 25 + wh;
        const shirt = ["#54708b", "#604256", "#b47c95"][i];
        rect(ctx, shirt, occupant, sill - 13, 18, 11);
        rect(ctx, i === 2 ? "#fff0df" : "#4f394f", occupant + 3, sill - 24, 13, 13);
        rect(ctx, i === 2 ? "#ffdbc7" : "#dda78d", occupant + 7, sill - 20, 9, 8);
        rect(ctx, "#4d405b", occupant + 12, sill - 18, 2, 2);
      }
    }
    glow(ctx, left + w + 2, top + h - 35, 38);
    rect(ctx, "#ffeab7", left + w - 5, top + h - 37, 8, 5);
  }

  function table(ctx, x, y, width, feast = false) {
    const w = feast ? 228 : Math.max(64, width || 90);
    const rim = feast ? 28 : 12;
    rect(ctx, "#4a2d43", x - w / 2 + 9, y + 3, 6, 42);
    rect(ctx, "#4a2d43", x + w / 2 - 15, y + 3, 6, 42);
    rect(ctx, "#7c4f55", x - w / 2 + 11, y + 3, 2, 38);
    rect(ctx, "#7c4f55", x + w / 2 - 13, y + 3, 2, 38);
    polygon(ctx, woodDark, x - w / 2 - 4, y + 6, x - w / 2 + 3, y - rim,
      x + w / 2 - 3, y - rim, x + w / 2 + 4, y + 6);
    polygon(ctx, feast ? "#c87f83" : "#b58468", x - w / 2, y + 2, x - w / 2 + 6, y - rim + 2,
      x + w / 2 - 6, y - rim + 2, x + w / 2, y + 2);
    rect(ctx, "#efb49a", x - w / 2 + 1, y + 1, w - 2, 2);
    if (feast) {
      rect(ctx, "#e2a091", x - w / 2 + 7, y - rim + 3, w - 14, 2);
      rect(ctx, "#d4908b", x - w / 2 + 3, y - 9, w - 6, 2);
      rect(ctx, "#d39186", x - w / 2 + 4, y + 6, w - 8, 10);
      for (let i = -w / 2 + 6; i < w / 2 - 4; i += 12) rect(ctx, "#f2b9a2", x + i, y + 7, 3, 9);
    }
  }

  function lanternMark(ctx, x, y, symbol, color) {
    if (symbol === "moon") {
      polygon(ctx, color, x - 2, y - 7, x - 5, y - 4, x - 6, y, x - 3, y + 5, x + 3, y + 5,
        x + 7, y + 1, x + 2, y + 2, x - 1, y, x - 2, y - 4);
    } else if (symbol === "star") {
      polygon(ctx, color, x, y - 8, x + 2, y - 2, x + 8, y - 2, x + 4, y + 2, x + 5, y + 7,
        x, y + 4, x - 5, y + 7, x - 4, y + 2, x - 8, y - 2, x - 2, y - 2);
    } else if (symbol === "cloud") {
      polygon(ctx, color, x - 9, y + 3, x - 8, y - 1, x - 4, y - 3, x - 2, y - 6,
        x + 2, y - 6, x + 6, y - 2, x + 9, y - 1, x + 9, y + 3);
    }
  }

  function paperLantern(ctx, x, y, color, lit, symbol) {
    if (lit) glow(ctx, x, y, 61, "255,168,105", 0.51);
    rect(ctx, "#6b4958", x - 1, y - 31, 2, 14);
    polygon(ctx, "#563449", x - 9, y - 17, x + 9, y - 17, x + 16, y - 9, x + 16, y + 9,
      x + 8, y + 16, x - 8, y + 16, x - 16, y + 9, x - 16, y - 9);
    polygon(ctx, lit ? "#ffd294" : color, x - 8, y - 15, x + 8, y - 15, x + 14, y - 8, x + 14, y + 8,
      x + 7, y + 14, x - 7, y + 14, x - 14, y + 8, x - 14, y - 8);
    rect(ctx, lit ? "#ffe8ae" : "#de9b9c", x - 9, y - 10, 3, 18);
    rect(ctx, lit ? "#efab7d" : "#b27882", x + 7, y - 11, 2, 21);
    rect(ctx, "#7a4d5d", x - 8, y - 17, 16, 3);
    rect(ctx, "#7a4d5d", x - 7, y + 13, 14, 3);
    rect(ctx, "#c48179", x - 1, y + 16, 2, 7);
    lanternMark(ctx, x, y, symbol, "#694757");
  }

  function mailbox(ctx, x, y, type) {
    const symbol = type === "mailboxCircle" ? "circle" : "star";
    rect(ctx, "#412b42", x - 24, y - 21, 48, 43);
    rect(ctx, "#a97d7d", x - 22, y - 19, 44, 39);
    rect(ctx, "#6b4b62", x - 19, y - 16, 38, 33);
    rect(ctx, "#412e43", x - 13, y - 11, 26, 4);
    rect(ctx, "#c39282", x - 13, y - 7, 26, 1);
    if (symbol === "star") lanternMark(ctx, x, y + 5, "star", "#e5b48d");
    else {
      ctx.beginPath();
      ctx.strokeStyle = "#dfae89";
      ctx.lineWidth = 2;
      ctx.arc(x, y + 5, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (type === "mailboxNotch") rect(ctx, "#6b4b62", x + 4, y + 2, 5, 3);
  }

  function steam(ctx, x, y, time, layers = 3) {
    ctx.save();
    for (let i = 0; i < layers; i++) {
      const rise = (time * 20 + i * 13) % 38;
      const drift = Math.round(Math.sin(rise * .22 + i) * (2 + rise / 9));
      ctx.globalAlpha = 0.43 * (1 - rise / 39);
      const px = x + (i - 1) * 6 + drift;
      rect(ctx, "#ffecd5", px, y - rise, 2, 6);
      rect(ctx, "#ffecd5", px + 2, y - rise - 3, 2, 4);
    }
    ctx.restore();
  }

  function kettle(ctx, x, y, time, hot) {
    rect(ctx, "#4a323b", x - 22, y + 12, 45, 6);
    rect(ctx, "#99706a", x - 19, y + 12, 39, 2);
    rect(ctx, hot ? "#ffc883" : "#b99e89", x + 13, y + 14, 3, 2);
    polygon(ctx, "#554050", x - 17, y, x - 29, y - 10, x - 28, y - 14, x - 22, y - 14,
      x - 12, y - 7, x - 8, y + 1);
    polygon(ctx, "#dc9a7f", x - 17, y - 2, x - 27, y - 11, x - 23, y - 11, x - 13, y - 5);
    rect(ctx, "#4d3644", x + 13, y - 11, 11, 4);
    rect(ctx, "#4d3644", x + 21, y - 8, 4, 11);
    rect(ctx, "#4d3644", x + 13, y + 2, 11, 3);
    polygon(ctx, "#4c3545", x - 17, y + 8, x - 17, y - 7, x - 10, y - 15,
      x + 10, y - 15, x + 17, y - 7, x + 17, y + 8, x + 11, y + 13, x - 10, y + 13);
    polygon(ctx, "#ba716b", x - 15, y + 7, x - 15, y - 6, x - 9, y - 13,
      x + 9, y - 13, x + 15, y - 6, x + 15, y + 7, x + 10, y + 11, x - 9, y + 11);
    rect(ctx, "#ebad89", x - 12, y - 5, 3, 11);
    rect(ctx, "#eaba95", x - 8, y - 9, 17, 2);
    rect(ctx, "#7b4752", x - 10, y - 16, 20, 4);
    rect(ctx, "#edbc90", x - 4, y - 19, 8, 3);
    if (hot) steam(ctx, x - 21, y - 17, time);
  }

  function pantryJar(ctx, x, y, type) {
    const tea = type === "teaTin";
    const shade = tea ? "#447d78" : "#b86e55";
    const light = tea ? "#85b298" : "#eaa96c";
    rect(ctx, "#543749", x - 12, y - 13, 24, 25);
    rect(ctx, shade, x - 10, y - 11, 20, 22);
    rect(ctx, light, x - 9, y - 8, 3, 17);
    rect(ctx, "#f6d6a7", x - 6, y - 3, 14, 9);
    if (tea) {
      pixelPolygon(ctx, "#548269", [[x - 2, y + 3], [x, y - 2], [x + 5, y - 1], [x + 3, y + 4]]);
      rect(ctx, "#305f54", x + 1, y + 1, 1, 4);
    } else {
      pixelPolygon(ctx, "#c38256", [[x + 1, y - 1], [x + 6, y + 2], [x + 4, y + 5], [x - 2, y + 5], [x - 3, y + 2]]);
      rect(ctx, "#f6b36c", x - 1, y + 1, 4, 2);
    }
    rect(ctx, "#694653", x - 12, y - 16, 24, 6);
    rect(ctx, "#e9c095", x - 10, y - 15, 20, 2);
    rect(ctx, "#dca37e", x - 9, y - 12, 18, 1);
  }

  function teaCup(ctx, x, y, time, variant, hot = true) {
    const mint = /mint/i.test(variant || "");
    const chamomile = /chamomile/i.test(variant || "");
    const osmanthus = /osmanthus/i.test(variant || "");
    const latte = /latte/i.test(variant || "");
    const tint = /coffee/i.test(variant || "") ? "#916357" : /milk/i.test(variant || "") || latte ? "#d7a887"
      : chamomile || osmanthus || /柚|honey|yuzu/i.test(variant || "") ? "#f2ba71"
      : mint || /花|flower/.test(variant || "") ? "#b4c8a0" : /apple|cinnamon/i.test(variant || "") ? "#bd7662" : "#ca957e";
    rect(ctx, "rgba(58,31,49,.29)", x - 21, y + 12, 43, 3);
    polygon(ctx, "#83565e", x - 21, y + 5, x + 21, y + 5, x + 16, y + 13, x - 15, y + 13);
    rect(ctx, "#eac8a9", x - 18, y + 5, 37, 5);
    rect(ctx, "#fbdfbb", x - 11, y + 9, 25, 2);
    rect(ctx, "#825863", x + 12, y - 10, 9, 4);
    rect(ctx, "#825863", x + 18, y - 8, 4, 9);
    rect(ctx, "#825863", x + 11, y, 10, 4);
    rect(ctx, "#e5b593", x + 13, y - 8, 7, 2);
    polygon(ctx, "#694655", x - 16, y - 12, x + 15, y - 12, x + 12, y + 4,
      x + 8, y + 8, x - 9, y + 8, x - 13, y + 4);
    polygon(ctx, "#fcdfb0", x - 14, y - 11, x + 13, y - 11, x + 10, y + 4,
      x + 7, y + 6, x - 8, y + 6, x - 11, y + 3);
    rect(ctx, tint, x - 13, y - 11, 25, 4);
    rect(ctx, "#ffe8c2", x - 12, y - 11, 21, 1);
    rect(ctx, "#b2777f", x - 9, y, 3, 2);
    rect(ctx, "#b2777f", x - 4, y + 1, 2, 2);
    rect(ctx, "#b2777f", x + 1, y, 3, 2);
    if (/apple/i.test(variant || "")) {
      polygon(ctx, "#9f675c", x + 4, y - 7, x + 12, y - 16, x + 15, y - 15, x + 7, y - 7);
      rect(ctx, "#e5a779", x + 11, y - 15, 4, 1);
    }
    if (mint) polygon(ctx, "#77945c", x - 2, y - 9, x + 3, y - 15, x + 8, y - 15, x + 6, y - 11, x + 1, y - 9);
    if (chamomile) {
      rect(ctx, "#fff0c4", x + 1, y - 12, 7, 2);
      rect(ctx, "#fbe6bb", x + 3, y - 14, 3, 6);
      rect(ctx, "#ce9657", x + 3, y - 12, 3, 2);
    }
    if (osmanthus) {
      for (const dx of [-5, 0, 6]) rect(ctx, "#ffe28e", x + dx, y - 11 - (dx % 2), 2, 2);
    }
    if (latte) {
      rect(ctx, "#fff2d3", x - 5, y - 10, 12, 2);
      rect(ctx, "#f3ddba", x, y - 8, 4, 2);
    }
    if (hot) steam(ctx, x, y - 15, time);
  }

  function bread(ctx, x, y, toast, recipe, variant) {
    if (toast) {
      rect(ctx, "#74525d", x - 22, y + 7, 45, 4);
      rect(ctx, "#dfb993", x - 19, y + 7, 39, 2);
      polygon(ctx, "#633d45", x - 16, y - 8, x - 10, y - 16, x + 9, y - 16,
        x + 17, y - 8, x + 15, y + 8, x - 16, y + 8);
      polygon(ctx, "#e7a872", x - 14, y - 8, x - 9, y - 14, x + 8, y - 14,
        x + 15, y - 7, x + 13, y + 6, x - 14, y + 6);
      rect(ctx, "#f9dab0", x - 10, y - 8, 20, 10);
      if (recipe === "creamToast") {
        rect(ctx, "#fff0cf", x - 12, y - 8, 24, 11);
        rect(ctx, "#f5dcc0", x - 9, y + 3, 19, 1);
      }
      const berryTop = !/apple|苹果|柚/i.test(recipe || "");
      for (let i = -1; i <= 1; i++) {
        const center = x + i * 7;
        rect(ctx, berryTop ? "#b45b68" : "#db9b68", center - 2, y - 7 + Math.abs(i), 5, 5);
        rect(ctx, berryTop ? "#f4908c" : "#f9cd83", center - 1, y - 7 + Math.abs(i), 3, 2);
      }
      if (/powder/.test(variant || "") || recipe === "appleCrumble") {
        for (let i = 0; i < 6; i++) {
          rect(ctx, "#fff2db", x - 10 + i * 4, y - Math.round(hash(i) * 7), 2, 1);
        }
      }
      return;
    }
    polygon(ctx, "#74424a", x - 21, y + 7, x - 19, y - 3, x - 12, y - 10, x + 10, y - 12,
      x + 19, y - 6, x + 23, y + 4, x + 16, y + 9, x - 15, y + 9);
    polygon(ctx, "#d29063", x - 19, y + 6, x - 16, y - 3, x - 11, y - 8, x + 9, y - 10,
      x + 16, y - 5, x + 20, y + 4, x + 14, y + 7, x - 15, y + 7);
    for (let i = -1; i <= 1; i++) {
      polygon(ctx, "#f5c18a", x + i * 9 - 5, y - 1, x + i * 9 - 2, y - 7,
        x + i * 9 + 1, y - 7, x + i * 9 - 1, y - 1);
    }
    rect(ctx, "#f0ae78", x - 14, y + 4, 29, 2);
  }

  function apple(ctx, x, y) {
    pixelPolygon(ctx, "#6b3c50", [[x - 11, y + 3], [x - 12, y - 4], [x - 7, y - 10],
      [x, y - 8], [x + 7, y - 10], [x + 12, y - 5], [x + 11, y + 4],
      [x + 5, y + 10], [x - 6, y + 10]]);
    pixelPolygon(ctx, "#ce756a", [[x - 9, y + 2], [x - 10, y - 4], [x - 6, y - 8],
      [x, y - 6], [x + 7, y - 8], [x + 10, y - 4], [x + 9, y + 4], [x + 4, y + 8], [x - 5, y + 8]]);
    rect(ctx, "#f5a083", x - 6, y - 4, 2, 5);
    rect(ctx, "#74524d", x - 1, y - 15, 2, 8);
    rect(ctx, "#699176", x + 1, y - 13, 7, 3);
  }

  function flowerVase(ctx, x, y, herb = false) {
    const stalks = ["#7b9879", "#4f7966", "#a4ae83"];
    for (let i = -2; i <= 2; i++) {
      const top = y - 17 - ((i + 4) * 7 % 9);
      const cx = x + i * 6;
      polygon(ctx, stalks[(i + 3) % stalks.length], x - 1 + i, y, cx - 1, top,
        cx + 1, top, x + 1 + i, y);
      rect(ctx, stalks[(i + 5) % stalks.length], cx - 4, top + 7, 6, 3);
      if (herb) {
        rect(ctx, "#a3b98b", cx - 4, top, 8, 3);
        rect(ctx, "#789d79", cx - 2, top - 2, 5, 7);
      } else {
        const color = i % 2 ? "#f4b2a4" : "#f4cc91";
        rect(ctx, color, cx - 4, top, 9, 3);
        rect(ctx, color, cx - 1, top - 3, 3, 9);
        rect(ctx, "#fcdda7", cx, top, 2, 2);
      }
    }
    polygon(ctx, "#563b53", x - 10, y - 3, x + 10, y - 3, x + 13, y + 2,
      x + 9, y + 15, x - 9, y + 15, x - 13, y + 2);
    polygon(ctx, herb ? "#a97869" : "#8a9fa1", x - 8, y - 2, x + 8, y - 2,
      x + 11, y + 2, x + 8, y + 13, x - 8, y + 13, x - 11, y + 2);
    rect(ctx, herb ? "#e3ab88" : "#b1c1b3", x - 8, y, 2, 9);
    rect(ctx, "#e1b897", x - 8, y + 7, 16, 2);
  }

  function tray(ctx, x, y) {
    pixelPolygon(ctx, "#513646", [[x - 24, y - 4], [x + 24, y - 4],
      [x + 24, y + 4], [x + 18, y + 10], [x - 18, y + 10], [x - 24, y + 4]]);
    rect(ctx, "#b68072", x - 21, y - 1, 42, 4);
    rect(ctx, "#dca486", x - 16, y + 3, 32, 2);
    rect(ctx, "#e1a88a", x - 22, y - 6, 4, 6);
    rect(ctx, "#e1a88a", x + 19, y - 6, 4, 6);
  }

  function cashBox(ctx, x, y) {
    rect(ctx, ink, x - 22, y - 13, 44, 28);
    rect(ctx, "#895452", x - 20, y - 10, 40, 23);
    rect(ctx, "#ce9579", x - 20, y - 14, 40, 5);
    rect(ctx, "#e3ac87", x - 17, y - 12, 34, 1);
    rect(ctx, "#70424c", x - 19, y, 38, 10);
    rect(ctx, "#e8bf91", x - 6, y - 1, 12, 7);
    rect(ctx, "#805658", x - 2, y + 1, 4, 3);
    for (let i = 0; i < 2; i++) {
      rect(ctx, "#805355", x - 19 + i * 30, y + 4, 6, 6);
    }
  }

  function cafeKey(ctx, x, y) {
    pixelPolygon(ctx, "#67475e", [[x - 14, y - 1], [x - 7, y - 8], [x + 2, y - 8],
      [x + 6, y - 4], [x + 17, y - 4], [x + 17, y + 4], [x + 6, y + 4],
      [x + 1, y + 8], [x - 8, y + 8]]);
    rect(ctx, "#d6a46e", x, y - 2, 15, 5);
    rect(ctx, "#ffd98f", x + 1, y - 2, 14, 2);
    rect(ctx, "#e4ac70", x + 10, y + 3, 4, 4);
    rect(ctx, "#e4ac70", x + 5, y + 3, 2, 3);
    rect(ctx, "#f5c482", x - 8, y - 6, 9, 12);
    rect(ctx, "#f5c482", x - 11, y - 3, 15, 6);
    rect(ctx, "#67475e", x - 6, y - 2, 5, 4);
  }

  function cafeWindow(ctx, x, y, prop, frame) {
    const w = Math.min(112, prop.w || 76);
    const h = Math.min(102, prop.h || 80);
    const left = x - w / 2;
    const top = y - h / 2;
    const weather = frame.flags.shop?.weather;
    const misted = prop.kind === "windowMist" && !prop.clear || weather === "mist";
    const glass = weather === "rain" ? "rgba(105,148,175,.38)" : "rgba(251,202,148,.24)";
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, w, h);
    ctx.clip();
    rect(ctx, glass, left, top, w, h);
    if (misted) {
      for (let i = 0; i < 23; i++) {
        const offset = hash(i * 13);
        const line = top + hash(i * 17) * h;
        rect(ctx, i % 3 ? "rgba(240,232,214,.38)" : "rgba(210,216,214,.46)", left + offset * w * .78,
          line, 14 + hash(i * 7) * w * .48, 2 + hash(i) * 7);
      }
    } else if (weather === "rain") {
      for (let i = 0; i < 14; i++) {
        const drop = top + (hash(i * 29) * h + frame.time * (28 + i % 3 * 8)) % h;
        const column = left + hash(i * 27) * w;
        rect(ctx, "rgba(204,232,242,.49)", column, drop, 1, 8);
        rect(ctx, "rgba(148,182,203,.38)", column - 1, drop + 6, 1, 5);
      }
    } else {
      for (let stripe = 0; stripe < 3; stripe++) {
        const px = left + 9 + stripe * 14;
        polygon(ctx, "rgba(255,226,174,.17)", px, top, px + 6, top,
          px + 33, top + h, px + 26, top + h);
      }
      if (prop.clear) sparkle(ctx, x + w / 3, y - h / 4, 3, "#fce2ac");
    }
    rect(ctx, "#82574f", left, top, w, 4);
    rect(ctx, "#6d4749", left, top + h - 4, w, 4);
    rect(ctx, "#82574f", left, top, 4, h);
    rect(ctx, "#82574f", left + w - 4, top, 4, h);
    rect(ctx, "#936155", x - 2, top, 4, h);
    rect(ctx, "#936155", left, top + h * .61, w, 3);
    rect(ctx, "#cb947b", left + 5, top + 4, w - 11, 1);
    ctx.restore();
    rect(ctx, "#553947", left - 4, top + h, w + 8, 5);
    rect(ctx, "#be8a6f", left - 4, top + h, w + 8, 2);
  }

  function chapterDetails(ctx, scene, frame, ground) {
    const shop = frame.flags.shop;
    if (frame.id === "morningMarket") {
      for (let i = 0; i < 8; i++) {
        const x = 28 + (scene.width - 54) * hash(i + 19);
        const y = ground + 9 + hash(i * 10) * 48;
        rect(ctx, "rgba(122,147,155,.28)", x - 18, y, 36, 3);
        rect(ctx, "rgba(193,197,178,.39)", x - 13, y + 1, 21, 1);
        if ((frame.time * 1.5 + i * .31) % 3 < .18) {
          rect(ctx, "rgba(212,207,180,.63)", x - 7, y - 3, 9, 1);
        }
      }
    }
    if (frame.id !== "cafeShop" || !shop?.decor) return;
    rect(ctx, "#553743", 247, 382, 127, 8);
    rect(ctx, "#b78367", 245, 381, 130, 4);
    rect(ctx, "#d9aa80", 247, 381, 125, 1);
    rect(ctx, "#694654", 257, 389, 6, 6);
    rect(ctx, "#694654", 358, 389, 6, 6);
    const seals = Object.keys(commissionColors);
    if (seals.some(key => shop.seals?.[key])) {
      rect(ctx, "#75505b", 171, 352, 67, 19);
      rect(ctx, "#e6bc93", 173, 353, 63, 15);
      for (const [index, key] of seals.entries()) {
        const x = 181 + index * 15;
        rect(ctx, shop.seals[key] ? commissionColors[key] : "#d1a98c", x - 5, 355, 11, 11);
        if (shop.seals[key]) commissionMark(ctx, x, 360, key, "#fff0bf");
      }
    }
    if (shop.decor.plants) {
      flowerVase(ctx, 249, 341, true);
    }
    if (shop.decor.lantern) {
      rect(ctx, "#765265", 235, 166, 2, 102);
      paperLantern(ctx, 236, 278, "#e5a77d", shop.phase !== "ready", "star");
    }
    if (shop.decor.seat) {
      bench(ctx, 350, 509, 64);
      rect(ctx, "#b78184", 325, 506, 45, 4);
      rect(ctx, "#f2ba91", 330, 506, 13, 1);
    }
    if (shop.cleanup?.machine) {
      rect(ctx, "#4d414e", 66, 360, 32, 33);
      rect(ctx, "#81a099", 68, 362, 28, 29);
      rect(ctx, "#477075", 72, 372, 20, 14);
      rect(ctx, "#9db8a7", 74, 377, 16, 1);
      rect(ctx, "#e6cf9e", 75, 371, 14, 2);
      rect(ctx, "#ffe08f", 89, 364, 3, 2);
    }
    if (shop.cleanup?.shift === "helper" && shop.phase !== "ready") {
      ctx.save();
      ctx.translate(167, 431);
      ctx.scale(.69, .69);
      person(ctx, "helper", 0, 0, frame, -1);
      ctx.restore();
      if (shop.phase === "summary" && shop.cleanup.washed) sparkle(ctx, 146, 398, 2, "#ffe3a3");
    }
    const kitchen = shop.upgrades?.levels.kitchen || 0;
    if (kitchen) {
      rect(ctx, "#704650", 243, 439, 38, 2);
      polygon(ctx, "#65918a", 247, 428, 269, 428, 264, 439, 252, 439);
      rect(ctx, "#d3c88c", 247, 427, 23, 2);
      rect(ctx, "#edd6a5", 259, 419, 2, 11);
      if (kitchen > 1) pantryJar(ctx, 276, 424, "honeyJar");
    }
    if (shop.phase === "open") {
      for (const [index, order] of shop.orders.entries()) {
        if (!order.served || order.takeout) continue;
        const guest = frame.props.find(prop => prop.id === `shopGuest${index}`);
        if (!guest) continue;
        const x = guest.x + 24;
        const y = ground - 26;
        rect(ctx, "#583c49", x - 12, y + 2, 4, 22);
        rect(ctx, "#583c49", x + 9, y + 2, 4, 22);
        rect(ctx, "#a57262", x - 18, y - 2, 36, 6);
        rect(ctx, "#d5a787", x - 15, y - 2, 30, 2);
        ctx.save();
        ctx.translate(x, y - 9);
        ctx.scale(.66, .66);
        if (/Toast|Crumble$/.test(order.recipe)) {
          bread(ctx, 0, 0, true, order.recipe, `${order.recipe}-${order.variant}`);
        } else teaCup(ctx, 0, 0, frame.time, order.recipe);
        ctx.restore();
      }
    }
  }

  function sceneEffect(ctx, frame) {
    const effect = frame.effect;
    if (!effect || !Number.isFinite(effect.x) || !Number.isFinite(effect.y)) return;
    const age = frame.time ? Math.max(0, frame.time - effect.time) : .12;
    if (age > .55) return;
    ctx.save();
    ctx.globalAlpha = 1 - age / .58;
    const x = effect.x;
    const y = effect.y;
    if (effect.kind === "walk") {
      const width = 18 + age * 18;
      rect(ctx, "#fee0ae", x - width / 2, y - 1, width, 1);
      rect(ctx, "#d3a58d", x - width / 3, y + 2, width * .67, 1);
    } else if (effect.kind === "reject") {
      const height = 4 + age * 9;
      rect(ctx, "#f6aa9c", x - 15, y - height, 2, 6);
      rect(ctx, "#f6aa9c", x + 13, y - height, 2, 6);
    } else {
      for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * .4;
        const step = 15 + age * (29 + i * 4);
        sparkle(ctx, x + Math.sin(angle) * step, y + Math.cos(angle) * step,
          i % 2 ? 2 : 3, effect.kind === "brew" ? "#ffe7b9" : "#fff0bb");
      }
    }
    ctx.restore();
  }

  function sceneNotice(ctx, frame) {
    const notice = frame.notice;
    if (!notice) return;
    const { x, y, progress } = notice;
    const lift = frame.time ? Math.floor(progress * 6) : 0;
    const top = y - 101 - lift;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, progress * 12 + .25, (1 - progress) * 4));
    for (const [dx, dy, size] of [[-7, 3, 2], [-1, 0, 3], [6, -2, 3]]) {
      rect(ctx, "#593d4c", x + dx - 1, top + dy - 1, size + 2, size + 2);
      rect(ctx, "#ffe5b6", x + dx, top + dy, size, size);
    }
    ctx.restore();
  }

  function glowProp(ctx, prop, x, y, frame) {
    const hinted = frame.hints.includes(prop.id);
    if (!prop.glow && !hinted) return;
    const pulse = 0.19 + (1 + Math.sin(frame.time * 4)) * 0.08;
    glow(ctx, x, y, Math.max(26, Math.min(54, (prop.w || 40) * 0.8)), "251,191,121", pulse);
    if (!hinted) return;

    const edgeX = Math.max(18, Math.min(39, (prop.w || 38) / 2 + 3));
    const edgeY = Math.max(15, Math.min(34, (prop.h || 32) / 2 + 3));
    const left = x - edgeX;
    const top = y - edgeY;
    const right = x + edgeX;
    const bottom = y + edgeY;
    rect(ctx, "#593b4b", left - 1, top - 1, 9, 4);
    rect(ctx, "#593b4b", left - 1, top - 1, 4, 8);
    rect(ctx, "#593b4b", right - 7, bottom - 2, 9, 4);
    rect(ctx, "#593b4b", right - 2, bottom - 6, 4, 8);
    rect(ctx, "#ffe0a6", left, top, 7, 2);
    rect(ctx, "#eab581", left, top + 2, 2, 4);
    rect(ctx, "#eab581", right - 6, bottom - 1, 7, 2);
    rect(ctx, "#ffe0a6", right - 1, bottom - 5, 2, 4);
  }

  function drawProp(ctx, prop, x, y, frame, slopeLight) {
    const kind = prop.kind;
    if (frame.id === "slope" && prop.id === "bakerySign") {
      if (slopeLight > 0 && frame.hints.includes(prop.id)) glowProp(ctx, prop, x, y, frame);
      slopeDirectionSign(ctx, x, y, slopeLight, prop.face ?? "面包铺");
      return;
    }
    if (frame.id === "cafe" && prop.id === "order") {
      if (frame.cafeOpening?.phase !== "letter") glowProp(ctx, prop, x, y, frame);
      cafeOrder(ctx, x, y, frame.cafeOpening);
      return;
    }
    glowProp(ctx, prop, x, y, frame);
    if (prop.careful) sparkle(ctx, x + 26, y - 18, 3, "#fff0a9");
    if (kind === "lampPull") return;
    if (kind in people) {
      person(ctx, kind, x, y + 32, frame, x > frame.player.x ? -1 : 1);
      if (prop.served) sparkle(ctx, x + 18, y - 23, 3, "#ffdba1");
      if (prop.takeout) takeawayBag(ctx, x + 19, y + 13, prop.served);
      return;
    }
    if (kind.endsWith("Lantern")) {
      const symbol = kind.slice(0, -"Lantern".length);
      paperLantern(ctx, x, y, { moon: "#d6a0a1", cloud: "#aba4bd", star: "#e5a77d" }[symbol],
        prop.glow || frame.flags.lanternsLit, symbol);
      return;
    }
    if (kind.endsWith("Hook")) {
      const symbol = kind.slice(0, -"Hook".length);
      rect(ctx, "#372938", x - 2, y - 22, 4, 21);
      rect(ctx, "#ce9b89", x - 1, y - 20, 1, 16);
      board(ctx, x, y + 9, 27, 23);
      lanternMark(ctx, x, y + 8, symbol, "#ead3ac");
      return;
    }
    if (kind.startsWith("mailbox")) {
      mailbox(ctx, x, y, kind);
      return;
    }
    switch (kind) {
      case "order": case "pattern": paper(ctx, x, y, kind); break;
      case "commissionLetter": commissionLetter(ctx, x, y, prop.sealed); break;
      case "takeoutSign":
        board(ctx, x, y, 43, 36);
        takeawayBag(ctx, x, y - 3, prop.open);
        if (prop.open) sparkle(ctx, x + 13, y - 10, 2, "#ffda91");
        break;
      case "gardenPot": windowPlanter(ctx, x, y, prop, frame.time); break;
      case "sink": cafeSink(ctx, x, y, prop.dirty); break;
      case "window": case "windowMist":
        if (prop.id !== "shopWindow" || !atlasReady(morningAtlas)) cafeWindow(ctx, x, y, prop, frame);
        break;
      case "teaTin": case "honeyJar": pantryJar(ctx, x, y, kind); break;
      case "teaCup": case "warmCup": teaCup(ctx, x, y, frame.time, prop.recipe || prop.variant); break;
      case "kettle":
        kettle(ctx, x, y, frame.time, Boolean(prop.hot || frame.flags.ch2TeaSteeped ||
          frame.flags.shop?.phase === "open"));
        break;
      case "bread": bread(ctx, x, y, false); break;
      case "toast": case "sweetToast": bread(ctx, x, y, true, prop.recipe || prop.variant, prop.variant); break;
      case "apple": apple(ctx, x, y); break;
      case "flowerVase": flowerVase(ctx, x, y); break;
      case "servingTray": tray(ctx, x, y); break;
      case "cashBox": cashBox(ctx, x, y); break;
      case "cafeKey": cafeKey(ctx, x, y); break;
      case "cake": cake(ctx, x, y); break;
      case "slice": cake(ctx, x, y, true); break;
      case "box": cakeBox(ctx, x, y); break;
      case "boxLid": cakeBox(ctx, x, y, true); break;
      case "fork": fork(ctx, x, y); break;
      case "forks":
        for (const t of [-8, 0, 8]) fork(ctx, x + t, y - 8 + Math.abs(t) / 3, 0.81);
        rect(ctx, "#5e4354", x - 13, y - 6, 26, 21);
        rect(ctx, "#c39b8a", x - 11, y - 4, 22, 17);
        rect(ctx, "#f5c8a3", x - 10, y - 4, 4, 15);
        break;
      case "dog":
        pup(ctx, x, y, frame.time, x > frame.player.x ? -1 : 1, false, prop.glow);
        if (prop.id === "terraceDog") cakeBox(ctx, x + 17, y + 12);
        break;
      case "blossoms":
        for (let i = 0; i < 19; i++) {
          const px = x - 27 + hash(i * 13) * 54;
          const py = y - 7 + hash(i * 17) * 15;
          rect(ctx, ["#ba6d91", "#e58ea7", "#f6b2b7"][i % 3], px, py, 3 + i % 4, 2);
        }
        break;
      case "strawberry": berry(ctx, x - 5, y, 0.83); break;
      case "ladder": ladder(ctx, x, y, prop.w || 90, prop.h || 42); break;
      case "ladderSlot": ladder(ctx, x, y, prop.w || 38, prop.h || 105, true); break;
      case "basket":
        basket(ctx, x, y);
        if (prop.filled > 0) {
          for (let i = 0; i < Math.min(prop.filled, 5); i++) {
            const px = x - 13 + i * 6;
            const py = y - 3 - Math.round(hash(i + 4) * 6);
            rect(ctx, ["#dc917e", "#e9bd8a", "#b48775"][i % 3], px, py, 6, 5);
            rect(ctx, "#edc39b", px + 1, py, 3, 1);
          }
        }
        break;
      case "tram": tram(ctx, x, y, prop.w, prop.h, Boolean(frame.tramOffset)); break;
      case "route": {
        board(ctx, x, y, 63, 44);
        rect(ctx, "#e7c29a", x - 26, y - 15, 52, 29);
        rect(ctx, "#8d5e76", x - 19, y + 7, 38, 2);
        rect(ctx, "#926f76", x - 13, y, 24, 2);
        for (const t of [-16, 0, 16]) {
          rect(ctx, "#6c7c85", x + t, y - 6, 5, 6);
          rect(ctx, "#a08782", x + t + 1, y + 5, 3, 4);
        }
        break;
      }
      case "table": table(ctx, x, y, prop.w, frame.id === "feast"); break;
      case "workbench": table(ctx, x, y, prop.w || 94); break;
      case "stool": bench(ctx, x, y + 4, 34); break;
      case "doorway":
        windowArch(ctx, x - 19, y - 68, 38, 93, frame.flags.cafeDusk);
        rect(ctx, "#d79a74", x + 9, y + 3, 4, 5);
        break;
      case "steps":
        for (let i = 0; i < 5; i++) {
          const w = 17 + i * 8;
          rect(ctx, "#4d4059", x - w / 2, y - 18 + i * 8, w, 8);
          rect(ctx, "#b3868b", x - w / 2, y - 18 + i * 8, w, 2);
        }
        break;
      case "switch":
        board(ctx, x, y, 33, 26);
        glow(ctx, x, y, 17, "240,182,101", 0.42);
        rect(ctx, "#e6bd89", x - 3, y - 6, 6, 12);
        rect(ctx, "#fcdf9d", x - 2, y - 5, 4, 4);
        break;
      case "plate":
        plate(ctx, x, y);
        if (prop.id === "noPlate" && frame.flags.feastDone) cake(ctx, x, y - 6, true);
        break;
      case "sign":
        if (frame.id === "cafe") cafeSign(ctx, x, y, prop.face, frame.cafeOpening);
        else board(ctx, x, y, 63, 26, prop.label.slice(0, 5), true);
        break;
      default: board(ctx, x, y, 31, 24); break;
    }
  }

  function ambient(ctx, frame, width) {
    const morning = Boolean(morningScenes[frame.id]);
    const weather = frame.flags.shop?.weather;
    const warm = frame.id === "cafe" || (morning && weather !== "rain") ||
      frame.flags.lanternsLit || frame.flags.feastStarted;
    const count = frame.id === "slope" ? 28 : morning ? 13 : 17;
    for (let i = 0; i < count; i++) {
      const wind = weather === "breeze" ? 8 : 0;
      const phase = frame.time * (8 + wind + hash(i + 2) * 9);
      const x = (hash(i * 17) * width + phase + Math.sin(frame.time * 0.8 + i) * 15) % width;
      const y = 115 + (hash(i * 19 + 1) * 412 + phase * 0.56) % 412;
      const flicker = (Math.sin(frame.time * 1.8 + i * 2.33) + 1) * 0.44 + 0.08;
      ctx.globalAlpha = flicker;
      const color = frame.id === "slope" ? "#ffc1bf" : morning && weather === "rain" ? "#b8c9da"
        : warm ? "#ffcf91" : "#e3acac";
      if (i % 9 === 0) sparkle(ctx, x, y, 2, color);
      else rect(ctx, color, x, y, i % 3 ? 2 : 3, i % 3 ? 2 : 1);
    }
    ctx.globalAlpha = 1;
  }

  function draw(ctx, scene, frame) {
    const theme = themes[frame.id] || themes.slope;
    const camera = Math.round(frame.camera || 0);
    const cameraY = Math.round(frame.cameraY || 0);
    const slopeLight = frame.id === "slope" ? slopeLampBrightness(frame) : 0;
    if (frame.id !== "slope") slopeLampWasLit = null;
    const morning = Boolean(morningScenes[frame.id]);
    if (morning || (frame.id === "feast" && frame.flags.feastDone)) loadMorningAtlas();
    const shop = morning ? frame.flags.shop : null;
    const layout = sceneAtlas(frame.id, shop);
    const backgroundWidth = morning && scene.width <= VIEW_WIDTH ? VIEW_WIDTH : 560;
    const background = backdrop(frame.id, theme, Boolean(frame.flags.feastStarted), layout, backgroundWidth, shop);
    const cameraSpan = Math.max(1, scene.width - VIEW_WIDTH);
    const parallax = Math.round(camera / cameraSpan * (background.width - VIEW_WIDTH));
    const finale = frame.id === "feast" && frame.flags.feastDone;
    if (finale && finaleStart === null) finaleStart = frame.time;
    if (!finale) finaleStart = null;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    rect(ctx, theme.sky[0], 0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    if (finale) {
      const progress = frame.time ? Math.min(1, Math.max(0, (frame.time - finaleStart) / 2.2)) : 1;
      const pullback = Math.sin(progress * Math.PI / 2);
      const view = VIEW_WIDTH + (background.width - VIEW_WIDTH) * pullback;
      ctx.drawImage(background, parallax * (1 - pullback), 0, view, VIEW_HEIGHT,
        0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    } else {
      ctx.drawImage(background, -parallax, -Math.round(cameraY * 0.25));
    }
    const waitingForLights = (frame.id === "terminus" && !frame.flags.reunionLit) ||
      (frame.id === "lantern" && !frame.flags.lanternsLit) || (frame.id === "feast" && !frame.flags.feastStarted);
    if (waitingForLights) rect(ctx, "rgba(24,20,50,.24)", 0, 0, VIEW_WIDTH, VIEW_HEIGHT);

    ctx.save();
    ctx.translate(-camera, -cameraY);
    ctx.drawImage(foreground(scene, frame, theme, Boolean(layout)), 0, 0);
    const ground = scene.ground || 525;
    if (morning) chapterDetails(ctx, scene, frame, ground);
    if (frame.id === "cafe") {
      cafeThreshold(ctx);
    } else if (frame.id === "slope") {
      lamp(ctx, 129, ground, 114, Boolean(frame.flags.cakeRecovered));
      slopeRightLight(ctx, slopeLight);
    } else if (frame.id === "terminus") {
      lamp(ctx, 58, ground, 128, frame.flags.reunionLit);
      lamp(ctx, 409, ground, 116, frame.flags.reunionLit);
    } else if (frame.id === "feast") {
      lamp(ctx, 81, ground, 119, frame.flags.feastStarted);
      lamp(ctx, scene.width - 68, ground, 132, frame.flags.feastStarted);
    }

    const drag = frame.dragging;
    const riding = frame.id === "tram" && Math.abs(frame.tramOffset) > 0.2;
    for (const prop of frame.props) {
      if (drag?.id === prop.id) continue;
      if (riding && (prop.kind === "driver" || prop.id === "pieBasket")) continue;
      const x = prop.x + (prop.kind === "tram" ? frame.tramOffset || 0 : 0);
      drawProp(ctx, prop, Math.round(x), Math.round(prop.y), frame, slopeLight);
    }
    const player = frame.player;
    if (!riding) person(ctx, "player", player.x, player.y, frame, player.facing, player.moving);
    if (!riding && frame.flags.dogFollowing && !frame.props.some((prop) => prop.kind === "dog")) {
      const x = Math.max(19, Math.min(scene.width - 19, player.x - player.facing * 46));
      pup(ctx, x, player.y - 19, frame.time, player.facing, player.moving, frame.id === "slope");
    }
    if (frame.id === "cafeShop") {
      for (const prop of frame.props) {
        if (!prop.orderPending) continue;
        const x = prop.x - 24;
        const y = prop.y - 33;
        rect(ctx, "#513749", x, y, 15, 10);
        rect(ctx, "#ffe4b6", x + 1, y + 1, 13, 8);
        rect(ctx, "#ffe4b6", x + 10, y + 9, 3, 3);
        for (const dx of [3, 7, 11]) rect(ctx, "#a36b6d", x + dx, y + 4, 1, 1);
      }
    }
    if (drag) {
      const prop = frame.props.find((item) => item.id === drag.id);
      if (prop) drawProp(ctx, prop, Math.round(drag.x), Math.round(drag.y), frame, slopeLight);
    }
    if (frame.id === "slope") {
      const pull = frame.props.find((prop) => prop.id === "slopeLamp");
      slopeLampRing(ctx, pull?.x ?? 642, pull?.y ?? 350, frame, slopeLight);
    }
    sceneEffect(ctx, frame);
    sceneNotice(ctx, frame);
    ambient(ctx, frame, scene.width);
    ctx.restore();

    if (frame.flags.cafeDusk && frame.id === "cafe") rect(ctx, "rgba(29,21,57,.27)", 0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.restore();
  }

  window.Art = { draw };
})();
