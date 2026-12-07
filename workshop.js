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

  function resizeStage(run) {
    const { ui } = run;
    const { width, height } = ui.stage.getBoundingClientRect();
    if (!width || !height) return;
    const logicalHeight = Math.max(HEIGHT, Math.round(WIDTH * height / width));
    if (ui.canvas.height !== logicalHeight) ui.canvas.height = logicalHeight;
    const positions = window.WorkbenchArt?.positions;
    placeHit(ui.ingredient, positions?.source || [92, 355], logicalHeight);
    placeHit(ui.target, positions?.target || [220, 251], logicalHeight);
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
    return step.count || 1;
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
    const [low, high] = stepFor(run).ideal || [.45, .7];
    gauge.classList.toggle("is-in-zone", run.value >= low && run.value <= high);
  }

  function renderStep(run) {
    const { ui, index, units } = run;
    const step = stepFor(run);
    const precise = step.kind === "heat" || step.kind === "pour";
    const dropping = step.kind === "drop";
    const count = limitFor(step);
    const label = step.kind === "heat" ? "火候" : step.target === "planter" ? "浇水量" : "杯内刻度";

    ui.root.dataset.index = String(index);
    ui.root.dataset.kind = step.kind;
    ui.root.dataset.units = String(units);
    ui.count.textContent = (index + 1) + "/" + run.options.steps.length;
    [...ui.bars.children].forEach((bar, i) => {
      bar.classList.toggle("is-done", i < index);
      bar.classList.toggle("is-current", i === index);
    });
    ui.stepTitle.textContent = step.title;
    ui.cue.textContent = step.instruction;
    ui.ingredient.hidden = !dropping;
    ui.target.hidden = !dropping;
    ui.ingredient.textContent = step.itemLabel || "食材";
    ui.target.textContent = step.targetLabel || "器具";
    ui.ingredient.setAttribute("aria-label", "拿起" + ui.ingredient.textContent);
    ui.target.setAttribute("aria-label", "放入" + ui.target.textContent);
    ui.quantity.hidden = count <= 1;
    ui.quantity.textContent = units + " / " + count + (step.tallyLabel ? " " + step.tallyLabel : "");
    ui.quantity.setAttribute("aria-label", "已完成 " + units + " 次，共 " + count + " 次");

    ui.techniques.hidden = dropping;
    ui.gauge.hidden = !precise;
    ui.action.hidden = run.manual;
    ui.manual.hidden = !precise;
    ui.slider.hidden = !run.manual;
    ui.confirm.hidden = !run.manual;
    ui.slider.setAttribute("aria-label", label);
    ui.gauge.setAttribute("aria-label", label);
    ui.manual.setAttribute("aria-pressed", String(run.manual));
    ui.manual.textContent = run.manual ? "回到动作操作" : "手动调节";
    if (precise) {
      const [low, high] = step.ideal || [.45, .7];
      ui.gauge.style.setProperty("--ideal-start", low * 100 + "%");
      ui.gauge.style.setProperty("--ideal-width", (high - low) * 100 + "%");
      ui.confirm.textContent = step.kind === "heat" ? "确认火候" : "确认用量";
    }
    ui.action.textContent = step.kind === "tap" ? step.actionLabel || "动手制作" :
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
      run.options.onProgress?.({ index: run.index, units: run.units });
      renderStep(run);
      return;
    }
    if (run.index + 1 === run.options.steps.length) {
      close();
      run.options.onComplete?.();
      return;
    }
    run.index++;
    run.units = 0;
    run.manual = false;
    updateGauge(run, 0);
    announce(run, "");
    run.options.onProgress?.({ index: run.index, units: 0 });
    renderStep(run);
    if (run.ui.root.contains(document.activeElement) && document.activeElement.hidden) {
      focusStep(run);
    }
  }

  function inTarget(run, clientX, clientY) {
    const { left, right, top, bottom } = run.ui.target.getBoundingClientRect();
    return clientX >= left - 7 && clientX <= right + 7 && clientY >= top - 7 && clientY <= bottom + 7;
  }

  function dragPosition(run, event) {
    const box = run.ui.stage.getBoundingClientRect();
    const height = run.ui.canvas.height;
    return { x: (event.clientX - box.left) / box.width * WIDTH,
      y: (event.clientY - box.top) / box.height * height - (height - HEIGHT) / 2 };
  }

  function verifyReading(run) {
    const step = stepFor(run);
    const [low, high] = step.ideal || [.45, .7];
    run.running = null;
    if (run.value >= low && run.value <= high) {
      accept(run, "brew");
      return;
    }
    const short = run.value < low;
    const remark = step.kind === "heat" ? (short ? "火候还差一点，再试一回。" : "火候过了，等它缓一缓再试。") :
      step.target === "planter" ? (short ? "土还没湿透。浇到亮色刻度再松手。" : "水漫到了盆沿。等它渗下去，再试一回。") :
        (short ? "还差一点，倒到亮色刻度再松手。" : "超过刻度了，再试一次。");
    announce(run, remark, "retry");
    renderStep(run);
  }

  function startReading(run, pointerId = null) {
    run.running = { start: performance.now(), pointerId };
    updateGauge(run, 0);
    announce(run, "");
    renderStep(run);
  }

  function focusStep(run) {
    const control = stepFor(run).kind === "drop" ? run.ui.ingredient : run.ui.action;
    control.focus({ preventScroll: true });
  }

  function inputEvents(run) {
    const { ui } = run;
    const selectIngredient = () => {
      setSelection(run, !run.selected);
      announce(run, run.selected ? "点一下器具放进去。" : "");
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
      if (inTarget(run, event.clientX, event.clientY)) accept(run, "snap");
      else announce(run, "还没碰到器具，把食材挪近一点。", "retry");
    });
    ui.ingredient.addEventListener("pointercancel", () => {
      run.pointer = null;
      run.drag = null;
      ui.target.classList.remove("is-aimed");
    });
    ui.ingredient.addEventListener("click", (event) => {
      if (event.detail === 0) selectIngredient();
    });
    ui.target.addEventListener("click", () => {
      if (run.selected) accept(run, "snap");
      else announce(run, "先点食材，或直接拖到这里。");
    });

    ui.action.addEventListener("click", (event) => {
      const step = stepFor(run);
      if (step.kind === "tap") {
        announce(run, "");
        accept(run, "tap");
      } else if (step.kind === "heat" || (step.kind === "pour" && event.detail === 0)) {
        if (run.running) verifyReading(run);
        else startReading(run);
      }
    });
    ui.action.addEventListener("pointerdown", (event) => {
      if (stepFor(run).kind !== "pour" || event.button !== 0 || run.running) return;
      event.preventDefault();
      ui.action.setPointerCapture?.(event.pointerId);
      startReading(run, event.pointerId);
    });
    ui.action.addEventListener("pointerup", (event) => {
      if (run.running?.pointerId === event.pointerId) verifyReading(run);
    });
    ui.action.addEventListener("pointercancel", (event) => {
      if (run.running?.pointerId !== event.pointerId) return;
      run.running = null;
      updateGauge(run, 0);
      renderStep(run);
    });

    ui.manual.addEventListener("click", () => {
      run.running = null;
      run.manual = !run.manual;
      ui.slider.value = "0";
      updateGauge(run, 0);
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
      const duration = step.kind === "heat" ? HEAT_DURATION : POUR_DURATION;
      updateGauge(run, (time - run.running.start) / duration);
    }
    const frame = { step, steps: run.options.steps, recipeId: run.options.recipeId,
      variantId: run.options.variantId, progress: run.value, units: run.units, index: run.index,
      total: run.options.steps.length, holding: Boolean(run.running), time: time / 1000,
      drag: run.drag, selected: run.selected, targeted: Boolean(run.drag?.aimed),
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
      updateGauge(run, 0);
      renderStep(run);
    };
    document.addEventListener("visibilitychange", run.visibility);
    updateGauge(run, 0);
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
