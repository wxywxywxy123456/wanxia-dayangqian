(() => {
  "use strict";

  const WIDTH = 390;
  const HEIGHT = 480;
  const HEAT_DURATION = 3000;
  const POUR_DURATION = 2400;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let workshop = null;

  function element(tag, className, text = "") {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }

  function button(role, className, label) {
    const control = element("button", className, label);
    control.type = "button";
    control.dataset.workshopRole = role;
    return control;
  }

  function buildView(title, total) {
    const root = element("section", "workshop");
    root.id = "workshop";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "workshop-title");
    root.setAttribute("aria-describedby", "workshop-cue");

    const header = element("header", "workshop-header");
    const heading = element("h2", "workshop-title", title);
    heading.id = "workshop-title";
    heading.tabIndex = -1;
    const leave = button("leave", "workshop-leave", "回店里");
    header.append(heading, leave);

    const steps = element("div", "workshop-steps");
    const bars = element("div", "workshop-step-bars");
    bars.setAttribute("aria-hidden", "true");
    for (let i = 0; i < total; i++) bars.append(element("span", "workshop-step-bar"));
    const count = element("span", "workshop-step-count");
    steps.append(bars, count);

    const stageFrame = element("div", "workshop-stage-frame");
    const stage = element("div", "workshop-stage");
    const canvas = element("canvas", "workshop-canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    canvas.setAttribute("aria-hidden", "true");
    const ingredient = button("ingredient", "workshop-hit workshop-ingredient", "");
    const target = button("target", "workshop-hit workshop-target", "");
    const quantity = element("span", "workshop-quantity");
    quantity.hidden = true;
    stage.append(canvas, ingredient, target, quantity);
    stageFrame.append(stage);

    const footer = element("footer", "workshop-footer");
    const stepTitle = element("h3", "workshop-step-title");
    const cue = element("p", "workshop-cue");
    cue.id = "workshop-cue";

    const techniques = element("div", "workshop-techniques");
    const gauge = element("div", "workshop-gauge");
    gauge.dataset.workshopRole = "gauge";
    gauge.setAttribute("role", "meter");
    gauge.setAttribute("aria-valuemin", "0");
    gauge.setAttribute("aria-valuemax", "100");
    gauge.append(element("span", "workshop-gauge-zone"), element("span", "workshop-gauge-needle"));
    const action = button("action", "workshop-action", "");
    const manual = button("manual", "workshop-manual", "手动调节");
    manual.setAttribute("aria-pressed", "false");
    const slider = element("input", "workshop-slider");
    slider.type = "range";
    slider.min = "0";
    slider.max = "100";
    slider.step = "1";
    slider.dataset.workshopRole = "slider";
    const confirm = button("confirm", "workshop-action", "确认");
    const controls = element("div", "workshop-controls");
    controls.append(action, manual, slider, confirm);
    techniques.append(gauge, controls);

    const status = element("p", "workshop-status");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    footer.append(stepTitle, cue, techniques, status);

    root.append(header, steps, stageFrame, footer);
    return { root, heading, leave, bars, count, stage, canvas, ingredient, target, quantity,
      stepTitle, cue, techniques, gauge, action, manual, slider, confirm, status };
  }

  function placeHit(control, [x, y], height) {
    control.style.left = x / WIDTH * 100 + "%";
    control.style.top = (y + (height - HEIGHT) / 2) / height * 100 + "%";
  }

  function placeTarget(run) {
    const position = stepFor(run).spots?.[run.units]?.position || window.WorkbenchArt?.positions?.target || [220, 251];
    placeHit(run.ui.target, position, run.ui.canvas.height);
  }

  function resizeStage(run) {
    const { ui } = run;
    const { width, height } = ui.stage.getBoundingClientRect();
    if (!width || !height) return;
    const logicalHeight = Math.max(HEIGHT, Math.round(WIDTH * height / width));
    if (ui.canvas.height !== logicalHeight) ui.canvas.height = logicalHeight;
    const positions = window.WorkbenchArt?.positions;
    placeHit(ui.ingredient, positions?.source || [92, 355], logicalHeight);
    placeTarget(run);
  }

  function setSelection(run, selected) {
    run.selected = selected;
    run.ui.ingredient.setAttribute("aria-pressed", String(selected));
    run.ui.target.classList.toggle("is-ready", selected);
  }

  function announce(run, message, kind = "") {
    run.ui.status.textContent = message;
    run.ui.status.dataset.kind = kind;
    run.status = kind || null;
  }

  function stepFor(run) {
    return run.options.steps[run.index];
  }

  function limitFor(step) {
    return step.segments?.length || step.count || 1;
  }

  function goldRange(run) {
    const step = stepFor(run);
    return step.segments?.[run.units]?.ideal || step.ideal || [.45, .7];
  }

  function levelBeforePour(run) {
    const previous = stepFor(run).segments?.[run.units - 1]?.ideal;
    return previous ? (previous[0] + previous[1]) / 2 : 0;
  }

  function resetGauge(run) {
    const level = levelBeforePour(run);
    const percent = String(Math.round(level * 100));
    run.ui.slider.min = percent;
    run.ui.slider.value = percent;
    updateGauge(run, level);
  }

  function readingAt(run, time) {
    const step = stepFor(run);
    const duration = step.duration || (step.kind === "heat" ? HEAT_DURATION : POUR_DURATION);
    const elapsed = Math.max(0, time - run.running.start) / duration;
    return step.kind === "rhythm" ? elapsed % 1 : levelBeforePour(run) + elapsed;
  }

  function persistProgress(run) {
    const state = { index: run.index, units: run.units };
    if (run.care) state.care = { ...run.care };
    run.options.onProgress?.(state);
  }

  function updateGauge(run, value) {
    run.value = Math.min(1, Math.max(0, value));
    const { gauge } = run.ui;
    const percent = Math.round(run.value * 100);
    gauge.dataset.value = run.value.toFixed(3);
    gauge.style.setProperty("--reading", percent + "%");
    if (gauge.getAttribute("aria-valuenow") !== String(percent)) {
      gauge.setAttribute("aria-valuenow", String(percent));
    }
    const [low, high] = goldRange(run);
    gauge.classList.toggle("is-in-zone", run.value >= low && run.value <= high);
  }

  function renderStep(run) {
    const { ui, index, units } = run;
    const step = stepFor(run);
    const rhythm = step.kind === "rhythm";
    const precise = step.kind === "heat" || step.kind === "pour" || rhythm;
    const dropping = step.kind === "drop";
    const scrubbing = step.kind === "scrub";
    const cycle = step.kind === "cycle";
    const count = limitFor(step);
    const spot = step.spots?.[units];
    const segment = step.segments?.[units];
    const label = cycle ? "冲洗进度" : step.rinse ? "冲洗水量" :
      rhythm ? "节拍" : step.kind === "heat" ? "火候" : step.target === "planter" ? "浇水量" : "杯内刻度";

    ui.root.dataset.index = String(index);
    ui.root.dataset.kind = step.kind;
    ui.root.dataset.units = String(units);
    ui.count.textContent = (index + 1) + "/" + run.options.steps.length;
    [...ui.bars.children].forEach((bar, i) => {
      bar.classList.toggle("is-done", i < index);
      bar.classList.toggle("is-current", i === index);
    });
    ui.stepTitle.textContent = step.title;
    ui.cue.textContent = segment?.instruction || step.instruction;
    ui.ingredient.hidden = !dropping;
    ui.target.hidden = !dropping && !scrubbing;
    ui.ingredient.textContent = step.itemLabel || "食材";
    ui.target.textContent = spot || scrubbing ? "" : step.targetLabel || "器具";
    ui.ingredient.setAttribute("aria-label", "拿起" + ui.ingredient.textContent);
    ui.target.setAttribute("aria-label", scrubbing ? step.targetLabel + `，第 ${units + 1} 处` :
      spot ? "摆到" + spot.label : "放入" + ui.target.textContent);
    ui.target.classList.toggle("is-placement", Boolean(spot));
    ui.target.classList.toggle("is-scrub", scrubbing);
    placeTarget(run);
    ui.quantity.hidden = count <= 1;
    ui.quantity.textContent = segment ? "第 " + (units + 1) + " / " + count + " 段"
      : units + " / " + count + (step.tallyLabel ? " " + step.tallyLabel : "");
    ui.quantity.setAttribute("aria-label", "已完成 " + units + " 次，共 " + count + " 次");

    ui.techniques.hidden = dropping || scrubbing;
    ui.gauge.hidden = !precise && !cycle;
    ui.action.hidden = run.manual;
    ui.manual.hidden = !precise;
    ui.slider.hidden = !run.manual;
    ui.confirm.hidden = !run.manual;
    ui.slider.setAttribute("aria-label", label);
    ui.gauge.setAttribute("aria-label", label);
    ui.manual.setAttribute("aria-pressed", String(run.manual));
    ui.manual.textContent = run.manual ? "回到动作操作" : "手动调节";
    ui.gauge.classList.toggle("is-ranked", Boolean(step.ranked));
    ui.gauge.classList.toggle("is-cycle", cycle);
    if (precise) {
      const [low, high] = goldRange(run);
      ui.gauge.style.setProperty("--ideal-start", low * 100 + "%");
      ui.gauge.style.setProperty("--ideal-width", (high - low) * 100 + "%");
      ui.confirm.textContent = rhythm ? "确认节拍" : step.kind === "heat" ? "确认火候" : "确认用量";
    }
    ui.action.disabled = cycle && Boolean(run.running);
    ui.action.textContent = cycle ? (run.running ? "正在冲洗" : step.actionLabel) :
      step.kind === "tap" ? step.actionLabel || "动手制作" :
      rhythm ? (run.running ? step.actionLabel : "开始找节拍") :
      step.kind === "heat" ? (run.running ? step.actionLabel || "停火" : step.target === "toaster" ? "开始烘烤" : "开始加热") :
      run.running ? "松手收住" : "按住" + (step.actionLabel || "倒入");
    ui.action.classList.toggle("is-held", Boolean(run.running));
  }

  function accept(run, sound) {
    run.running = null;
    run.drag = null;
    run.ui.target.classList.remove("is-aimed");
    setSelection(run, false);
    announce(run, "");
    run.successUntil = performance.now() + 380;
    run.options.sound?.(sound);

    const step = stepFor(run);
    if (run.units + 1 < limitFor(step)) {
      run.units++;
      if (step.kind === "rhythm" && !run.manual) run.running = { start: performance.now(), pointerId: null };
      resetGauge(run);
      persistProgress(run);
      renderStep(run);
      if (step.segments) announce(run, "第一段的用量已记下。", "success");
      return;
    }
    if (run.index + 1 === run.options.steps.length) {
      close();
      run.options.onComplete?.({ careful: Boolean(run.care && run.care.centered >= 2 && run.care.missed === 0) });
      return;
    }
    run.scrubPointer = null;
    run.sponge = null;
    run.index++;
    run.units = 0;
    run.manual = false;
    resetGauge(run);
    announce(run, "");
    persistProgress(run);
    renderStep(run);
    if (run.ui.root.contains(document.activeElement) && document.activeElement.hidden) {
      focusStep(run);
    }
  }

  function inTarget(run, clientX, clientY) {
    const { left, right, top, bottom } = run.ui.target.getBoundingClientRect();
    const margin = stepFor(run).spots ? 3 : 7;
    return clientX >= left - margin && clientX <= right + margin && clientY >= top - margin && clientY <= bottom + margin;
  }

  function dragPosition(run, event) {
    const box = run.ui.stage.getBoundingClientRect();
    const height = run.ui.canvas.height;
    return { x: (event.clientX - box.left) / box.width * WIDTH,
      y: (event.clientY - box.top) / box.height * height - (height - HEIGHT) / 2 };
  }

  function scrubAt(run, event) {
    const step = stepFor(run);
    const mark = step.scrubMarks?.[run.units];
    if (!mark) return;
    const point = dragPosition(run, event);
    run.sponge = point;
    if (Math.hypot(point.x - mark[0], point.y - mark[1]) <= 20) accept(run, "tap");
  }

  function inputTime(event) {
    const now = performance.now();
    return event?.timeStamp > 0 && event.timeStamp <= now ? event.timeStamp : now;
  }

  function verifyReading(run, event) {
    const step = stepFor(run);
    const [low, high] = goldRange(run);
    let sample = run.value;
    if (run.running) {
      const timestamp = inputTime(event);
      const current = readingAt(run, timestamp);
      const stillShowingGold = timestamp - run.lastGaugeFrame <= 200 && sample >= low && sample <= high;
      // Let a recent frame count if the player acted on gold that was still on screen.
      if (!stillShowingGold || current >= low && current <= high) sample = current;
      updateGauge(run, sample);
    }
    const fit = sample >= low && sample <= high;
    if (step.ranked) {
      if (!fit) {
        run.care.missed++;
        persistProgress(run);
      } else if (!run.manual && Math.abs(sample - (low + high) / 2) <= (high - low) * .26) {
        run.care.centered++;
      }
    }
    if (fit) {
      accept(run, "brew");
      return;
    }
    if (step.kind !== "rhythm") run.running = null;
    if (step.segments && !run.manual) resetGauge(run);
    const short = sample < low;
    const remark = step.kind === "rhythm" ? (short ? "还早了一点，等金色区亮起来。" : "这拍过去了，等下一次金光。") :
      step.kind === "heat" ? (short ? "火候还差一点，再试一回。" : "火候过了，等它缓一缓再试。") :
      step.rinse ? (short ? "还有泡沫。冲到亮色区再松手。" : "水花溅到碗外了。关水再试一次。") :
      step.target === "planter" ? (short ? "土还没湿透。浇到亮色刻度再松手。" : "水漫到了盆沿。等它渗下去，再试一回。") :
        (short ? "还差一点，倒到亮色刻度再松手。" : "超过刻度了，再试一次。");
    announce(run, remark, "retry");
    renderStep(run);
  }

  function startReading(run, pointerId = null, event) {
    run.running = { start: inputTime(event), pointerId };
    resetGauge(run);
    announce(run, "");
    renderStep(run);
  }

  function focusStep(run) {
    const kind = stepFor(run).kind;
    const control = kind === "drop" ? run.ui.ingredient : kind === "scrub" ? run.ui.target : run.ui.action;
    control.focus({ preventScroll: true });
  }

  function inputEvents(run) {
    const { ui } = run;
    const selectIngredient = () => {
      setSelection(run, !run.selected);
      const spot = stepFor(run).spots?.[run.units];
      announce(run, run.selected ? (spot ? "点亮着的" + spot.label + "。" : "点一下器具放进去。") : "");
    };
    ui.leave.addEventListener("click", () => {
      close();
      run.options.onLeave?.();
    });

    ui.ingredient.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || run.pointer) return;
      run.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      ui.ingredient.setPointerCapture?.(event.pointerId);
    });
    ui.ingredient.addEventListener("pointermove", (event) => {
      const pointer = run.pointer;
      if (pointer?.id !== event.pointerId) return;
      if (!run.drag && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 6) return;
      run.drag = dragPosition(run, event);
      run.drag.aimed = inTarget(run, event.clientX, event.clientY);
      ui.target.classList.toggle("is-aimed", run.drag.aimed);
    });
    ui.ingredient.addEventListener("pointerup", (event) => {
      if (run.pointer?.id !== event.pointerId) return;
      run.pointer = null;
      if (!run.drag) {
        selectIngredient();
        return;
      }
      run.drag = null;
      ui.target.classList.remove("is-aimed");
      if (inTarget(run, event.clientX, event.clientY)) {
        accept(run, "snap");
      } else if (stepFor(run).spots) {
        run.care.missed++;
        persistProgress(run);
        announce(run, "那一角还没亮。把草莓移到亮着的位置。", "retry");
      } else announce(run, "还没碰到器具，把食材挪近一点。", "retry");
    });
    ui.ingredient.addEventListener("pointercancel", () => {
      run.pointer = null;
      run.drag = null;
      ui.target.classList.remove("is-aimed");
    });
    ui.ingredient.addEventListener("click", (event) => {
      if (event.detail === 0) selectIngredient();
    });
    ui.target.addEventListener("pointerdown", (event) => {
      if (stepFor(run).kind !== "scrub" || event.button !== 0 || run.scrubPointer != null) return;
      event.preventDefault();
      run.scrubPointer = event.pointerId;
      ui.target.setPointerCapture?.(event.pointerId);
      scrubAt(run, event);
    });
    ui.target.addEventListener("pointermove", (event) => {
      if (run.scrubPointer === event.pointerId) scrubAt(run, event);
    });
    const releaseSponge = (event) => {
      if (run.scrubPointer !== event.pointerId) return;
      run.scrubPointer = null;
      run.sponge = null;
    };
    ui.target.addEventListener("pointerup", releaseSponge);
    ui.target.addEventListener("pointercancel", releaseSponge);
    ui.target.addEventListener("lostpointercapture", releaseSponge);
    ui.target.addEventListener("click", (event) => {
      if (stepFor(run).kind === "scrub") {
        if (event.detail === 0) accept(run, "tap");
        return;
      }
      if (stepFor(run).kind !== "drop") return;
      if (run.selected) accept(run, "snap");
      else announce(run, "先点食材，或直接拖到这里。");
    });

    ui.action.addEventListener("click", (event) => {
      if (event.detail && run.skipPointerClick) {
        run.skipPointerClick = false;
        return;
      }
      const step = stepFor(run);
      if (step.kind === "tap") {
        announce(run, "");
        accept(run, "tap");
      } else if (step.kind === "cycle") {
        if (!run.running) startReading(run, null, event);
      } else if (step.kind === "heat" || step.kind === "rhythm" || (step.kind === "pour" && event.detail === 0)) {
        if (run.running) verifyReading(run, event);
        else startReading(run, null, event);
      }
    });
    ui.action.addEventListener("pointerdown", (event) => {
      run.skipPointerClick = false;
      if (event.button !== 0) return;
      const step = stepFor(run);
      if (step.kind === "rhythm") {
        run.skipPointerClick = true;
        if (run.running) verifyReading(run, event);
        else startReading(run, null, event);
        return;
      }
      if (step.kind !== "pour" || run.running) return;
      run.skipPointerClick = true;
      event.preventDefault();
      ui.action.setPointerCapture?.(event.pointerId);
      startReading(run, event.pointerId, event);
    });
    ui.action.addEventListener("pointerup", (event) => {
      if (run.running?.pointerId === event.pointerId) verifyReading(run, event);
    });
    ui.action.addEventListener("pointercancel", (event) => {
      if (run.running?.pointerId !== event.pointerId) return;
      run.running = null;
      resetGauge(run);
      renderStep(run);
    });

    ui.manual.addEventListener("click", () => {
      run.running = null;
      run.manual = !run.manual;
      resetGauge(run);
      announce(run, run.manual ? "把滑块移进亮色区间。" : "");
      renderStep(run);
      (run.manual ? ui.slider : ui.action).focus({ preventScroll: true });
    });
    ui.slider.addEventListener("input", () => updateGauge(run, Number(ui.slider.value) / 100));
    ui.confirm.addEventListener("click", () => verifyReading(run));
  }

  function keepFocus(run, event) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      run.ui.leave.click();
      return;
    }
    if (event.key !== "Tab") return;
    const controls = [...run.ui.root.querySelectorAll("button:not([hidden]), input:not([hidden])")]
      .filter(node => !node.closest("[hidden]"));
    const current = controls.indexOf(document.activeElement);
    if (current < 0 || (event.shiftKey ? current === 0 : current === controls.length - 1)) {
      event.preventDefault();
      controls[event.shiftKey ? controls.length - 1 : 0]?.focus();
    }
  }

  function paint(run, time) {
    if (workshop !== run) return;
    const step = stepFor(run);
    if (run.running) {
      const lit = run.ui.gauge.classList.contains("is-in-zone");
      updateGauge(run, readingAt(run, time));
      run.lastGaugeFrame = time;
      if (!lit && step.kind === "rhythm" && run.ui.gauge.classList.contains("is-in-zone")) run.options.sound?.("chime");
      if (step.kind === "cycle" && run.value >= 1) {
        accept(run, "snap");
        return;
      }
    }
    const frame = { step, steps: run.options.steps, recipeId: run.options.recipeId,
      variantId: run.options.variantId, progress: run.value, units: run.units, index: run.index,
      total: run.options.steps.length, holding: Boolean(run.running), time: time / 1000,
      inZone: run.ui.gauge.classList.contains("is-in-zone"),
      drag: run.drag, sponge: run.sponge, selected: run.selected, targeted: Boolean(run.drag?.aimed),
      reduced: motion.matches, status: run.status || (time < run.successUntil ? "success" : null) };
    if (window.WorkbenchArt) {
      window.WorkbenchArt.draw(run.context, frame);
    } else {
      run.context.fillStyle = "#342137";
      const height = run.ui.canvas.height;
      run.context.fillRect(0, 0, WIDTH, height);
      run.context.fillStyle = "#875542";
      const benchTop = 208 + (height - HEIGHT) / 2;
      run.context.fillRect(0, benchTop, WIDTH, height - benchTop);
    }
    run.animation = requestAnimationFrame((next) => paint(run, next));
  }

  function close() {
    if (!workshop) return;
    const run = workshop;
    workshop = null;
    cancelAnimationFrame(run.animation);
    run.observer?.disconnect();
    window.removeEventListener("resize", run.resize);
    document.removeEventListener("keydown", run.keydown);
    document.removeEventListener("visibilitychange", run.visibility);
    run.ui.root.remove();
    for (const [node, inert] of run.siblings) node.inert = inert;
    if (run.previouslyFocused?.isConnected && !run.previouslyFocused.closest("[hidden]")) {
      run.previouslyFocused.focus({ preventScroll: true });
    }
  }

  function open(options) {
    if (!options.steps?.length) return;
    close();
    const host = document.getElementById("game");
    const ui = buildView(options.title, options.steps.length);
    const index = Math.max(0, Math.min(options.steps.length - 1, Math.floor(options.state?.index) || 0));
    const units = Math.max(0, Math.min(limitFor(options.steps[index]) - 1, Math.floor(options.state?.units) || 0));
    const siblings = [...host.children].map(node => [node, node.inert]);
    const run = { options, ui, index, units, siblings,
      context: ui.canvas.getContext("2d"), previouslyFocused: document.activeElement,
      value: 0, selected: false, manual: false, running: null, successUntil: 0 };
    if (options.steps.some(step => step.ranked)) {
      run.care = { centered: options.state?.care?.centered || 0, missed: options.state?.care?.missed || 0 };
    }
    workshop = run;
    host.append(ui.root);
    for (const [node] of siblings) node.inert = true;
    run.context.imageSmoothingEnabled = false;
    inputEvents(run);
    run.keydown = (event) => keepFocus(run, event);
    document.addEventListener("keydown", run.keydown);
    run.visibility = () => {
      if (!document.hidden || !run.running) return;
      run.running = null;
      resetGauge(run);
      renderStep(run);
    };
    document.addEventListener("visibilitychange", run.visibility);
    resetGauge(run);
    renderStep(run);
    run.resize = () => resizeStage(run);
    run.resize();
    if (window.ResizeObserver) {
      run.observer = new ResizeObserver(run.resize);
      run.observer.observe(ui.stage);
    } else window.addEventListener("resize", run.resize);
    ui.heading.focus({ preventScroll: true });
    paint(run, performance.now());
  }

  window.WORKSHOP = { open, close, get active() { return Boolean(workshop); } };
})();
