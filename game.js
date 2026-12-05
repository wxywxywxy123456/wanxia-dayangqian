(() => {
  "use strict";

  const WIDTH = 390;
  const HEIGHT = 640;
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

  const { scenes, first } = window.STORY;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const buttons = new Map();
  const frame = { id: first, flags: {}, props: [], player: { x: 60, y: 525, facing: 1, moving: false },
    camera: 0, cameraY: 0, time: 0, tramOffset: 0, hints: [], dragging: null };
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
  let dialogDismissible = false;
  let dialogReturnFocus = null;
  let dialogRevision = 0;
  let prevTime = 0;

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

  function save() {
    const entry = {
      version: 1, id: frame.id, flags: frame.flags, journal,
      x: frame.player.x, y: frame.player.y
    };
    const json = JSON.stringify(entry);
    checkpoint = JSON.parse(json);
    const stored = setSetting(SAVE_KEY, json);
    $("continue-button").hidden = false;
    feedback(stored ? "进度已保存" : "进度已暂存在当前页面", 1600);
  }

  function feedback(text, duration = 3300) {
    const status = $("feedback");
    clearTimeout(feedbackTimer);
    status.textContent = text;
    status.hidden = !text;
    if (text) feedbackTimer = setTimeout(() => {
      status.hidden = true;
      status.textContent = "";
    }, duration);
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
      const melodies = { tap: [523], snap: [659, 880], bell: [392, 523, 659, 784] };
      const notes = melodies[type] || melodies.tap;
      const base = soundtrack.currentTime;
      notes.forEach((frequency, index) => {
        const at = base + index * .115;
        const tone = soundtrack.createOscillator();
        const envelope = soundtrack.createGain();
        tone.type = "sine";
        tone.frequency.setValueAtTime(frequency, at);
        envelope.gain.setValueAtTime(.0001, at);
        envelope.gain.exponentialRampToValueAtTime(.085, at + .02);
        envelope.gain.exponentialRampToValueAtTime(.0001, at + (type === "bell" ? .85 : .24));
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
    move(x, y, done) { beginMove(x, y, done, true); },
    note(id, title, text) {
      if (!journal.some(entry => entry.id === id)) journal.push({ id, title, text });
    }
  };

  function noteOptions() {
    return journal.map(({ title, text }) => ({
      label: title,
      run: () => panel({ title, text, items: [{ label: "返回订单夹", run: openJournal }] })
    }));
  }

  function openJournal() {
    panel({ title: "订单夹", text: journal.length ? "" : "读过的订单、便签和图样会收在这里。", items: noteOptions() });
  }

  function closePanel(restoreFocus = true) {
    if (overlay.hidden) return;
    overlay.hidden = true;
    dialogRevision++;
    if (restoreFocus && dialogReturnFocus?.isConnected) dialogReturnFocus.focus({ preventScroll: true });
    dialogReturnFocus = null;
  }

  function panel({ title, text = "", items = [], route, dismissible = true }) {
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
    extra.hidden = !route;
    const actions = $("panel-actions");
    actions.replaceChildren();
    for (const [index, { label, run, disabled }] of items.entries()) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "panel-button";
      if (index === items.length - 1) button.classList.add("primary");
      button.textContent = label;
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
    panel({
      title: "晚霞打烊前",
      text: "长桌旁的人还在说笑。远处，咖啡馆的灯亮着。\n\n全篇完",
      items: [
        { label: "订单夹", run: openJournal },
        { label: "回到首页", run: showIntro }
      ]
    });
  }

  function showIntro() {
    started = false;
    closePanel(false);
    intro.hidden = false;
    $("continue-button").hidden = !checkpoint;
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
    closePanel(false);
    motion = null;
    ride = null;
    frame.tramOffset = 0;
    selected = null;
    pointer = null;
    frame.dragging = null;
    frame.id = id;
    frame.hints = [];
    hintStep = 0;
    hintKey = "";
    scene = scenes[id];
    const [x, y] = spawn || scene.spawn;
    Object.assign(frame.player, { x, y, facing: 1, moving: false });
    frame.camera = cameraTarget();
    frame.cameraY = scene.cameraY?.(frame.flags) || 0;
    $("chapter").textContent = scene.chapter;
    $("scene-title").textContent = scene.title;
    refresh();
    if (shouldSave) save();
    scene.enter?.(api);
    refresh();
  }

  function refresh() {
    if (!scene) return;
    frame.props = scene.props(frame.flags);
    $("objective").textContent = scene.objective(frame.flags);
    const nextHint = scene.hint?.(frame.flags);
    const key = JSON.stringify(nextHint);
    if (key !== hintKey) {
      hintKey = key;
      hintStep = 0;
      frame.hints = [];
    }
    if (selected && !frame.props.some(prop => prop.id === selected && prop.draggable)) selected = null;
    const present = new Set();
    for (const prop of frame.props) {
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
      button.firstElementChild.textContent = prop.label;
      button.setAttribute("aria-label", prop.label + (prop.draggable ? "，可拖动" : ""));
      if (prop.draggable) button.setAttribute("aria-pressed", String(selected === prop.id));
      else button.removeAttribute("aria-pressed");
      button.classList.toggle("label-visible", Boolean(prop.showLabel));
      button.classList.toggle("drop-zone", Boolean(prop.drop && (selected || frame.dragging)));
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
    placeTargets();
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

  function placeTargets() {
    for (const prop of frame.props) {
      const button = buttons.get(prop.id);
      if (!button) continue;
      const riding = prop.kind === "tram" ? frame.tramOffset : 0;
      const x = prop.x - frame.camera + riding;
      const y = prop.y - frame.cameraY;
      const w = Math.max(44, prop.w || 46);
      const h = Math.max(44, prop.h || 48);
      button.hidden = x + w / 2 < 0 || x - w / 2 > WIDTH || y + h / 2 < 0 || y - h / 2 > HEIGHT;
      button.style.left = x / WIDTH * 100 + "%";
      button.style.top = y / HEIGHT * 100 + "%";
      button.style.width = w / WIDTH * 100 + "%";
      button.style.height = h / HEIGHT * 100 + "%";
    }
  }

  function perform(id) {
    if (!started || ride || !overlay.hidden) return;
    const prop = frame.props.find(item => item.id === id);
    if (!prop) return;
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
      sound();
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

  function drop(id, targetId) {
    selected = null;
    frame.dragging = null;
    const result = scene.drop?.(id, targetId, api);
    if (targetId && result !== false) sound("snap");
    refresh();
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

  targets.addEventListener("pointerdown", (event) => {
    const button = event.target.closest(".hotspot");
    if (!button || pointer || !started || ride || !overlay.hidden || event.button !== 0) return;
    const prop = frame.props.find(item => item.id === button.dataset.id);
    if (!prop || !prop.draggable && !prop.swipe) return;
    const location = point(event);
    pointer = { id: prop.id, button, pointerId: event.pointerId, start: location,
      offsetX: prop.x - location.x, offsetY: prop.y - location.y, draggable: prop.draggable };
    button.setPointerCapture?.(event.pointerId);
  });

  targets.addEventListener("pointermove", (event) => {
    if (pointer?.pointerId !== event.pointerId) return;
    const location = point(event);
    if (Math.hypot(location.x - pointer.start.x, location.y - pointer.start.y) > 8) pointer.moved = true;
    if (pointer.moved && pointer.draggable) {
      const firstMove = !frame.dragging;
      selected = pointer.id;
      frame.dragging = { id: pointer.id, x: location.x + pointer.offsetX, y: location.y + pointer.offsetY };
      if (firstMove) {
        motion = null;
        frame.player.moving = false;
        refresh();
      }
    }
  });

  targets.addEventListener("pointerup", (event) => {
    if (pointer?.pointerId !== event.pointerId) return;
    const state = pointer;
    pointer = null;
    if (!state.moved) return;
    suppressedClick = { id: state.id, until: performance.now() + 350 };
    if (state.draggable && frame.dragging) drop(state.id, hitDrop(state.id, point(event), frame.dragging));
    else perform(state.id);
  });

  targets.addEventListener("pointercancel", (event) => {
    if (pointer?.pointerId !== event.pointerId) return;
    pointer = null;
    selected = null;
    frame.dragging = null;
    refresh();
  });

  targets.addEventListener("click", (event) => {
    const button = event.target.closest(".hotspot");
    if (!button) return;
    if (suppressedClick?.id === button.dataset.id && performance.now() < suppressedClick.until && event.detail > 0) {
      suppressedClick = null;
      return;
    }
    perform(button.dataset.id);
  });

  stage.addEventListener("click", (event) => {
    if (event.target !== canvas || !started || ride || !overlay.hidden) return;
    selected = null;
    refresh();
    beginMove(point(event).x, null);
  });

  $("panel-close").addEventListener("click", () => closePanel());
  $("journal-button").addEventListener("click", () => {
    if (started && !ride && overlay.hidden) openJournal();
  });
  $("hint-button").addEventListener("click", () => {
    if (!started || ride || !overlay.hidden) return;
    const hint = scene.hint?.(frame.flags);
    if (!hint) return;
    frame.hints = hint.ids || [];
    if (hintStep++ === 0 && frame.hints.length) {
      const hintedProp = frame.props.find(prop => frame.hints.includes(prop.id));
      if (hintedProp && (hintedProp.x < frame.camera || hintedProp.x > frame.camera + WIDTH)) {
        beginMove(hintedProp.x - 85, null);
      }
      feedback("留意亮起的位置。再点一次查看这一小步。", 3700);
    } else panel({ title: "提示", text: hint.text, items: [{ label: "继续探索", run: () => closePanel() }] });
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
    if (!focusables.length) return;
    const firstButton = focusables[0];
    const lastButton = focusables[focusables.length - 1];
    if (event.shiftKey && (document.activeElement === firstButton || document.activeElement === $("panel"))) {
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
    if (started && scene) {
      if (motion) {
        const job = motion;
        job.elapsed += delta;
        const fraction = reduceMotion.matches ? 1 : Math.min(1, job.elapsed / job.duration);
        frame.player.x = job.fromX + (job.x - job.fromX) * fraction;
        frame.player.y = job.followPath ? pathY(frame.player.x) : job.fromY + (job.y - job.fromY) * fraction;
        frame.player.moving = fraction < 1;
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
      const blend = reduceMotion.matches ? 1 : Math.min(1, delta * 8);
      frame.camera += (cameraTarget() - frame.camera) * blend;
      frame.cameraY += ((scene.cameraY?.(frame.flags) || 0) - frame.cameraY) * blend;
      placeTargets();
    }
    if (scene && (started || intro.hidden)) window.Art.draw(context, scene, frame);
    requestAnimationFrame(tick);
  }

  updateSoundButton();
  $("continue-button").hidden = !checkpoint;
  requestAnimationFrame(tick);
})();

