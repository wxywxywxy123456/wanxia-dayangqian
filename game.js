(() => {
  "use strict";

  const WIDTH = 390;
  const HEIGHT = 640;
  const SIGN_HOLD_MS = 550;
  const SIGN_HOLD_SLOP = 16;
  const NOTICE_MS = 1350;
  const CAFE_OPENING_MS = { flip: 460, letter: 780 };
  const SAVE_KEY = "wanxia-checkpoint-v1";
  const SOUND_KEY = "wanxia-sound";
  const $ = (id) => document.getElementById(id);
  const canvas = $("world");
  const stage = $("stage");
  const targets = $("targets");
  const overlay = $("overlay");
  const intro = $("intro");
  const context = canvas.getContext("2d");
  context.imageSmoothingEnabled = false;

  const { first } = window.STORY;
  const chapterTwo = window.CHAPTER_TWO;
  const scenes = { ...window.STORY.scenes, ...chapterTwo?.scenes, ...window.CAFE_MANAGEMENT?.scenes };
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const buttons = new Map();
  const frame = { id: first, flags: {}, props: [], player: { x: 60, y: 525, facing: 1, moving: false },
    camera: 0, cameraY: 0, time: 0, tramOffset: 0, hints: [], dragging: null, effect: null };
  let scene;
  let journal = [];
  let checkpoint = loadCheckpoint();
  let soundtrack = null;
  let muted = getSetting(SOUND_KEY) === "off";
  let started = false;
  let motion = null;
  let ride = null;
  let pointer = null;
  let selected = null;
  let suppressedClick = null;
  let hintStep = 0;
  let hintKey = "";
  let feedbackTimer = 0;
  let fieldNoteSource = null;
  let lastActivity = "";
  let noticeAt = 0;
  let dialogDismissible = false;
  let dialogReturnFocus = null;
  let dialogRevision = 0;
  let prevTime = 0;
  let sceneStatsKey = "";
  let effectUntil = 0;
  let rebound = null;
  let dropCandidate = null;
  let placementKey = "";

  function getSetting(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function setSetting(key, value) {
    try { localStorage.setItem(key, value); return true; } catch { return false; }
  }

  function loadCheckpoint() {
    try {
      const value = JSON.parse(getSetting(SAVE_KEY));
      if (value?.version === 1 && Object.prototype.hasOwnProperty.call(scenes, value.id) && value.flags &&
          typeof value.flags === "object" && Array.isArray(value.journal) &&
          Number.isFinite(value.x) && Number.isFinite(value.y)) return value;
    } catch { /* A previous browser session may have left an incomplete record. */ }
    return null;
  }

  function save({ silent = false } = {}) {
    const entry = {
      version: 1, id: frame.id, flags: frame.flags, journal,
      x: frame.player.x, y: frame.player.y
    };
    const json = JSON.stringify(entry);
    checkpoint = JSON.parse(json);
    const stored = setSetting(SAVE_KEY, json);
    updateContinueButton();
    if (!silent || !stored) feedback(stored ? "进度已保存" : "进度已暂存在当前页面", 1600);
  }

  function showFieldNote(source = null, text = "") {
    const note = $("field-note");
    fieldNoteSource = source;
    note.hidden = !source;
    note.textContent = text;
    $("hint-button").setAttribute("aria-expanded", String(source === "hint"));
    $("activity-button").setAttribute("aria-expanded", String(source === "activity"));
  }

  function announce(text, duration = 3300) {
    const status = $("feedback");
    clearTimeout(feedbackTimer);
    status.textContent = text;
    if (text) feedbackTimer = setTimeout(() => { status.textContent = ""; }, duration);
  }

  function feedback(text, duration = 3300) {
    announce(text, duration);
    if (!text) {
      frame.notice = null;
      return;
    }
    lastActivity = text;
    const button = $("activity-button");
    button.disabled = false;
    button.dataset.unread = String(fieldNoteSource !== "activity");
    if (fieldNoteSource === "activity") showFieldNote("activity", text);
    noticeAt = performance.now();
    frame.notice = { x: frame.player.x, y: frame.player.y, progress: 0 };
  }

  function updateSoundButton() {
    const button = $("sound-button");
    if (!button) return;
    button.setAttribute("aria-pressed", String(!muted));
    button.setAttribute("aria-label", muted ? "开启声音" : "关闭声音");
    button.dataset.muted = String(muted);
  }

  function sound(type = "tap") {
    if (muted) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      soundtrack ??= new Audio();
      if (soundtrack.state === "suspended") soundtrack.resume().catch(() => {});
      const melodies = { tap: [523], chime: [698], snap: [659, 880], brew: [440, 493.88, 659.25], bell: [392, 523, 659, 784] };
      const paper = type === "paper";
      const notes = paper ? [196] : melodies[type] || melodies.tap;
      const base = soundtrack.currentTime;
      notes.forEach((frequency, index) => {
        const at = base + index * .115;
        const tone = soundtrack.createOscillator();
        const envelope = soundtrack.createGain();
        tone.type = paper ? "triangle" : "sine";
        tone.frequency.setValueAtTime(frequency, at);
        envelope.gain.setValueAtTime(.0001, at);
        const short = paper || type === "chime";
        envelope.gain.exponentialRampToValueAtTime(short ? .028 : .085, at + .02);
        envelope.gain.exponentialRampToValueAtTime(.0001, at + (short ? .09 : type === "bell" ? .85 : .24));
        tone.connect(envelope).connect(soundtrack.destination);
        tone.start(at);
        tone.stop(at + .9);
      });
    } catch { /* The game also runs with device audio disabled. */ }
  }

  const api = {
    get flags() { return frame.flags; },
    get position() { return { x: frame.player.x, y: frame.player.y }; },
    say, panel, closePanel, save, feedback, refresh, go, finish, sound, ride: rideTram,
    playCafeOpening, readPaper, workbench,
    move(x, y, done) { beginMove(x, y, done, true); },
    note(id, title, text) {
      if (!journal.some(entry => entry.id === id)) journal.push({ id, title, text });
    }
  };

  function workbench({ recipeId, variantId, title, state, steps = window.CRAFT_RECIPES?.plan(recipeId, variantId), onProgress, onComplete, onLeave }) {
    const station = window.WORKSHOP;
    if (!steps?.length || !station) {
      closePanel();
      feedback("制作台暂时打不开。可以刷新后从当前进度继续。");
      return;
    }
    const returnFocus = dialogReturnFocus;
    closePanel(false);
    motion = null;
    frame.player.moving = false;
    showFieldNote();
    station.open({ recipeId, variantId, title, steps, state, onProgress, sound,
      onComplete(result) {
        onComplete(result);
        refresh();
        if (overlay.hidden && returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
      },
      onLeave() {
        onLeave?.();
        refresh();
        if (overlay.hidden && returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
      },
    });
  }

  function noteOptions() {
    return journal.map(({ id, title, text }) => ({
      label: title,
      run: () => {
        if (id === "order" || id === "basket" || id === "receipt") {
          const message = id === "order" ? text.split("\n\n")[0] : text.split("　（旁边画着")[0];
          readPaper({ title, message, star: id !== "basket", action: "返回订单夹", done: openJournal });
        } else panel({ title, text, items: [{ label: "返回订单夹", run: openJournal }] });
      }
    }));
  }

  function openJournal() {
    panel({ title: "订单夹", text: journal.length ? "" : "读过的订单、便签和图样会收在这里。", items: noteOptions() });
  }

  function closePanel(restoreFocus = true) {
    if (overlay.hidden) return;
    overlay.hidden = true;
    dialogRevision++;
    if (overlay.classList.contains("reading-envelope")) {
      overlay.classList.remove("reading-envelope");
      $("panel").setAttribute("aria-describedby", "panel-text");
    }
    if (restoreFocus && dialogReturnFocus?.isConnected) dialogReturnFocus.focus({ preventScroll: true });
    dialogReturnFocus = null;
  }

  function drawStats(element, stats) {
    element.replaceChildren();
    for (const { label, value } of stats) {
      const pair = document.createElement("div");
      const term = document.createElement("dt");
      const description = document.createElement("dd");
      term.textContent = label;
      description.textContent = value;
      pair.append(term, description);
      element.append(pair);
    }
  }

  function panel({ title, text = "", items = [], route, stats = [], dismissible = true }) {
    if (overlay.hidden) dialogReturnFocus = document.activeElement;
    overlay.hidden = false;
    const revision = ++dialogRevision;
    dialogDismissible = dismissible;
    const heading = $("panel-title");
    heading.textContent = title;
    heading.hidden = !title;
    const body = $("panel-text");
    body.textContent = text;
    body.hidden = !text;
    const extra = $("panel-extra");
    extra.replaceChildren();
    if (route) extra.append(routeMap(route));
    if (stats.length) {
      const list = document.createElement("dl");
      list.className = "panel-stats";
      drawStats(list, stats);
      extra.append(list);
    }
    extra.hidden = !route && !stats.length;
    const actions = $("panel-actions");
    actions.replaceChildren();
    for (const [index, { label, description, run, disabled, primary }] of items.entries()) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "panel-button";
      if (primary ?? (index === items.length - 1 && items.length <= 3 && !description)) button.classList.add("primary");
      const name = document.createElement("span");
      name.className = "panel-button-name";
      name.textContent = label;
      button.append(name);
      if (description) {
        button.classList.add("has-description");
        const detail = document.createElement("span");
        detail.className = "panel-button-detail";
        detail.textContent = description;
        button.append(detail);
      }
      button.disabled = Boolean(disabled);
      button.addEventListener("click", () => {
        if (revision === dialogRevision) run();
        refresh();
      });
      actions.append(button);
    }
    $("panel-close").hidden = !dismissible;
    $("panel").focus({ preventScroll: true });
  }

  function readPaper({ title, message, sealed = false, star = false, action = "收好", done }) {
    panel({ title: sealed ? "门缝下的信封" : title, dismissible: sealed || !done });
    const revision = dialogRevision;
    const dialog = $("panel");
    const extra = $("panel-extra");
    const mail = $("cafe-envelope-template").content.firstElementChild.cloneNode(true);
    const seal = mail.querySelector(".mail-seal");
    const paper = mail.querySelector(".mail-paper");
    const collect = mail.querySelector(".mail-continue");
    mail.querySelector(".mail-order-mark").hidden = !star;
    paper.querySelector("h3").textContent = title;
    collect.textContent = action;
    extra.append(mail);
    extra.hidden = false;
    overlay.classList.add("reading-envelope");

    function reveal() {
      if (revision !== dialogRevision) return;
      mail.querySelector(".mail-order-body").textContent = message;
      mail.dataset.mailState = "open";
      seal.hidden = true;
      paper.hidden = false;
      collect.hidden = false;
      $("panel-title").textContent = title;
      dialog.setAttribute("aria-describedby", "mail-order-body");
      paper.focus({ preventScroll: true });
    }

    if (sealed) {
      dialog.setAttribute("aria-describedby", "mail-instruction");
      seal.focus({ preventScroll: true });
      seal.addEventListener("click", () => {
        mail.dataset.mailState = "unsealing";
        dialogDismissible = false;
        $("panel-close").hidden = true;
        seal.disabled = true;
        dialog.focus({ preventScroll: true });
        sound("paper");
        setTimeout(reveal, reduceMotion.matches ? 90 : 450);
      }, { once: true });
    } else {
      mail.querySelector(".mail-envelope").hidden = true;
      reveal();
    }

    collect.addEventListener("click", () => {
      if (revision !== dialogRevision || mail.dataset.mailState !== "open") return;
      const focusedByKeyboard = collect.matches(":focus-visible");
      closePanel(!sealed);
      done?.();
      refresh();
      if (sealed && focusedByKeyboard) buttons.get("cake")?.focus({ preventScroll: true });
    });
  }

  function routeMap({ a, b, error }) {
    const diagram = document.createElement("div");
    diagram.className = "route";
    diagram.setAttribute("aria-label", "夜班电车线路图");
    const map = document.createElement("div");
    map.className = "route-map";
    const stops = [
      ["站台", "起点"],
      ["花圃", "车库", a],
      ["石桥", "回车道", b],
      ["终点站", ""]
    ];
    for (const [i, [top, bottom, selectedStop]] of stops.entries()) {
      const column = document.createElement("div");
      column.className = "route-switches";
      for (const name of [top, bottom]) {
        const node = document.createElement("span");
        node.className = "route-node";
        node.textContent = name;
        if (name && (selectedStop === name || i === 0 || i === 3 && a === "花圃" && b === "石桥")) {
          node.classList.add("chosen");
        }
        if (error && name === selectedStop && (error === name || error === i || error === (i === 1 ? "a" : "b"))) {
          node.classList.add("wrong");
        }
        column.append(node);
      }
      map.append(column);
    }

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 400 108");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("route-lines");
    const routeY = (choice, main) => choice === main ? 27 : 81;
    const active = [[50, 27], [150,routeY(a,"花圃")]];
    if (a === "花圃") active.push([250,routeY(b,"石桥")]);
    if (a === "花圃" && b === "石桥") active.push([350,27]);
    for (const [points, chosen] of [
      [[[50,27],[150,27],[250,27],[350,27]],false],
      [[[50,27],[150,81]],false],
      [[[150,27],[250,81]],false],
      [active,true]
    ]) {
      const line = document.createElementNS(svg.namespaceURI, "polyline");
      line.setAttribute("points", points.map(point => point.join(",")).join(" "));
      line.classList.add("route-track");
      if (chosen) line.classList.add("chosen");
      svg.append(line);
    }
    diagram.append(svg, map);
    return diagram;
  }

  function say(pages, done) {
    function show(index) {
      const [speaker, text] = pages[index];
      const last = index === pages.length - 1;
      panel({
        title: speaker, text, dismissible: false,
        items: [{ label: last ? "继续" : "下一句", run: () => {
          if (last) {
            closePanel(false);
            done?.();
          } else show(index + 1);
        } }]
      });
    }
    if (pages.length) show(0);
    else done?.();
  }

  function finish() {
    sound("bell");
    const items = [
      { label: "订单夹", run: openJournal },
      { label: "回到首页", run: showIntro }
    ];
    if (chapterTwo) items.push({ label: "开始第二章", run: () => go(chapterTwo.first, true), primary: true });
    panel({
      title: "第一章 · 晚霞打烊前",
      text: "长桌旁的人还在说笑。远处，咖啡馆的灯亮着。小诺要给明早的第一位客人留个靠窗的位置。",
      items
    });
  }

  function updateContinueButton() {
    const button = $("continue-button");
    button.hidden = !checkpoint;
    button.textContent = checkpoint?.id === "cafeShop" ? "继续经营咖啡馆" : "继续游戏";
  }

  function showIntro() {
    started = false;
    window.WORKSHOP?.close();
    cancelSignHold();
    frame.cafeOpening = null;
    closePanel(false);
    intro.hidden = false;
    updateContinueButton();
    $("start-button").focus({ preventScroll: true });
  }

  function start(resume = false) {
    closePanel(false);
    intro.hidden = true;
    started = true;
    sound();
    if (resume && checkpoint) {
      const saved = JSON.parse(JSON.stringify(checkpoint));
      frame.flags = saved.flags;
      journal = saved.journal;
      go(saved.id, false, [saved.x, saved.y]);
      if (saved.id === "feast" && saved.flags.feastDone) finish();
    } else {
      frame.flags = {};
      journal = [];
      checkpoint = null;
      try { localStorage.removeItem(SAVE_KEY); } catch { /* Storage is optional. */ }
      go(first);
    }
  }

  function go(id, shouldSave = false, spawn) {
    if (!scenes[id]) throw new Error("Unknown scene: " + id);
    window.WORKSHOP?.close();
    closePanel(false);
    cancelSignHold();
    frame.cafeOpening = null;
    motion = null;
    ride = null;
    frame.tramOffset = 0;
    selected = null;
    pointer = null;
    rebound = null;
    dropCandidate = null;
    frame.dragging = null;
    frame.effect = null;
    frame.id = id;
    frame.hints = [];
    hintStep = 0;
    hintKey = "";
    showFieldNote();
    lastActivity = "";
    $("activity-button").disabled = true;
    $("activity-button").dataset.unread = "false";
    feedback("");
    scene = scenes[id];
    stage.dataset.scene = id;
    const [x, y] = spawn || scene.spawn;
    Object.assign(frame.player, { x, y, facing: 1, moving: false });
    frame.camera = cameraTarget();
    frame.cameraY = scene.cameraY?.(frame.flags) || 0;
    $("chapter").textContent = scene.chapter;
    $("scene-title").textContent = scene.title;
    $("shop-button").hidden = !scene.manage;
    scene.enter?.(api);
    refresh();
    if (shouldSave && frame.id === id) save();
  }

  function refresh() {
    if (!scene) return;
    frame.signNearby = scene.signNearby?.(frame.player.x) ?? false;
    frame.props = scene.props(frame.flags, frame.cafeOpening, frame.signNearby);
    $("objective").textContent = scene.objective(frame.flags, frame.cafeOpening, frame.signNearby);
    const stats = scene.hud?.(frame.flags) || [];
    const statsKey = JSON.stringify(stats);
    if (statsKey !== sceneStatsKey) {
      sceneStatsKey = statsKey;
      const list = $("scene-stats");
      list.hidden = !stats.length;
      drawStats(list, stats);
    }
    const nextHint = scene.hint?.(frame.flags, frame.signNearby);
    const key = JSON.stringify(nextHint);
    if (key !== hintKey) {
      hintKey = key;
      hintStep = 0;
      frame.hints = [];
      if (fieldNoteSource === "hint") showFieldNote();
    }
    if (selected && !frame.props.some(prop => prop.id === selected && prop.draggable)) selected = null;
    const present = new Set();
    for (const prop of frame.props) {
      if (prop.interactive === false) continue;
      present.add(prop.id);
      let button = buttons.get(prop.id);
      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = "hotspot";
        button.dataset.id = prop.id;
        const label = document.createElement("span");
        label.className = "hotspot-label";
        button.append(label);
        buttons.set(prop.id, button);
        targets.append(button);
      }
      const label = button.firstElementChild;
      label.textContent = prop.label;
      if (prop.price != null) {
        const price = document.createElement("span");
        price.className = "hotspot-price";
        price.textContent = `${prop.price} 券`;
        label.append(price);
      }
      const caption = prop.price == null ? prop.label : `${prop.label} ${prop.price} 券`;
      button.setAttribute("aria-label", caption + (prop.draggable ? "，可拖动" : ""));
      button.classList.toggle("hold-action", Boolean(prop.hold));
      if (prop.draggable) button.setAttribute("aria-pressed", String(selected === prop.id));
      else button.removeAttribute("aria-pressed");
      button.classList.toggle("label-visible", Boolean(prop.showLabel));
      button.classList.toggle("item-price", prop.price != null && Boolean(prop.showLabel));
      button.classList.toggle("hold-ready", Boolean(prop.hold && frame.signNearby));
      button.classList.toggle("drop-zone", Boolean(prop.drop && (selected || frame.dragging)));
      button.classList.toggle("aiming", dropCandidate === prop.id);
      button.classList.toggle("highlight", frame.hints.includes(prop.id) || selected === prop.id);
      button.classList.toggle("dragging", frame.dragging?.id === prop.id);
      button.style.zIndex = prop.w && prop.w >= 95 ? "1" : "2";
    }
    for (const [id, button] of buttons) {
      if (!present.has(id)) {
        buttons.delete(id);
        button.remove();
      }
    }
    placeTargets(true);
  }

  function bounds() { return scene.bounds?.(frame.flags) || [22, scene.width - 22]; }
  function pathY(x) { return scene.walkY?.(x, frame.flags) ?? scene.ground ?? 525; }
  function cameraTarget() {
    return Math.max(0, Math.min(scene.width - WIDTH, frame.player.x - WIDTH * .48));
  }

  function beginMove(x, y, done, scripted = false) {
    if (!started || ride) return;
    const [minimum, maximum] = bounds();
    const targetX = scripted ? x : Math.max(minimum, Math.min(maximum, x));
    const blocked = !scripted && Math.abs(targetX - x) > 17;
    const targetY = blocked ? pathY(targetX) : y ?? pathY(targetX);
    motion = { x: targetX, y: targetY, done: blocked ? null : done, fromX: frame.player.x,
      fromY: frame.player.y, elapsed: 0, duration: Math.max(.09, Math.hypot(targetX - frame.player.x,
        targetY - frame.player.y) / (scripted ? 250 : 220)),
      followPath: y == null && !scripted };
    if (Math.abs(targetX - frame.player.x) > 1) frame.player.facing = Math.sign(targetX - frame.player.x);
    if (blocked) feedback("这里的路断了，看看附近有什么。");
  }

  function rideTram({ distance = 140, duration = 1400, returnToStart = false } = {}, done) {
    if (ride) return;
    motion = null;
    ride = { distance, duration: reduceMotion.matches ? 350 : duration, returnToStart, done,
      time: 0, fromX: frame.player.x };
    sound("snap");
  }

  function placeTargets(force = false) {
    const camera = Math.round(frame.camera);
    const cameraY = Math.round(frame.cameraY);
    const tramOffset = Math.round(frame.tramOffset);
    const key = `${camera}/${cameraY}/${tramOffset}`;
    if (!force && key === placementKey) return;
    placementKey = key;
    const edgeLabels = [];
    for (const prop of frame.props) {
      const button = buttons.get(prop.id);
      if (!button) continue;
      const riding = prop.kind === "tram" ? tramOffset : 0;
      const x = prop.x - camera + riding;
      const y = prop.y - cameraY;
      const w = Math.max(44, prop.w || 46);
      const h = Math.max(44, prop.h || 48);
      button.hidden = x + w / 2 < 0 || x - w / 2 > WIDTH || y + h / 2 < 0 || y - h / 2 > HEIGHT;
      button.style.left = x / WIDTH * 100 + "%";
      button.style.top = y / HEIGHT * 100 + "%";
      button.style.width = w / WIDTH * 100 + "%";
      button.style.height = h / HEIGHT * 100 + "%";
      if (!button.hidden && (prop.showLabel || selected === prop.id || frame.hints.includes(prop.id))) {
        edgeLabels.push([button.firstElementChild, x]);
      }
    }
    const stageWidth = stage.clientWidth;
    const placements = edgeLabels.map(([label, x]) => {
      const center = x * stageWidth / WIDTH;
      const inset = label.offsetWidth / 2 + 4;
      return [label, Math.max(inset, Math.min(stageWidth - inset, center)) - center];
    });
    for (const [label, shift] of placements) label.style.setProperty("--label-offset", `${shift}px`);
  }

  window.addEventListener("resize", () => placeTargets(true));

  function perform(id, holdConfirmed = false) {
    if (!started || ride || frame.cafeOpening || !overlay.hidden) return;
    const prop = frame.props.find(item => item.id === id);
    if (!prop || prop.interactive === false) return;
    if (prop.hold) {
      if (!frame.signNearby) {
        beginMove(...prop.approach);
        return;
      }
      if (!holdConfirmed) {
        feedback("按住营业牌，等进度条填满。", 2300);
        return;
      }
    }
    if (selected && selected !== id) {
      const destination = prop.drop ? id : prop.draggable ? hitDrop(selected, prop, prop) : null;
      if (destination) {
        drop(selected, destination);
        return;
      }
    }
    if (prop.draggable) {
      selected = selected === id ? null : id;
      refresh();
      if (selected) feedback("拖动它，或点一下要放的位置。");
      return;
    }
    selected = null;
    refresh();
    const open = () => {
      if (!prop.hold) sound();
      scene.act(id, api);
      refresh();
    };
    if (prop.remote || prop.swipe) open();
    else {
      const x = prop.approach?.[0] ?? prop.x;
      const [min, max] = bounds();
      beginMove(Math.max(min, Math.min(max, x)), prop.approach?.[1] ?? null, open);
    }
  }

  function pulse(x, y, kind) {
    frame.effect = { x, y, kind, time: frame.time };
    effectUntil = performance.now() + 480;
  }

  function aimDrop(id) {
    if (dropCandidate === id) return;
    buttons.get(dropCandidate)?.classList.remove("aiming");
    dropCandidate = id;
    buttons.get(id)?.classList.add("aiming");
  }

  function drop(id, targetId) {
    const startedIn = frame.id;
    const carried = frame.dragging;
    const target = frame.props.find(prop => prop.id === targetId);
    selected = null;
    frame.dragging = null;
    rebound = null;
    aimDrop(null);
    const result = scene.drop?.(id, targetId, api);
    refresh();
    if (frame.id !== startedIn) return;
    if (target && result !== false) {
      sound("snap");
      pulse(target.x, target.y, "snap");
      return;
    }
    const origin = frame.props.find(prop => prop.id === id);
    if (!carried || !origin) return;
    pulse(carried.x, carried.y, "reject");
    if (!reduceMotion.matches) {
      rebound = { from: carried, to: origin, elapsed: 0 };
      frame.dragging = carried;
    }
  }

  function point(event) {
    const rect = stage.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * WIDTH / rect.width + frame.camera,
      y: (event.clientY - rect.top) * HEIGHT / rect.height + frame.cameraY };
  }

  function hitDrop(id, location, drag) {
    const hit = (prop, pt, padding) => Math.abs(prop.x - pt.x) <= Math.max(25, (prop.w || 46) / 2) + padding &&
      Math.abs(prop.y - pt.y) <= Math.max(25, (prop.h || 48) / 2) + padding;
    return frame.props.filter(prop => prop.drop && prop.id !== id &&
      (hit(prop, location, 10) || hit(prop, drag, 8)))
      .sort((a, b) => Math.hypot(a.x - location.x, a.y - location.y) - Math.hypot(b.x - location.x, b.y - location.y))[0]?.id;
  }

  function clearSignProgress(button) {
    button.classList.remove("holding");
    button.style.removeProperty("--hold-progress");
  }

  function cancelSignHold() {
    if (!pointer?.hold) return;
    const { button, pointerId } = pointer;
    pointer = null;
    clearSignProgress(button);
    if (button.hasPointerCapture?.(pointerId)) button.releasePointerCapture(pointerId);
  }

  function playCafeOpening() {
    const sign = buttons.get("sign");
    frame.cafeOpening = {
      phase: "flip", progress: 0, startedAt: performance.now(), reduced: reduceMotion.matches,
      focusOrder: sign?.matches(":focus-visible"),
    };
    feedback("");
    frame.hints = [];
    motion = null;
    frame.player.moving = false;
  }

  function updateCafeOpening(timestamp) {
    const opening = frame.cafeOpening;
    const duration = opening.reduced ? (opening.phase === "flip" ? 100 : 200) : CAFE_OPENING_MS[opening.phase];
    const lastProgress = opening.progress;
    opening.progress = Math.max(0, Math.min(1, (timestamp - opening.startedAt) / duration));
    if (opening.phase === "letter" && lastProgress < .82 && opening.progress >= .82) sound("paper");
    if (opening.progress < 1) return;
    if (opening.phase === "flip") {
      sound("snap");
      Object.assign(opening, { phase: "letter", progress: 0, startedAt: timestamp });
      refresh();
      return;
    }
    frame.flags.cafeTurned = true;
    frame.cafeOpening = null;
    refresh();
    if (opening.focusOrder && document.activeElement === buttons.get("sign")) {
      buttons.get("order")?.focus({ preventScroll: true });
    }
  }

  targets.addEventListener("pointerdown", (event) => {
    const button = event.target.closest(".hotspot");
    if (!button || pointer || !started || ride || frame.cafeOpening || !overlay.hidden || event.button !== 0) return;
    const prop = frame.props.find(item => item.id === button.dataset.id);
    if (prop?.hold && frame.signNearby && event.isPrimary) {
      motion = null;
      frame.player.moving = false;
      pointer = { id: prop.id, button, pointerId: event.pointerId, hold: {
        x: event.clientX, y: event.clientY, startedAt: performance.now(), pressedAt: event.timeStamp,
        cancelled: false, completed: false,
      } };
      button.classList.add("holding");
      button.setPointerCapture?.(event.pointerId);
      return;
    }
    if (!prop || !prop.draggable && !prop.swipe) return;
    if (rebound) {
      rebound = null;
      frame.dragging = null;
    }
    const location = point(event);
    pointer = { id: prop.id, button, pointerId: event.pointerId, start: location,
      offsetX: prop.x - location.x, offsetY: prop.y - location.y, draggable: prop.draggable };
    button.setPointerCapture?.(event.pointerId);
  });

  targets.addEventListener("pointermove", (event) => {
    if (pointer?.pointerId !== event.pointerId) return;
    if (pointer.hold) {
      const { hold, button } = pointer;
      if (!hold.completed && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > SIGN_HOLD_SLOP) {
        hold.cancelled = true;
        clearSignProgress(button);
      }
      return;
    }
    const location = point(event);
    if (Math.hypot(location.x - pointer.start.x, location.y - pointer.start.y) > 8) pointer.moved = true;
    if (pointer.moved && pointer.draggable) {
      const firstMove = !frame.dragging;
      selected = pointer.id;
      pointer.screenX = location.x - frame.camera;
      pointer.worldY = location.y;
      frame.dragging = { id: pointer.id, x: location.x + pointer.offsetX, y: location.y + pointer.offsetY };
      if (firstMove) {
        motion = null;
        frame.player.moving = false;
        refresh();
      }
      aimDrop(hitDrop(pointer.id, location, frame.dragging));
    }
  });

  targets.addEventListener("pointerup", (event) => {
    if (pointer?.pointerId !== event.pointerId) return;
    const state = pointer;
    pointer = null;
    if (state.hold) {
      clearSignProgress(state.button);
      const releasedAt = performance.now();
      suppressedClick = { id: state.id, until: releasedAt + 350, fromHold: true };
      if (!state.hold.completed && !state.hold.cancelled) {
        perform(state.id, event.timeStamp - state.hold.pressedAt >= SIGN_HOLD_MS);
      }
      return;
    }
    if (!state.moved) return;
    suppressedClick = { id: state.id, until: performance.now() + 350 };
    if (state.draggable && frame.dragging) drop(state.id, hitDrop(state.id, point(event), frame.dragging));
    else perform(state.id);
  });

  targets.addEventListener("pointercancel", (event) => {
    if (pointer?.pointerId !== event.pointerId) return;
    if (pointer.hold) {
      cancelSignHold();
      return;
    }
    pointer = null;
    aimDrop(null);
    selected = null;
    frame.dragging = null;
    refresh();
  });

  targets.addEventListener("lostpointercapture", (event) => {
    if (pointer?.pointerId === event.pointerId) cancelSignHold();
  });
  targets.addEventListener("contextmenu", (event) => {
    if (frame.id === "cafe" && event.target.closest('[data-id="sign"]')) event.preventDefault();
  });
  window.addEventListener("blur", cancelSignHold);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelSignHold();
  });
  targets.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    if (event.repeat && event.target.classList.contains("hold-action")) event.preventDefault();
    if (event.target.dataset.id === suppressedClick?.id) {
      suppressedClick = null;
    }
  });

  targets.addEventListener("click", (event) => {
    const button = event.target.closest(".hotspot");
    if (!button) return;
    const nonPointerClick = event.detail === 0 && !event.pointerType;
    if (suppressedClick?.id === button.dataset.id && performance.now() < suppressedClick.until &&
        (suppressedClick.fromHold || !nonPointerClick)) {
      suppressedClick = null;
      return;
    }
    perform(button.dataset.id, nonPointerClick);
  });

  stage.addEventListener("click", (event) => {
    if (event.target !== canvas || !started || ride || frame.cafeOpening || !overlay.hidden) return;
    selected = null;
    refresh();
    const x = point(event).x;
    const [minimum, maximum] = bounds();
    const reachable = Math.max(minimum, Math.min(maximum, x));
    pulse(reachable, pathY(reachable) + 2, Math.abs(reachable - x) > 17 ? "reject" : "walk");
    beginMove(x, null);
  });

  $("panel-close").addEventListener("click", () => closePanel());
  $("journal-button").addEventListener("click", () => {
    if (started && !ride && !frame.cafeOpening && overlay.hidden) {
      cancelSignHold();
      openJournal();
    }
  });
  $("shop-button").addEventListener("click", () => {
    if (started && !ride && overlay.hidden) scene.manage?.(api);
  });
  $("activity-button").addEventListener("click", () => {
    if (!started || ride || frame.cafeOpening || !overlay.hidden || !lastActivity) return;
    if (fieldNoteSource === "activity") showFieldNote();
    else {
      $("activity-button").dataset.unread = "false";
      showFieldNote("activity", lastActivity);
      sound("paper");
    }
  });
  $("hint-button").addEventListener("click", () => {
    if (!started || ride || frame.cafeOpening || !overlay.hidden) return;
    cancelSignHold();
    const hint = scene.hint?.(frame.flags, frame.signNearby);
    if (!hint) return;
    if (fieldNoteSource === "hint") {
      showFieldNote();
      return;
    }
    frame.hints = hint.ids || [];
    if (hintStep++ === 0 && frame.hints.length) {
      showFieldNote();
      const hintedProp = frame.props.find(prop => frame.hints.includes(prop.id));
      if (hintedProp && (hintedProp.x < frame.camera || hintedProp.x > frame.camera + WIDTH)) {
        beginMove(hintedProp.x - 85, null);
      }
      announce(hint.text);
    } else showFieldNote("hint", hint.text);
    sound("paper");
    refresh();
  });
  $("sound-button")?.addEventListener("click", () => {
    muted = !muted;
    setSetting(SOUND_KEY, muted ? "off" : "on");
    updateSoundButton();
    sound();
  });
  $("start-button").addEventListener("click", () => {
    if (!checkpoint) start();
    else panel({
      title: "重新开始", text: "开始新一轮会替换当前进度。",
      items: [{ label: "取消", run: () => closePanel() }, { label: "开始新一轮", run: () => start() }]
    });
  });
  $("continue-button").addEventListener("click", () => start(true));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !overlay.hidden && dialogDismissible) closePanel();
    if (event.key !== "Tab" || overlay.hidden) return;
    const focusables = [...$("panel").querySelectorAll("button:not([hidden]):not([disabled])")];
    if (!focusables.length) {
      event.preventDefault();
      return;
    }
    const firstButton = focusables[0];
    const lastButton = focusables[focusables.length - 1];
    if (event.shiftKey && (document.activeElement === firstButton || !focusables.includes(document.activeElement))) {
      event.preventDefault();
      lastButton.focus();
    } else if (!event.shiftKey && document.activeElement === lastButton) {
      event.preventDefault();
      firstButton.focus();
    }
  });

  function tick(timestamp) {
    const delta = Math.min(.05, (timestamp - prevTime) / 1000);
    prevTime = timestamp;
    frame.time = reduceMotion.matches ? 0 : timestamp / 1000;
    if (window.WORKSHOP?.active) {
      requestAnimationFrame(tick);
      return;
    }
    if (frame.effect && timestamp >= effectUntil) frame.effect = null;
    if (started && scene) {
      if (frame.cafeOpening) updateCafeOpening(timestamp);
      const hold = pointer?.hold;
      if (hold && !hold.cancelled && !hold.completed) {
        const progress = Math.max(0, Math.min(1, (timestamp - hold.startedAt) / SIGN_HOLD_MS));
        pointer.button.style.setProperty("--hold-progress", progress * 100 + "%");
        if (progress === 1) {
          hold.completed = true;
          clearSignProgress(pointer.button);
          perform(pointer.id, true);
        }
      }
      if (motion) {
        const job = motion;
        job.elapsed += delta;
        const fraction = reduceMotion.matches ? 1 : Math.min(1, job.elapsed / job.duration);
        frame.player.x = job.fromX + (job.x - job.fromX) * fraction;
        frame.player.y = job.followPath ? pathY(frame.player.x) : job.fromY + (job.y - job.fromY) * fraction;
        frame.player.moving = fraction < 1;
        if (scene.signNearby && !frame.flags.cafeTurned && !frame.cafeOpening &&
            scene.signNearby(frame.player.x) !== frame.signNearby) {
          cancelSignHold();
          refresh();
        }
        if (fraction >= 1) {
          motion = null;
          job.done?.();
        }
      }
      if (ride) {
        const job = ride;
        job.time += delta * 1000;
        const p = Math.min(1, job.time / job.duration);
        const progress = job.returnToStart ? Math.sin(p * Math.PI) : p;
        frame.tramOffset = job.distance * progress;
        frame.player.x = job.fromX + frame.tramOffset;
        if (p >= 1) {
          ride = null;
          if (job.returnToStart) frame.tramOffset = 0;
          job.done?.();
        }
      }
      if (frame.notice) {
        const progress = Math.max(0, (timestamp - noticeAt) / NOTICE_MS);
        if (progress >= 1) frame.notice = null;
        else Object.assign(frame.notice, { x: frame.player.x, y: frame.player.y, progress });
      }
      const blend = reduceMotion.matches ? 1 : Math.min(1, delta * 8);
      if (pointer?.moved && pointer.draggable && frame.dragging) {
        const x = pointer.screenX;
        const edge = x < 26 ? x - 26 : Math.max(0, x - (WIDTH - 26));
        const next = Math.max(0, Math.min(scene.width - WIDTH, frame.camera + edge * delta * 5));
        frame.dragging.x += next - frame.camera;
        frame.camera = next;
        aimDrop(hitDrop(pointer.id, { x: x + next, y: pointer.worldY }, frame.dragging));
      } else frame.camera += (cameraTarget() - frame.camera) * blend;
      frame.cameraY += ((scene.cameraY?.(frame.flags) || 0) - frame.cameraY) * blend;
      if (rebound) {
        rebound.elapsed += delta;
        const amount = Math.min(1, rebound.elapsed / .18);
        const easing = 1 - (1 - amount) ** 3;
        const { from, to } = rebound;
        frame.dragging = amount === 1 ? null : {
          id: from.id, x: from.x + (to.x - from.x) * easing, y: from.y + (to.y - from.y) * easing
        };
        if (amount === 1) rebound = null;
      }
      placeTargets();
    }
    if (scene && (started || intro.hidden)) window.Art.draw(context, scene, frame);
    requestAnimationFrame(tick);
  }

  updateSoundButton();
  updateContinueButton();
  requestAnimationFrame(tick);
})();

