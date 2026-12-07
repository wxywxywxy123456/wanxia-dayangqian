(() => {
  "use strict";

  const routes = {
    service: {
      title: "店面接待",
      description: "从一把椅子做到双份外带",
      tiers: [
        { name: "靠墙加座", cost: 32, effect: "多接待一位街坊，当天最多接四桌。", receipt: "小诺把新椅子挪到墙边。开门时可以多接一桌。" },
        { name: "门边外带窗", cost: 68, target: ["served", 12],
          effect: "开门前可加接一份外带。每份外带多收 3 枚包装费。", receipt: "门边挂起外带牌。开门前可以选今天加不加这单。" },
        { name: "双份预约", cost: 112, target: ["takeouts", 4],
          effect: "开门前可接两份同口味的预约。两份都交齐，再收 8 枚谢礼。", receipt: "老街有人开始提前订两份，想带一份回家。" },
      ],
    },
    garden: {
      title: "窗台种植",
      description: "扩花盆、蓄水，再种桂花",
      tiers: [
        { name: "添一只花盆", cost: 27, target: ["harvests", 1],
          effect: "窗台多一个位置，可以同时种三盆。", receipt: "小诺把第三只花盆摆到窗台上。" },
        { name: "窗台蓄水壶", cost: 50, target: ["harvests", 4],
          effect: "以后每次浇水可以润两夜的土。", receipt: "蓄水壶里的水会慢慢渗进泥土，浇一次能润两夜。" },
        { name: "桂花苗架", cost: 96, target: ["harvests", 9],
          effect: "可栽桂花，三夜后收花。第一袋种子由早市送来。", receipt: "门口的种子袋上画着桂花。窗台可以种一种新香料了。" },
      ],
    },
    kitchen: {
      title: "招牌配方",
      description: "以新菜练手，慢慢做成店里的招牌",
      tiers: [
        { name: "奶油甜点台", cost: 34, target: ["served", 6], recipe: "creamToast",
          effect: "学会草莓奶油吐司，自己打发和抹奶油。", receipt: "奶油碗摆上制作台。草莓奶油吐司已经抄进配方簿。" },
        { name: "细嘴拉花壶", cost: 69, target: ["specials", 4], recipe: "honeyLatte",
          effect: "学会分层冲咖啡、加奶和调槐蜜。", receipt: "新的细嘴壶到了，可以做槐蜜奶咖了。" },
        { name: "果香烤炉", cost: 115, target: ["specials", 10], recipe: "appleCrumble",
          effect: "学会苹果肉桂酥，炒出糖色后趁热叠好夹层。", receipt: "烤炉连着木板搬进店，苹果肉桂酥加入了菜单。" },
      ],
    },
  };

  const weeks = [
    { title: "街坊常来坐", goals: [["served", 12], ["commissions", 2]], reward: 20 },
    { title: "窗边有香气", goals: [["served", 14], ["harvests", 3]], reward: 24 },
    { title: "换几道新菜", goals: [["served", 16], ["recipes", 5]], reward: 28 },
    { title: "一周的晚饭约", goals: [["served", 19], ["commissions", 3]], reward: 32 },
  ];
  const weekLength = 7;
  const labels = { served: "出餐", takeouts: "完成外带单", harvests: "采收花盆", specials: "招牌出餐",
    commissions: "完成街坊委托", recipes: "出餐的菜品种类" };
  const houseRecipes = new Set(routes.kitchen.tiers.map(tier => tier.recipe));

  function newWeek(start, number = 1) {
    return { start, number, served: 0, harvests: 0, commissions: 0, recipes: {}, paid: false };
  }

  function initialize(shop) {
    if (shop.upgrades) return false;
    shop.upgrades = {
      levels: { service: shop.decor.seat ? 1 : 0, garden: 0, kitchen: 0 },
      harvests: 0, specials: 0, takeouts: 0, takeaway: 0,
      week: newWeek(shop.day + (shop.phase === "summary" ? 1 : 0)),
    };
    return true;
  }

  function level(shop, id) {
    return shop.upgrades?.levels[id] || 0;
  }

  function progress(shop, key) {
    return key === "served" ? shop.totalServed : shop.upgrades[key];
  }

  function available(shop, id, index) {
    const tier = routes[id].tiers[index];
    return shop.phase === "ready" && !window.CAFE_FINANCES.owes(shop) &&
      index === level(shop, id) && shop.coins >= tier.cost &&
      (!tier.target || progress(shop, tier.target[0]) >= tier.target[1]);
  }

  function purchase(api, id, index) {
    const shop = api.flags.shop;
    if (!available(shop, id, index)) return false;
    const tier = routes[id].tiers[index];
    shop.coins -= tier.cost;
    shop.daily.expense += tier.cost;
    shop.upgrades.levels[id]++;
    if (id === "service" && index === 0) shop.decor.seat = true;
    if (id === "garden") window.CAFE_GARDEN.initialize(shop);
    if (tier.recipe && !shop.recipes.includes(tier.recipe)) shop.recipes.push(tier.recipe);
    api.save({ silent: true });
    api.refresh();
    api.sound("snap");
    api.feedback(tier.receipt);
    return true;
  }

  function inspect(api, id, back) {
    const shop = api.flags.shop;
    const route = routes[id];
    const owned = level(shop, id);
    const overdue = window.CAFE_FINANCES.owes(shop);
    api.panel({
      title: route.title,
      text: overdue ? `账本上还有 ${overdue} 枚欠款。结清后可以继续添置。`
        : id === "kitchen" ? "把这里学的菜写上今日推荐，卖出去就记入招牌销量。" : "在开门前选要添置的东西。",
      stats: [{ label: "手头", value: `${shop.coins} 枚` }, { label: "已建成", value: `${owned} / ${route.tiers.length}` }],
      items: [
        ...route.tiers.map((tier, index) => {
          const [key, count] = tier.target || [];
          const goal = key && ` · ${labels[key]} ${progress(shop, key)}/${count}`;
          const price = index < owned ? "已升级" : `${tier.cost} 枚` + (goal || "");
          return { label: tier.name, description: `${price} · ${tier.effect}`, disabled: !available(shop, id, index),
            run() {
              if (purchase(api, id, index)) inspect(api, id, back);
            },
          };
        }),
        { label: "返回升级路线", run: back },
      ],
    });
  }

  function open(api, back) {
    const shop = api.flags.shop;
    api.panel({
      title: "店铺升级",
      text: "可以先把钱花在最常做的事上。升级会一直留在店里。",
      stats: [{ label: "手头", value: `${shop.coins} 枚` }],
      items: [
        ...Object.entries(routes).map(([id, route]) => ({
          label: route.title, description: `${level(shop, id)}/${route.tiers.length} · ${route.description}`,
          run: () => inspect(api, id, () => open(api, back)),
        })),
        { label: "洗碗机与帮工", description: "安排打烊后的收拾", run: () => window.CAFE_CLEANUP.settings(api, () => open(api, back)) },
        { label: "返回店务", run: back },
      ],
    });
  }

  function recordServing(shop, order) {
    const state = shop.upgrades;
    state.week.served++;
    state.week.recipes[order.recipe] = true;
    if (houseRecipes.has(order.recipe)) state.specials++;
    if (order.takeout && order.served) state.takeouts++;
  }

  function recordHarvest(shop) {
    if (!shop.upgrades) return 0;
    shop.upgrades.harvests++;
    if (shop.day < shop.upgrades.week.start) return 0;
    shop.upgrades.week.harvests++;
    return shop.phase === "summary" ? settleWeek(shop) : 0;
  }

  function recordCommission(shop) {
    shop.upgrades.week.commissions++;
  }

  function weeklyGoal(shop) {
    const week = shop.upgrades.week;
    return weeks[(week.number - 1) % weeks.length];
  }

  function weekProgress(week, key) {
    return key === "recipes" ? Object.keys(week.recipes).length : week[key];
  }

  function settleWeek(shop) {
    const week = shop.upgrades.week;
    const goal = weeklyGoal(shop);
    if (week.paid || !goal.goals.every(([id, limit]) => weekProgress(week, id) >= limit)) return 0;
    week.paid = true;
    shop.coins += goal.reward;
    shop.daily.weekBonus = goal.reward;
    if (shop.phase === "summary") {
      const entry = shop.history[shop.history.length - 1];
      if (entry?.day === shop.day) entry.weekBonus = goal.reward;
    }
    return goal.reward;
  }

  function nextDay(shop) {
    shop.upgrades.takeaway = 0;
    const week = shop.upgrades.week;
    if (shop.day >= week.start + weekLength) shop.upgrades.week = newWeek(shop.day, week.number + 1);
  }

  function openWeek(api, back) {
    const shop = api.flags.shop;
    const week = shop.upgrades.week;
    const goal = weeklyGoal(shop);
    const days = `第 ${week.start} 至 ${week.start + weekLength - 1} 天`;
    api.panel({
      title: `第 ${week.number} 周 · ${goal.title}`,
      text: [days, ...goal.goals.map(([id, count]) => `${labels[id]} ${weekProgress(week, id)} / ${count}`),
        week.paid ? "谢礼已经记到账本上。" : `两项做齐后，打烊会在账本上记下 ${goal.reward} 枚谢礼。`,
        "过完这一周，会翻到下一张经营便签。"].join("\n"),
      items: [{ label: "返回店务", run: back }],
    });
  }

  window.CAFE_UPGRADES = { initialize, level, open, openWeek, recordServing, recordHarvest, recordCommission, settleWeek, nextDay };
})();
