(() => {
  "use strict";

  const crops = {
    mint: {
      name: "薄荷", seed: "薄荷种子", seedItem: "mintSeed", harvestItem: "mintSprig",
      ingredient: "鲜薄荷", recipe: "mintTea", drink: "窗台薄荷茶", days: 1, yield: 2, price: 3,
    },
    chamomile: {
      name: "洋甘菊", seed: "洋甘菊种子", seedItem: "chamomileSeed", harvestItem: "chamomileBloom",
      ingredient: "洋甘菊花", recipe: "chamomileTea", drink: "洋甘菊蜜茶", days: 2, yield: 3, price: 4,
    },
    osmanthus: {
      name: "桂花", seed: "桂花种子", seedItem: "osmanthusSeed", harvestItem: "osmanthusBloom",
      ingredient: "桂花", recipe: "osmanthusTea", drink: "桂花蜜露", days: 3, yield: 3, price: 6, unlock: 3,
    },
  };
  const potNames = ["左花盆", "右花盆", "中花盆"];
  const level = shop => shop.upgrades?.levels.garden || 0;

  function unlocked(shop) {
    return Object.entries(crops).filter(([, crop]) => level(shop) >= (crop.unlock || 0));
  }

  function initialize(shop) {
    let changed = false;
    if (!shop.garden) {
      shop.garden = { pots: [null, null], starter: { mint: true, chamomile: true }, draft: null };
      changed = true;
    }
    if (level(shop) && shop.garden.pots.length === 2) {
      shop.garden.pots.push(null);
      changed = true;
    }
    if (level(shop) >= 3 && shop.garden.starter.osmanthus == null) {
      shop.garden.starter.osmanthus = true;
      changed = true;
    }
    for (const key of Object.keys(crops)) {
      if (shop.stock[key] == null) {
        shop.stock[key] = 0;
        changed = true;
      }
    }
    return changed;
  }

  function save(api) {
    api.refresh();
    api.save({ silent: true });
  }

  function watered(pot, day) {
    return Boolean(pot && pot.wateredDay <= day && (pot.moistUntil ?? pot.wateredDay) >= day);
  }

  function water(pot, shop) {
    pot.wateredDay = shop.day;
    if (level(shop) >= 2) pot.moistUntil = shop.day + 1;
  }

  function dailyGrowth(shop) {
    let ripe = 0;
    for (const pot of shop.garden.pots) {
      if (!pot) continue;
      const required = crops[pot.crop].days;
      if (!watered(pot, shop.day) || pot.growth >= required) continue;
      pot.growth++;
      if (pot.growth === required) ripe++;
    }
    return ripe;
  }

  function seedPrice(shop, crop) {
    return shop.garden.starter[crop] ? 0 : crops[crop].price;
  }

  function describe(shop, slot) {
    const pot = shop.garden?.pots[slot];
    if (!pot) return "空盆，土已经松好";
    const crop = crops[pot.crop];
    if (pot.growth >= crop.days) return crop.name + "可以采了";
    const phase = pot.growth ? "已经冒出嫩叶" : "种子刚入土";
    return crop.name + " · " + phase + (watered(pot, shop.day) ? " · 土还湿润" : " · 土有点干");
  }

  function props(shop) {
    if (!shop.garden) return [];
    const expanded = shop.garden.pots.length === 3;
    const positions = expanded ? [269, 357, 313] : [274, 349];
    return shop.garden.pots.map((pot, slot) => ({
      id: "shopPot" + slot, kind: "gardenPot", label: potNames[slot] + " · " + describe(shop, slot),
      x: positions[slot], y: 368, w: expanded ? 44 : 48, h: 43, remote: true,
      plant: pot?.crop, growth: pot?.growth ?? 0, mature: Boolean(pot && pot.growth >= crops[pot.crop].days),
      watered: watered(pot, shop.day),
    }));
  }

  function readyToHarvest(shop, slot) {
    const pot = shop.garden?.pots[slot];
    return Boolean(pot && pot.growth >= crops[pot.crop].days);
  }

  function harvestSlot(shop) {
    return shop.garden?.pots.findIndex((_, slot) => readyToHarvest(shop, slot)) ?? -1;
  }

  function open(api) {
    const shop = api.flags.shop;
    const slots = shop.garden.pots.length === 3 ? [0, 2, 1] : [0, 1];
    api.panel({
      title: "窗台花盆",
      text: [
        "浇过水的花盆过一夜会长一点。薄荷一夜就能摘，洋甘菊要等两个夜晚。",
        level(shop) >= 2 ? "蓄水壶能一次润两夜的土。" : "",
        level(shop) >= 3 ? "桂花要等三个夜晚。开花后可以做一壶桂花蜜露。" : "",
      ].filter(Boolean).join("\n"),
      stats: unlocked(shop).map(([id, crop]) => ({ label: crop.ingredient, value: shop.stock[id] })),
      items: slots.map(slot => ({ label: potNames[slot], description: describe(shop, slot), run: () => inspect(api, slot) })),
    });
  }

  function inspect(api, slot) {
    const shop = api.flags.shop;
    const { pots, draft } = shop.garden;
    if (draft) {
      const name = crops[draft.crop].name;
      const action = { plant: "播种", water: "浇水", harvest: "采收" }[draft.action];
      const reminder = draft.action === "plant" && shop.phase === "summary" ? "开始下一天后就能接着播种。" :
        draft.action === "plant" && shop.coins < seedPrice(shop, draft.crop) ? "凑齐种子钱后就可以接着播种。" : "工具还放在窗台上。";
      api.panel({
        title: potNames[draft.slot] + " · " + name,
        text: "上次的" + action + "进度记在这里。" + reminder,
        items: [
          { label: "收起工具", run() {
            shop.garden.draft = null;
            save(api);
            inspect(api, slot);
          } },
          { label: "接着" + action, disabled: !canTend(shop, draft), run: () => tend(api, draft) },
        ],
      });
      return;
    }

    const pot = pots[slot];
    if (!pot) {
      api.panel({
        title: potNames[slot] + " · 播种",
        text: shop.phase === "summary" ? "今晚先把土松好。明早开门前，可以来选要种的种子。" :
          "在窗下挑一袋种子。在土面按一个小窝，再添一点水。",
        items: unlocked(shop).map(([crop, spec]) => {
          const price = seedPrice(shop, crop);
          return {
            label: "种" + spec.name,
            description: (price ? price + " 枚金币" : "第一袋种子免费") + " · " +
              spec.days + " 夜可收 " + spec.yield + " 份",
            disabled: shop.phase === "summary" || shop.coins < price,
            run: () => tend(api, { slot, crop, action: "plant", state: { index: 0, units: 0 } }),
          };
        }),
      });
      return;
    }

    const crop = crops[pot.crop];
    const ripe = readyToHarvest(shop, slot);
    const moist = watered(pot, shop.day);
    const action = ripe ? "harvest" : "water";
    const item = { slot, crop: pot.crop, action, state: { index: 0, units: 0 } };
    api.panel({
      title: potNames[slot] + " · " + crop.name,
      text: ripe ? "窗前一晒，连风里都有了香气。采下 " + crop.yield + " 份" + crop.ingredient + "，就能做" + crop.drink + "。"
        : moist ? "潮气已经润进土里。明早翻开营业牌前，再来看看它。" : "土面颜色变浅了。把水细细地浇进土，不必灌满。",
      stats: [{ label: "长成进度", value: pot.growth + " / " + crop.days + " 夜" }],
      items: [
        { label: "回窗台", run: () => open(api) },
        ...(ripe || !moist ? [{ label: ripe ? "采收" : "浇一点水", run: () => tend(api, item) }] : []),
      ],
    });
  }

  function canTend(shop, { crop, slot, action }) {
    const pot = shop.garden.pots[slot];
    if (action === "plant") return !pot && shop.phase !== "summary" && level(shop) >= (crops[crop].unlock || 0) && shop.coins >= seedPrice(shop, crop);
    if (pot?.crop !== crop) return false;
    const ripe = readyToHarvest(shop, slot);
    return action === "harvest" ? ripe : !ripe && !watered(pot, shop.day);
  }

  function stepsFor({ crop, action }, pot) {
    const spec = crops[crop];
    const growth = pot ? pot.growth / spec.days : 0;
    const water = {
      kind: "pour", title: "把土慢慢浇湿", instruction: "按住浇水，水滴落到亮色刻度时松手。",
      item: "wateringCan", itemLabel: "小水壶", target: "planter", targetLabel: "花盆", actionLabel: "浇水",
      ideal: [.40, .67], crop, growth,
    };
    if (action === "harvest") return [{
      kind: "drop", title: "收进小篮", instruction: "把长好的" + spec.name + "放进小篮。",
      item: spec.harvestItem, itemLabel: spec.ingredient, target: "herbBasket", targetLabel: "收成篮", crop,
    }];
    if (action === "water") return [water];
    return [
      { kind: "tap", title: "按出一个种窝", instruction: "用木把在土上按两下，给种子留个浅窝。",
        item: "soilStamp", itemLabel: "木把", target: "planter", targetLabel: "花盆", count: 2,
        actionLabel: "轻按松土", tallyLabel: "下", crop, bare: true },
      { kind: "drop", title: "把种子放进去", instruction: "把种子放在土窝里。",
        item: spec.seedItem, itemLabel: spec.seed, target: "planter", targetLabel: "花盆", crop, bare: true },
      water,
    ];
  }

  function tend(api, draft) {
    const shop = api.flags.shop;
    if (!canTend(shop, draft)) {
      inspect(api, draft.slot);
      return;
    }
    shop.garden.draft = draft;
    save(api);
    const { slot, crop, action } = draft;
    const spec = crops[crop];
    api.workbench({
      recipeId: "garden", variantId: action, title: potNames[slot] + " · " + spec.name,
      steps: stepsFor(draft, shop.garden.pots[slot]).map(step => ({ ...step, weather: shop.weather })), state: draft.state,
      onProgress(state) {
        if (shop.garden.draft !== draft) return;
        draft.state = state;
        api.save({ silent: true });
      },
      onComplete() {
        if (shop.garden.draft !== draft || !canTend(shop, draft)) return;
        shop.garden.draft = null;
        let feedback;
        if (action === "plant") {
          const cost = seedPrice(shop, crop);
          shop.coins -= cost;
          shop.daily.expense += cost;
          shop.garden.starter[crop] = false;
          const pot = { crop, growth: 0 };
          water(pot, shop);
          shop.garden.pots[slot] = pot;
          feedback = "种子埋好了，土也浇透了。等过一夜再来看看。";
        } else if (action === "water") {
          water(shop.garden.pots[slot], shop);
          feedback = "水珠沿着叶尖落下去，土色深了一点。";
        } else {
          shop.garden.pots[slot] = null;
          shop.stock[crop] += spec.yield;
          const reward = window.CAFE_UPGRADES?.recordHarvest(shop);
          const learned = shop.recipes.includes(spec.recipe);
          if (!learned) {
            shop.recipes.push(spec.recipe);
            api.note("garden-" + crop, spec.drink + "配方",
              "把窗台收来的" + spec.ingredient + "留给新的一壶茶。外婆在木把底下刻了一朵小花。");
          }
          feedback = "采下 " + spec.yield + " 份" + spec.ingredient + "。" + (learned ? "" : "制作台学会了" + spec.drink + "。");
          if (reward) feedback += `本周目标做齐了，收到 ${reward} 枚谢礼。`;
        }
        save(api);
        api.sound(action === "harvest" ? "snap" : "brew");
        api.feedback(feedback);
      },
      onLeave() {
        api.feedback("窗台上的进度已经记下。点花盆可以接着做。");
      },
    });
  }

  window.CAFE_GARDEN = { initialize, dailyGrowth, open, inspect, props, harvestSlot };
})();
