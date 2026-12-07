(() => {
  "use strict";

  const names = {
    teaLeaves: "红茶叶", coffeeBeans: "咖啡豆", grounds: "咖啡粉",
    strawberry: "草莓片", apple: "苹果片", caramelApple: "焦糖苹果",
    milk: "鲜奶", honey: "蜂蜜勺", cinnamon: "肉桂", powder: "糖粉罐",
    bread: "厚吐司", toast: "烤吐司", cup: "瓷杯", kettle: "水壶",
    dripper: "滤杯", grinder: "磨豆机", toaster: "烤面包机", pan: "小煎锅",
    pot: "小煮锅", spoon: "小木勺", tray: "出餐托盘",
    mintSprig: "新摘的薄荷", chamomileBloom: "洋甘菊花",
  };

  function step(kind, title, instruction, item, target, details = {}) {
    return Object.freeze({
      kind, title, instruction, item, target,
      itemLabel: names[item], targetLabel: names[target], ...details,
    });
  }

  const pourTea = step("pour", "把茶倒进杯里", "按住倒茶。茶汤碰到杯沿下的金线时，松手停下。", "kettle", "cup", {
    actionLabel: "倒茶", ideal: [.59, .8],
  });
  const teaBase = [
    step("drop", "备好红茶叶", "把红茶叶放到水壶的滤篮里。", "teaLeaves", "kettle"),
    step("heat", "听壶底的小泡", "开火，等壶底冒起细泡，指针进入金色区时关火。", "kettle", "kettle", {
      actionLabel: "关火", ideal: [.45, .68],
    }),
    pourTea,
  ];
  const toastBase = [
    step("drop", "把吐司放进去", "把厚吐司送进烤面包机。", "bread", "toaster"),
    step("heat", "烤到两面金黄", "开始烘烤，等吐司渐渐上色。指针进金色区时弹出吐司。", "toaster", "toaster", {
      actionLabel: "弹出吐司", ideal: [.51, .73],
    }),
  ];
  const berrySlices = step("drop", "铺上草莓片", "把切好的三片草莓，一片片铺到热吐司上。", "strawberry", "toast", {
    count: 3, tallyLabel: "片",
  });
  const plateDrink = step("drop", "把杯子放上托盘", "杯子还有点烫。托稳杯底，把它移到托盘上。", "cup", "tray");
  const plateToast = step("drop", "把吐司摆上托盘", "把做好的吐司移到托盘的空位。", "toast", "tray", {
    itemLabel: "做好的吐司",
  });

  const plans = {
    tea: {
      plain: [...teaBase, plateDrink],
    },
    honeyTea: {
      half: [
        ...teaBase,
        step("tap", "调成半甜", "点蜂蜜勺舀一勺。等蜂蜜落进茶里，就能上托盘。", "honey", "cup", {
          count: 1, tallyLabel: "勺", actionLabel: "舀一勺蜂蜜",
        }),
        plateDrink,
      ],
      full: [
        ...teaBase,
        step("tap", "调成全甜", "点蜂蜜勺两次，让两勺蜂蜜慢慢融进茶里。", "honey", "cup", {
          count: 2, tallyLabel: "勺", actionLabel: "舀一勺蜂蜜",
        }),
        plateDrink,
      ],
    },
    berryToast: {
      plain: [...toastBase, berrySlices, plateToast],
      powder: [
        ...toastBase,
        berrySlices,
        step("tap", "撒一层细糖粉", "轻点糖粉罐两下，让糖粉刚好落满草莓。", "powder", "toast", {
          count: 2, tallyLabel: "下", actionLabel: "轻撒糖粉",
        }),
        plateToast,
      ],
    },
    coffee: {
      plain: [
        step("drop", "把豆子倒进磨豆机", "把这一小份咖啡豆放进磨豆机。", "coffeeBeans", "grinder"),
        step("tap", "把豆子磨细", "点磨豆机，转三下手柄。看着豆子渐渐变细。", "grinder", "grinder", {
          count: 3, tallyLabel: "圈", actionLabel: "转磨豆机",
        }),
        step("drop", "装好滤杯", "把咖啡粉放到滤杯里。", "grounds", "dripper"),
        step("pour", "慢慢冲咖啡", "按住让水细细地流进滤杯，水量到金线时松手。", "kettle", "dripper", {
          actionLabel: "冲咖啡", ideal: [.48, .69],
        }),
        plateDrink,
      ],
    },
    appleToast: {
      warm: [
        ...toastBase,
        step("drop", "把苹果放进锅里", "把切好的苹果片放进小煎锅。", "apple", "pan"),
        step("tap", "翻到焦糖色", "点小煎锅，轻轻翻三下，等苹果边卷起变得金黄。", "pan", "pan", {
          count: 3, tallyLabel: "下", actionLabel: "翻拌苹果",
        }),
        step("drop", "把苹果铺到吐司上", "趁着还热，把焦糖苹果放到烤好的吐司上。", "caramelApple", "toast"),
        plateToast,
      ],
    },
    milkTea: {
      warm: [
        ...teaBase,
        step("pour", "添一点鲜奶", "按住倒奶，乳白的细线到金色刻度时松手。", "milk", "cup", {
          actionLabel: "倒鲜奶", ideal: [.38, .61],
        }),
        step("tap", "搅匀奶茶", "点小木勺，轻轻搅两圈，等杯里的花纹化开。", "spoon", "cup", {
          count: 2, tallyLabel: "圈", actionLabel: "搅一圈",
        }),
        plateDrink,
      ],
    },
    spiceApple: {
      warm: [
        step("drop", "把苹果放进煮锅", "把苹果片放进小煮锅。", "apple", "pot"),
        step("drop", "加一撮肉桂", "把量好的肉桂放进锅里。", "cinnamon", "pot"),
        step("heat", "慢煮到冒泡", "开火慢煮，看见苹果边透明，指针进金色区就关火。", "pot", "pot", {
          actionLabel: "关火", ideal: [.41, .66],
        }),
        step("pour", "倒出热苹果", "按住把热果汁倒进杯里。到金线时松手。", "pot", "cup", {
          actionLabel: "倒果汁", ideal: [.55, .77],
        }),
        plateDrink,
      ],
    },
    mintTea: {
      plain: [
        ...teaBase,
        step("drop", "放进窗台的薄荷", "把新摘的薄荷放进茶里。碰到水时，叶尖会轻轻浮起来。", "mintSprig", "cup"),
        plateDrink,
      ],
    },
    chamomileTea: {
      plain: [
        step("drop", "放入新采的花", "把收来的洋甘菊花移到水壶的滤篮里。", "chamomileBloom", "kettle"),
        step("heat", "看花瓣在热水里舒展", "等壶底冒起细泡，指针到了金色区就关火。", "kettle", "kettle", {
          actionLabel: "关火", ideal: [.43, .65],
        }),
        pourTea,
        step("tap", "添一勺槐花蜜", "轻点蜂蜜勺，让一勺槐花蜜慢慢滑进花茶里。", "honey", "cup", {
          count: 1, tallyLabel: "勺", actionLabel: "舀一勺蜂蜜",
        }),
        plateDrink,
      ],
    },
  };

  const goldHeat = {
    kettle: [.52, .63], toaster: [.59, .7], pot: [.49, .6],
  };

  const twoPours = {
    cup: {
      title: "分两段添茶",
      segments: [
        { ideal: [.27, .36], instruction: "按住先倒一点热茶。指针碰到第一道金线时松手，温一温杯底。" },
        { ideal: [.69, .78], instruction: "再按住添茶。茶已经留在杯里，水位到第二道金线就松手。" },
      ],
      duration: 2650,
    },
    dripper: {
      title: "分两段冲咖啡",
      segments: [
        { ideal: [.22, .30], instruction: "按住注水，把滤纸和咖啡粉浸湿。水位到第一道金线就松手。" },
        { ideal: [.71, .80], instruction: "咖啡粉已经涨起来了。再按住注水，看到第二道金线就收壶。" },
      ],
      duration: 2750,
    },
  };

  const rhythms = {
    grinder: { duration: 1680, ideal: [.59, .74], actionLabel: "转一下手柄",
      instruction: "开始后看着磨豆机上的亮点。每次亮起时转一下手柄，共转三下。" },
    pan: { duration: 1550, ideal: [.56, .72], actionLabel: "翻一下苹果",
      instruction: "等锅边亮起时翻一下。翻三次，把苹果煎到焦糖色。" },
    spoon: { duration: 1500, ideal: [.55, .71], actionLabel: "搅一圈",
      instruction: "勺边亮起时搅一圈，等下一次再搅第二圈，直到奶纹化开。" },
    powder: { duration: 1580, ideal: [.58, .73], actionLabel: "轻撒一下",
      instruction: "糖粉罐旁亮起时轻撒一下。等下一次亮起，再把剩下的糖粉撒匀。" },
  };

  const berrySpots = [
    { position: [197, 233], label: "吐司左上" },
    { position: [242, 238], label: "吐司右上" },
    { position: [220, 271], label: "吐司下方" },
  ];

  function serviceStep(base) {
    if (base.kind === "heat") return { ...base, ideal: goldHeat[base.target] || base.ideal, ranked: true };
    if (base.kind === "pour") {
      if (base.item === "kettle") return { ...base, ...twoPours[base.target], ranked: true };
      return { ...base, ideal: base.item === "milk" ? [.44, .54] : [.64, .74], ranked: true };
    }
    if (base.kind === "tap" && rhythms[base.item]) return { ...base, ...rhythms[base.item], kind: "rhythm", ranked: true };
    if (base === berrySlices) return {
      ...base,
      instruction: "把三片草莓一片片放到亮起的位置。先摆两角，再摆下方。",
      spots: berrySpots,
    };
    return base;
  }

  function plan(recipeId, variantId, mode) {
    const steps = plans[recipeId]?.[variantId];
    if (!steps) return [];
    return mode === "service" ? steps.map(serviceStep) : steps.slice();
  }

  window.CRAFT_RECIPES = { plan };
})();
