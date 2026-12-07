(() => {
  "use strict";

  const machinePrice = 84;
  const machineMeals = 12;
  const helperWage = 6;
  const helperMeals = 6;
  const modeName = { hand: "自己洗", machine: "洗碗机", helper: "阿杏帮忙" };
  const marks = {
    plate: [[194, 238], [245, 240], [222, 270]],
    cup: [[200, 242], [238, 240], [217, 264]],
  };

  function initialize(shop, dishKind) {
    if (shop.cleanup) return false;
    shop.cleanup = { machine: false, hired: false, preference: "hand", shift: "hand",
      plate: 0, cup: 0, washed: 0, doneBy: null, draft: null };
    if (shop.phase === "open") {
      for (const order of shop.orders) {
        if (order.served && !order.takeout) add(shop, dishKind(order.recipe));
      }
    }
    return true;
  }

  function add(shop, kind) {
    shop.cleanup[kind]++;
  }

  function remaining(shop) {
    const state = shop.cleanup;
    return state ? state.plate + state.cup : 0;
  }

  function describe(shop) {
    const { plate, cup } = shop.cleanup;
    return [plate && `${plate} 个盘子`, cup && `${cup} 只杯子`].filter(Boolean).join("、");
  }

  function beginDay(shop) {
    const state = shop.cleanup;
    state.shift = state.preference;
    if (state.preference !== "helper") return "";
    if (shop.coins < helperWage) {
      state.shift = "hand";
      return "手头工钱不够。阿杏今天休息，打烊后小诺自己洗。";
    }
    shop.coins -= helperWage;
    shop.daily.expense += helperWage;
    shop.daily.wages = helperWage;
    return "阿杏今天来帮忙。打烊后她会洗好餐具。";
  }

  function closeDay(shop) {
    const state = shop.cleanup;
    if (state.shift === "helper" && remaining(shop)) {
      state.washed = remaining(shop);
      state.plate = state.cup = 0;
      state.doneBy = "helper";
    }
  }

  function nextDay(shop) {
    const state = shop.cleanup;
    state.draft = null;
    state.washed = 0;
    state.doneBy = null;
    state.shift = "hand";
  }

  function summary(shop) {
    const state = shop.cleanup;
    if (remaining(shop)) return `水槽里还有 ${describe(shop)}。收好才能开始下一天。`;
    if (!state.washed) return "";
    if (state.doneBy === "helper") return `阿杏洗好了 ${state.washed} 件餐具，已经摞进碗架。`;
    if (state.doneBy === "machine") return "洗碗机的灯灭了。干净餐具已经收好。";
    return "盘子和杯子都洗好了，在架子上晾着。";
  }

  function save(api) {
    api.save({ silent: true });
    api.refresh();
  }

  function settings(api, back) {
    const shop = api.flags.shop;
    const state = shop.cleanup;
    const ready = shop.phase === "ready";
    const debt = window.CAFE_FINANCES.owes(shop);
    const show = () => settings(api, back);
    const choose = (mode, label, description) => ({
      label, description, disabled: !ready || state.preference === mode,
      run() {
        if (!ready || shop.phase !== "ready") return;
        state.preference = mode;
        save(api);
        show();
      },
    });
    const priceLine = `${machinePrice} 枚 · 累计出餐 ${shop.totalServed}/${machineMeals} 份`;
    api.panel({
      title: "打烊收拾",
      text: ready ? "开门前选今晚的收尾方式。阿杏在开门时领工钱。"
        : "等到下一天开门前，可以再安排洗碗机和帮工。",
      stats: [
        { label: "收拾方式", value: modeName[ready ? state.preference : state.shift] },
        { label: "手头", value: `${shop.coins} 枚` },
      ],
      items: [
        choose("hand", "安排自己洗", "打烊后把盘子和杯子分批洗好"),
        state.machine ? choose("machine", "安排洗碗机", "装进去启动，机器会洗完整批") : {
          label: "买小型洗碗机",
          description: priceLine + (debt ? " · 结清欠费后可购买" : " · 买下后每次装好启动就能洗"),
          disabled: !ready || Boolean(debt) || shop.coins < machinePrice || shop.totalServed < machineMeals,
          run() {
            if (shop.phase !== "ready" || state.machine || window.CAFE_FINANCES.owes(shop) ||
                shop.coins < machinePrice || shop.totalServed < machineMeals) return;
            shop.coins -= machinePrice;
            shop.daily.expense += machinePrice;
            state.machine = true;
            state.preference = "machine";
            save(api);
            api.sound("snap");
            show();
          },
        },
        state.hired ? choose("helper", "安排阿杏帮忙", `每次开门付 ${helperWage} 枚，当天打烊她包洗`) : {
          label: "雇阿杏当帮工",
          description: `累计出餐 ${shop.totalServed}/${helperMeals} 份 · 排班日工钱 ${helperWage} 枚`,
          disabled: !ready || shop.totalServed < helperMeals,
          run() {
            if (shop.phase !== "ready" || state.hired || shop.totalServed < helperMeals) return;
            state.hired = true;
            state.preference = "helper";
            save(api);
            api.sound("snap");
            show();
          },
        },
        { label: "返回", run: back },
      ],
    });
  }

  function handSteps(draft) {
    const plate = draft.kind === "plate";
    const label = plate ? "盘子" : "杯子";
    const shape = { dish: draft.kind, amount: draft.amount };
    return [
      { ...shape, kind: "drop", title: "把餐具放进水槽", instruction: `把这批 ${draft.amount} 件餐具移到水槽里。`,
        item: "dishStack", itemLabel: label, target: "sink", targetLabel: "水槽", unwashed: true },
      { ...shape, kind: "scrub", title: "擦掉沾着的痕迹", instruction: "按住餐具滑过三个亮点。也可以按顺序点亮点。",
        target: "dishStack", targetLabel: `擦洗${label}`, scrubMarks: marks[draft.kind], count: 3, tallyLabel: "处" },
      { ...shape, kind: "pour", title: "冲掉泡沫", instruction: "按住冲水。指针到金色区时松手。",
        item: "rinseTap", target: "dishStack", actionLabel: "冲水", ideal: [.44, .71], rinse: true },
      { ...shape, kind: "drop", title: "放到碗架晾干", instruction: `把洗干净的${label}移到架子上。`,
        item: "dishStack", itemLabel: `干净的${label}`, target: "dishRack", targetLabel: "碗架" },
    ];
  }

  function machineSteps(draft) {
    const shape = { dish: "mixed", amount: draft.amount };
    return [
      { ...shape, kind: "drop", title: "把餐具装进去", instruction: "把这一叠餐具移进洗碗机。",
        item: "dishStack", itemLabel: "待洗餐具", target: "dishwasher", targetLabel: "洗碗机", unwashed: true },
      { ...shape, kind: "cycle", title: "合门启动", instruction: "按一下启动。等冲洗灯熄，机器会把这一批洗好。",
        target: "dishwasher", actionLabel: "启动洗碗机", duration: 1600 },
    ];
  }

  function wash(api, mode, back) {
    const shop = api.flags.shop;
    const state = shop.cleanup;
    if (shop.phase !== "summary" || !remaining(shop)) return;
    if (!state.draft) {
      if (mode === "machine" && !state.machine) return;
      const kind = state.plate ? "plate" : "cup";
      state.draft = {
        mode, kind, amount: mode === "machine" ? remaining(shop) : state[kind], progress: { index: 0, units: 0 },
      };
      save(api);
    }
    const draft = state.draft;
    const machine = draft.mode === "machine";
    api.workbench({
      recipeId: "cleanup", variantId: draft.mode, title: machine ? "洗碗机" : "打烊水槽", state: draft.progress,
      steps: machine ? machineSteps(draft) : handSteps(draft),
      onProgress(progress) {
        if (state.draft !== draft) return;
        draft.progress = progress;
        api.save({ silent: true });
      },
      onComplete() {
        if (shop.phase !== "summary" || state.draft !== draft) return;
        if (machine) state.plate = state.cup = 0;
        else state[draft.kind] -= draft.amount;
        state.washed += draft.amount;
        state.doneBy = draft.mode;
        state.draft = null;
        save(api);
        api.sound("brew");
        if (remaining(shop)) open(api, back);
        else back();
      },
      onLeave() {
        api.feedback("收拾到哪一步已经记下。点水槽可以接着做。");
      },
    });
  }

  function open(api, back) {
    const shop = api.flags.shop;
    const state = shop.cleanup;
    if (shop.phase !== "summary") {
      settings(api, back);
      return;
    }
    const pending = remaining(shop);
    const label = state.plate ? "这一批盘子" : "这一批杯子";
    api.panel({
      title: "打烊水槽",
      text: pending ? `还有 ${describe(shop)}。洗干净收进碗架，就能开始下一天。` :
        summary(shop) || "今天用过的餐具已经收齐了。",
      items: [
        { label: "返回营业小结", run: back },
        ...(!pending ? [] : state.draft ? [{ label: "接着洗", run: () => wash(api, state.draft?.mode, back) }] : [
          { label: "手洗" + label, primary: state.shift === "hand", run: () => wash(api, "hand", back) },
          ...(state.machine ? [{ label: "用洗碗机", primary: state.shift === "machine", run: () => wash(api, "machine", back) }] : []),
        ]),
      ],
    });
  }

  window.CAFE_CLEANUP = { initialize, add, remaining, beginDay, closeDay, nextDay, summary, settings, open };
})();
