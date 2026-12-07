(() => {
  "use strict";

  const garden = window.CAFE_GARDEN;
  const commissions = window.CAFE_COMMISSIONS;
  const finances = window.CAFE_FINANCES;
  const upgrades = window.CAFE_UPGRADES;
  const cleanup = window.CAFE_CLEANUP;
  const market = window.CAFE_MARKET;

  const ingredients = {
    teaLeaf: { name: "红茶叶", pack: 3, cost: 5 },
    honey: { name: "槐花蜜", pack: 2, cost: 6 },
    bread: { name: "厚吐司", pack: 3, cost: 6 },
    berry: { name: "草莓", pack: 3, cost: 7 },
    apple: { name: "老街苹果", pack: 3, cost: 6 },
    milk: { name: "鲜奶", pack: 2, cost: 6 },
    cinnamon: { name: "肉桂", pack: 3, cost: 5 },
    beans: { name: "咖啡豆", pack: 3, cost: 8 },
    mint: { name: "鲜薄荷" },
    chamomile: { name: "洋甘菊花" },
    osmanthus: { name: "桂花" },
  };

  const recipes = {
    tea: {
      name: "清饮红茶", art: "warmCup", price: 6,
      variants: [{ id: "plain", label: "", needs: { teaLeaf: 1 } }],
    },
    honeyTea: {
      name: "蜂蜜红茶", art: "warmCup", price: 11,
      variants: [
        { id: "half", label: "半甜", needs: { teaLeaf: 1, honey: 1 } },
        { id: "full", label: "全甜", needs: { teaLeaf: 1, honey: 2 }, bonus: 2 },
      ],
    },
    berryToast: {
      name: "草莓吐司", art: "sweetToast", price: 12,
      variants: [
        { id: "plain", label: "不撒糖粉", needs: { bread: 1, berry: 1 } },
        { id: "powder", label: "撒糖粉", needs: { bread: 1, berry: 1 } },
      ],
    },
    coffee: {
      name: "手冲咖啡", art: "warmCup", price: 10,
      variants: [{ id: "plain", label: "", needs: { beans: 1 } }],
    },
    appleToast: {
      name: "焦糖苹果吐司", art: "sweetToast", price: 15, cost: 18, minServed: 2,
      variants: [{ id: "warm", label: "", needs: { bread: 1, apple: 1 } }],
    },
    milkTea: {
      name: "雨巷奶茶", art: "warmCup", price: 15, cost: 24, minServed: 4,
      variants: [{ id: "warm", label: "", needs: { teaLeaf: 1, milk: 1 } }],
    },
    spiceApple: {
      name: "肉桂热苹果", art: "warmCup", price: 18, cost: 32, minServed: 8,
      variants: [{ id: "warm", label: "", needs: { apple: 1, cinnamon: 1 } }],
    },
    mintTea: {
      name: "窗台薄荷茶", art: "warmCup", price: 14,
      variants: [{ id: "plain", label: "", needs: { teaLeaf: 1, mint: 1 } }],
    },
    chamomileTea: {
      name: "洋甘菊蜜茶", art: "warmCup", price: 17,
      variants: [{ id: "plain", label: "", needs: { chamomile: 1, honey: 1 } }],
    },
    creamToast: {
      name: "草莓奶油吐司", art: "sweetToast", price: 21,
      variants: [{ id: "plain", label: "", needs: { bread: 1, berry: 1, milk: 1 } }],
    },
    honeyLatte: {
      name: "槐蜜奶咖", art: "warmCup", price: 23,
      variants: [{ id: "plain", label: "", needs: { beans: 1, milk: 1, honey: 1 } }],
    },
    appleCrumble: {
      name: "苹果肉桂酥", art: "sweetToast", price: 26,
      variants: [{ id: "warm", label: "", needs: { bread: 1, apple: 1, cinnamon: 1 } }],
    },
    osmanthusTea: {
      name: "桂花蜜露", art: "warmCup", price: 22,
      variants: [{ id: "plain", label: "", needs: { osmanthus: 1, honey: 1 } }],
    },
  };

  const decorations = {
    plants: { name: "窗台香草", cost: 19, effect: "香草搬进窗台。每份出餐多得 1 枚小费。" },
    lantern: { name: "纸星灯", cost: 24, effect: "挂亮小禾做的纸星灯。雨天或薄雾天，每份出餐多得 2 枚小费。" },
  };

  const weather = {
    clear: { name: "晴", view: "日光挪到窗边的方桌上，暖得连木纹都清楚了。" },
    rain: { name: "小雨", view: "玻璃上有几串慢吞吞的雨珠。檐下那把伞正一点点晾干。" },
    mist: { name: "薄雾", view: "钟楼只露出半截。靠近玻璃，能看见窗上的一圈热气。" },
    breeze: { name: "有风", view: "树叶吹过窗口。挂在门把上的铃晃了一下，又安静下来。" },
  };

  const schedules = {
    clear: ["child", "driver", "baker"],
    rain: ["driver", "grandma", "baker"],
    mist: ["grandma", "baker", "child"],
    breeze: ["courier", "grandma", "child"],
  };

  const guests = {
    child: {
      name: "小禾", kind: "child", favorite: ["berryToast", "appleToast"],
      arrival: "我想坐能看见窗外那棵树的位置。上回我在那儿看见一只鸟叼走了地上的线头。",
      waiting: "窗外那只鸟又飞回来了。它嘴里还叼着一小截线呢。",
      served: "我要慢慢吃，最后一口留着看窗外。",
      return: "你还记得我不喜欢撒糖粉。上回你递给我的餐巾，我拿去叠了一颗星。",
      gift: { item: "berry", amount: 2, note: "小禾把纸星星递给小诺，说昨晚她往回走时数过，钟楼下面亮着六扇窗。其中一扇一定是咖啡馆。" },
    },
    driver: {
      name: "老周", kind: "driver", favorite: ["milkTea", "honeyTea"],
      arrival: "离下一趟车还早，我在窗边坐一会儿。下了雨，就听雨打到棚顶的声音。",
      waiting: "我把车停稳了才过来。还有空看看窗外。",
      served: "是这个味。喝完正好赶上下一班。",
      return: "我这回把车停稳了才来。终点站的旧钟敲起来，陈姨一听就知道我下班了。",
      gift: { item: "teaLeaf", amount: 2, note: "老周带来两份红茶叶。那是他在起始站常买的茶，列车返程空着的时候，车厢里总有这股香气。" },
    },
    baker: {
      name: "陈姨", kind: "baker", favorite: ["appleToast", "berryToast"],
      arrival: "刚收完面包架子。今天我想坐在桌边吃点现成的。",
      waiting: "今天把面包架擦得亮亮的，明早推门进去，准能看见自己的影子。",
      served: "这一口好。吃完我把盘子端过去。",
      return: "我给面包铺也添了两把叉子。有客人多领了一把，说要等她姐姐来了再吃。",
      gift: { item: "apple", amount: 2, note: "陈姨带了两颗苹果。她从前做派总把最薄的两片悄悄留在边上，后来才想起，边上那两片本来就是留给自己的。" },
    },
    grandma: {
      name: "孟婆婆", kind: "grandma", favorite: ["spiceApple", "honeyTea"],
      arrival: "我在拐角穿针，把线给风吹跑了。来你这儿坐会儿，喝点热的。",
      waiting: "小禾说要替我挑一卷灯纸，我等她吃完再问她选了哪张。",
      served: "端来时还冒着热气呢。坐在这儿的工夫，窗外天都亮了一点。",
      return: "小禾今天又拿尺子站到挂钩旁。我跟她说，下回可以做一盏不用踮脚也够得着的灯。",
      gift: { item: "honey", amount: 2, note: "孟婆婆给小诺一罐槐花蜜。灯笼纸晒好以后，她会在桌边泡一小杯蜂蜜茶，留给放学来的小禾。" },
    },
    courier: {
      name: "送信的阿岚", kind: "courier", favorite: ["coffee", "milkTea", "honeyTea"],
      arrival: "我把剩下的信夹在包盖里。钟楼亮了以后，晚上回邮站也看得见路。",
      waiting: "还有两步路就到邮站了。我难得可以慢慢坐会儿。",
      served: "这份正好。我把杯子留在桌角，你回头收也容易。",
      return: "昨天有人往邮筒塞了张画着纸星的便签，地址写的是这间咖啡馆。",
      gift: { item: "bread", amount: 2, note: "阿岚下班后带来两片厚吐司，夹在报纸里，还是暖的。她说今天最后一封信是给自己的。" },
    },
  };

  const starterMenu = ["tea", "honeyTea", "berryToast", "coffee"];
  const weatherOrder = Object.keys(weather);
  const guestPositions = [94, 174, 252, 330];
  const pickupPositions = [81, 142, 203, 264, 325];
  const extraGuests = ["courier", "baker", "driver", "grandma", "child"];
  const takeawayMenu = {
    clear: ["berryToast", "powder"], rain: ["honeyTea", "half"], mist: ["tea", "plain"], breeze: ["coffee", "plain"],
  };
  const ground = 525;
  const carefulTip = 2;
  const newDay = () => ({ sales: 0, tips: 0, reward: 0, expense: 0, served: 0, craftTips: 0 });
  const income = day => day.sales + day.tips + (day.reward || 0) + (day.pickupIncome || 0) + (day.weekBonus || 0);
  const makeProp = (id, label, kind, x, y, options = {}) => ({ id, label, kind, x, y, ...options });

  function newShop() {
    return {
      day: 1, phase: "ready", weather: "clear", coins: 14,
      stock: { teaLeaf: 5, honey: 4, bread: 3, berry: 3, apple: 0, milk: 0, cinnamon: 0, beans: 2 },
      recipes: starterMenu.slice(), decor: { plants: false, lantern: false, seat: false },
      orders: [], tray: null, craft: null, recommendation: null, visits: {}, daily: newDay(), history: [], totalServed: 0,
      lastAidDay: 0, pettedDay: 0,
    };
  }

  function shopState(flags) {
    return flags.shop || newShop();
  }

  function save(api) {
    api.save({ silent: true });
    api.refresh();
  }

  function waiting(shop) {
    return shop.orders.findIndex(order => !order.served);
  }

  function recipeVariant(id, variant) {
    return recipes[id].variants.find(option => option.id === variant);
  }

  function dishKind(id) {
    return recipes[id].art === "sweetToast" ? "plate" : "cup";
  }

  function dishName(id, variant) {
    const label = recipeVariant(id, variant)?.label;
    return label ? `${recipes[id].name} · ${label}` : recipes[id].name;
  }

  function marketNeeds(needs) {
    return Object.entries(needs).map(([id, count]) => `${ingredients[id].name} ×${count}`).join("、");
  }

  function canMake(shop, needs) {
    return Object.entries(needs).every(([id, count]) => shop.stock[id] >= count);
  }

  function stockSummary(shop, needs) {
    return Object.entries(needs).map(([id, count]) => `${ingredients[id].name} ${shop.stock[id]}/${count}`).join(" · ");
  }

  function cashStats(shop) {
    return [{ label: "手头", value: `${shop.coins} 枚` }, { label: "今日已出餐", value: String(shop.daily.served) }];
  }

  function canRecommend(shop, recipe) {
    if (!shop.recipes.includes(recipe)) return false;
    const variant = recipes[recipe].variants[0];
    return canMake(shop, variant.needs) || (shop.tray?.recipe === recipe && shop.tray.variant === variant.id);
  }

  function makeOrders(shop) {
    const schedule = schedules[shop.weather].slice();
    const invitation = commissions.active(shop);
    const alternateTaste = Math.floor((shop.day - 1) / weatherOrder.length) % 2 === 1;
    if (invitation) schedule.splice(1, invitation.orders.length, ...invitation.orders.map(order => order.guest));
    if (shop.decor.seat) {
      const available = extraGuests.find(id => !schedule.includes(id));
      schedule.push(available);
    }
    const orders = schedule.map((guestId, index) => {
      const reserved = invitation?.orders[index - 1];
      if (reserved) return { ...reserved, commission: invitation.id, heard: false, served: false };
      const guest = guests[guestId];
      const favorite = guest.favorite.find(id => shop.recipes.includes(id));
      const recommended = index === 0 && canRecommend(shop, shop.recommendation);
      const recipe = recommended ? shop.recommendation : index === 2 ? "tea" : favorite || "tea";
      let variant = recipes[recipe].variants[0].id;
      if (!recommended && recipe === "honeyTea") variant = (guestId === "grandma") !== alternateTaste ? "full" : "half";
      if (!recommended && recipe === "berryToast" && guestId === "baker" && !alternateTaste) variant = "powder";
      return { guest: guestId, recipe, variant, recommended, heard: false, served: false };
    });
    if (shop.upgrades?.takeaway) {
      const [recipe, variant] = takeawayMenu[shop.weather];
      const guest = extraGuests.find(id => !schedule.includes(id));
      orders.push({ guest, recipe, variant, takeout: shop.upgrades.takeaway, delivered: 0, heard: false, served: false });
    }
    return orders;
  }

  function openTakeout(api) {
    const shop = api.flags.shop;
    const tier = upgrades.level(shop, "service");
    if (tier < 2) return;
    const chosen = shop.upgrades.takeaway;
    const ready = shop.phase === "ready";
    const order = shop.orders.find(item => item.takeout);
    const [recipe, variant] = takeawayMenu[shop.weather];
    api.panel({
      title: "门边外带窗",
      text: ready ? [
        "开门前可以额外接一位客人。每份外带多收 3 枚包装费。",
        `今天每份要先备好 ${marketNeeds(recipeVariant(recipe, variant).needs)}。`,
        tier >= 3 ? "接双份时，要做两份同样的口味。交齐再收 8 枚谢礼。" : "",
      ].filter(Boolean).join("\n") : order ? `今天已经交出 ${order.delivered} / ${order.takeout} 份外带。` : "今天没有接外带。明早翻牌前可以安排。",
      stats: ready ? [{ label: "今天", value: chosen ? `安排 ${chosen} 份` : "外带休息" }] : [],
      items: ready ? [0, 1, ...(tier >= 3 ? [2] : [])].map(amount => ({
        label: ["今天不接外带", "加一份外带", "接双份预约"][amount],
        disabled: chosen === amount,
        run() {
          if (shop.phase !== "ready") return;
          shop.upgrades.takeaway = amount;
          save(api);
          openTakeout(api);
        },
      })) : [],
    });
  }

  function dayStat(shop) {
    return `第 ${shop.day} 天 · ${weather[shop.weather].name}`;
  }

  function prepNeeds(shop) {
    const needs = {};
    let hasTray = Boolean(shop.tray);
    for (const order of makeOrders(shop)) {
      let portions = order.takeout || 1;
      if (hasTray && matchTray(shop, order)) {
        hasTray = false;
        portions--;
      }
      for (const [id, count] of Object.entries(recipeVariant(order.recipe, order.variant).needs)) {
        if (portions) needs[id] = (needs[id] || 0) + count * portions;
      }
    }
    return Object.entries(needs);
  }

  function openPrepList(api) {
    const shop = api.flags.shop;
    if (shop.phase !== "ready") return;
    let marketCost = 0;
    const supplies = prepNeeds(shop).map(([id, count]) => {
      const short = count - shop.stock[id];
      const item = ingredients[id];
      let line = `${item.name} · 需 ${count} 份，现有 ${shop.stock[id]} 份`;
      if (short > 0) {
        line += `，缺 ${short} 份`;
        if (item.pack) {
          const packs = Math.ceil(short / item.pack);
          const total = packs * market.price(shop, id);
          marketCost += total;
          line += `。补 ${packs} 包需 ${total} 枚`;
        }
      }
      return line;
    });
    api.panel({
      title: "开门前备料单",
      text: ["按今天的来客、委托和早市价签估算。", "", ...supplies].join("\n"),
      stats: [{ label: "手头", value: `${shop.coins} 枚` }, { label: "预计补货", value: `${marketCost} 枚` }],
      items: [
        { label: "返回营业牌", run: () => openSign(api) },
        { label: "去早市补货", run: () => openStock(api) },
      ],
    });
  }

  function openSign(api) {
    const shop = api.flags.shop;
    if (shop.phase === "summary") {
      summaryPanel(api);
      return;
    }
    if (shop.phase === "open") {
      const count = shop.orders.filter(order => !order.served).length;
      const bill = finances.owes(shop) + finances.dueRent(shop) + finances.utilities;
      api.panel({
        title: "翻牌打烊",
        text: [count ? `还有 ${count} 位街坊坐着。想接着出餐，或者让他们改天再来，都可以。` : "桌上的杯盘都收好了。街坊们放慢脚步，陆续出了门。",
          shop.tray ? "托盘上的那份留给小诺当点心。" : "",
          shop.craft ? "制作台的进度已经记下，明天还能接着做。" : "",
          `打烊要结 ${bill} 枚账单。`].filter(Boolean).join("\n"),
        stats: cashStats(shop),
        items: [{ label: "继续营业", run: api.closePanel }, { label: "打烊看账本", run: () => closeDay(api) }],
      });
      return;
    }
    const shortage = prepNeeds(shop).filter(([id, count]) => count > shop.stock[id]).length;
    api.panel({
      title: "营业牌",
      text: [weather[shop.weather].view,
        shop.recommendation ? `小黑板上写着「今日推荐 · ${recipes[shop.recommendation].name}」。翻牌就截止补货。` :
          "翻牌后街坊就会进门，早市补货也会截止。",
        shortage ? `备料单上还有 ${shortage} 样食材不足。` : "",
        shop.upgrades.takeaway ? `今天有 ${shop.upgrades.takeaway} 份外带。` : "",
        "今天每桌只报一次菜名和口味。",
        finances.describe(shop) + ` · 每天水电 ${finances.utilities} 枚`].filter(Boolean).join("\n"),
      stats: [{ label: dayStat(shop), value: "尚未开门" }, ...cashStats(shop).slice(0, 1)],
      items: [
        { label: "先理理食材", run: () => openStock(api) },
        { label: "写今日推荐", run: () => openRecommendation(api) },
        { label: "看看备料单", run: () => openPrepList(api) },
        { label: "开门营业", primary: true, run: () => openDay(api) },
      ],
    });
  }

  function openRecommendation(api) {
    const shop = api.flags.shop;
    const items = shop.recipes.map(id => {
      const selected = shop.recommendation === id;
      const variant = recipes[id].variants[0];
      return {
        label: dishName(id, variant.id),
        description: selected ? "已写在小黑板上" : marketNeeds(variant.needs),
        disabled: selected || !canRecommend(shop, id),
        run: () => {
          if (shop.phase !== "ready" || !canRecommend(shop, id)) return;
          shop.recommendation = id;
          save(api);
          openSign(api);
        },
      };
    });
    if (shop.recommendation) items.unshift({
      label: "擦掉今日推荐",
      run: () => {
        shop.recommendation = null;
        save(api);
        openSign(api);
      },
    });
    api.panel({
      title: "今日推荐",
      text: "挑一份想请街坊尝鲜的餐点。第一位客人会点它，出餐后多留 1 枚小费。",
      items,
    });
  }

  function openDay(api) {
    const shop = api.flags.shop;
    if (shop.phase !== "ready") return;
    const staffing = cleanup.beginDay(shop);
    shop.phase = "open";
    shop.orders = makeOrders(shop);
    api.closePanel();
    save(api);
    api.sound("bell");
    const welcome = shop.recommendation && !shop.orders[0].recommended
      ? "推荐款还缺食材。街坊先从今天的菜单上挑了一份。"
      : "门铃响了。带小气泡的街坊在等点单，记好菜名和口味。";
    api.feedback(welcome + staffing);
  }

  function closeDay(api) {
    const shop = api.flags.shop;
    if (shop.phase !== "open") return;
    if (shop.tray) cleanup.add(shop, dishKind(shop.tray.recipe));
    cleanup.closeDay(shop);
    upgrades.settleWeek(shop);
    finances.settle(shop);
    shop.phase = "summary";
    shop.tray = null;
    shop.history.push({ day: shop.day, weather: shop.weather, ...shop.daily });
    if (shop.history.length > 10) shop.history.shift();
    save(api);
    api.sound("bell");
    summaryPanel(api);
  }

  function summaryPanel(api) {
    const shop = api.flags.shop;
    const pending = cleanup.remaining(shop);
    api.panel({
      title: `第 ${shop.day} 天营业小结`,
      text: [
        shop.daily.served ? "小诺擦完桌子，把今天的单据夹进账本。玉桂狗在脚边打了个哈欠。" : "今天就先歇一歇。玉桂狗钻到靠窗的小毯子上，等明天再陪你开门。",
        shop.daily.weekBonus ? `本周目标做齐了，收到 ${shop.daily.weekBonus} 枚谢礼。` : "",
        finances.billSummary(shop),
        shop.daily.wages ? `阿杏的工钱 ${shop.daily.wages} 枚已经入账。` : "",
        cleanup.summary(shop),
      ].filter(Boolean).join("\n"),
      stats: [
        { label: "出餐", value: `${shop.daily.served} 份` },
        { label: "收入", value: `${income(shop.daily)} 枚` },
        { label: "支出", value: `${shop.daily.expense} 枚` },
      ],
      items: pending ? [
        { label: "先在店里坐会儿", run: api.closePanel },
        { label: "去水槽洗餐具", primary: true, run: () => openCleanup(api) },
        { label: "开始下一天", disabled: true, run: () => nextDay(api) },
      ] : [{ label: "先在店里坐会儿", run: api.closePanel }, { label: "开始下一天", run: () => nextDay(api) }],
    });
  }

  function nextDay(api) {
    const shop = api.flags.shop;
    if (shop.phase !== "summary" || cleanup.remaining(shop)) return;
    const ripe = garden.dailyGrowth(shop);
    shop.day++;
    cleanup.nextDay(shop);
    upgrades.nextDay(shop);
    shop.weather = weatherOrder[(shop.day - 1) % weatherOrder.length];
    market.nextDay(shop, ingredients);
    shop.phase = "ready";
    shop.orders = [];
    shop.recommendation = null;
    shop.commission = null;
    shop.daily = newDay();
    api.closePanel();
    save(api);
    api.feedback(`${dayStat(shop)}。` + (ripe ? `窗台有 ${ripe} 盆香草可以采了。` : "备好今天喜欢做的点心，就翻牌开门。"));
  }

  function needsAid(shop) {
    return shop.phase === "ready" && shop.lastAidDay !== shop.day && shop.stock.teaLeaf === 0 &&
      shop.coins < market.price(shop, "teaLeaf");
  }

  function openStock(api) {
    const shop = api.flags.shop;
    if (shop.phase !== "ready") {
      api.panel({
        title: "食材库存",
        text: ["早市收篮了。开始下一天、翻营业牌之前可以补货。", "",
          ...Object.entries(ingredients).map(([id, item]) => `${item.name} · ${shop.stock[id]} 份`)].join("\n"),
        items: [{ label: "返回制作台", run: () => openKitchen(api) }],
      });
      return;
    }
    const quoteDay = shop.market.day;
    const items = Object.entries(ingredients).filter(([, item]) => item.pack).map(([id, item]) => {
      const price = market.price(shop, id);
      const trend = market.trend(shop, id);
      return {
        label: `${item.name} ×${shop.stock[id]}`,
        description: [`一包 ${item.pack} 份`, `${price} 枚`, trend].filter(Boolean).join(" · "),
        disabled: shop.coins < price,
        run: () => {
          if (shop.phase !== "ready" || shop.day !== quoteDay || shop.coins < price) return;
          shop.stock[id] += item.pack;
          shop.coins -= price;
          shop.daily.expense += price;
          shop.daily.marketExpense = (shop.daily.marketExpense || 0) + price;
          save(api);
          openStock(api);
          api.feedback(`早市送到 ${item.pack} 份${item.name}，花了 ${price} 枚。`);
        },
      };
    });
    if (needsAid(shop)) items.push({
      label: "收下早市留的红茶叶",
      description: "补上 2 份红茶叶，先做两杯清饮红茶。",
      run: () => {
        if (!needsAid(shop)) return;
        shop.lastAidDay = shop.day;
        shop.stock.teaLeaf = 2;
        save(api);
        openStock(api);
        api.feedback("篮子底下压了张便签，写着「回头有空来坐坐」。");
      },
    });
    api.panel({
      title: "早市补货",
      text: [
        `第 ${quoteDay} 天的价签。翻牌后早市就停止送货。`,
        ...shop.market.notes,
        `窗台收成 · 鲜薄荷 ${shop.stock.mint} 份，洋甘菊花 ${shop.stock.chamomile} 份` +
          (upgrades.level(shop, "garden") >= 3 ? `，桂花 ${shop.stock.osmanthus} 份。` : "。")].join("\n"),
      stats: cashStats(shop), items,
    });
  }

  function openKitchen(api) {
    const shop = api.flags.shop;
    if (shop.tray) {
      const dish = dishName(shop.tray.recipe, shop.tray.variant);
      api.panel({
        title: "出餐托盘",
        text: `托盘上放着${dish}。` + (shop.tray.careful ? `手艺细致，出餐时可多拿 ${carefulTip} 枚小费。` : "可以把它递给点了这份的客人。") +
          "想重做的话，这份就留给小诺。",
        items: [
          { label: "回去出餐", run: api.closePanel },
          { label: "留作点心，腾空托盘", run: () => {
            if (!shop.tray || shop.phase === "summary") return;
            cleanup.add(shop, dishKind(shop.tray.recipe));
            shop.tray = null;
            save(api);
            openKitchen(api);
          } },
        ],
      });
      return;
    }
    if (shop.craft && shop.phase !== "summary") {
      const draft = shop.craft;
      api.panel({
        title: "制作台",
        text: `${dishName(draft.recipe, draft.variant)}还在制作台上。可以接着做，也可以收起食材，重新选一份。`,
        items: [
          { label: "收起食材，重选餐点", run: () => {
            shop.craft = null;
            save(api);
            openKitchen(api);
          } },
          { label: "继续制作", run: () => prepare(api, draft.recipe, draft.variant) },
        ],
      });
      return;
    }
    api.panel({
      title: "制作台",
      text: shop.phase === "summary" ? "炉子已经关了。翻到下一天就能继续做。" :
        `按金线把握火候、用量和节拍。动作操作两次碰准金线中心，整份餐做顺了，出餐可多拿 ${carefulTip} 枚小费。`,
      stats: cashStats(shop),
      items: shop.recipes.map(id => ({
        label: recipes[id].name,
        description: `${recipes[id].price} 枚起 · ${recipes[id].variants.length > 1 ? recipes[id].variants.map(variant => variant.label).join(" / ") : marketNeeds(recipes[id].variants[0].needs)}`,
        disabled: shop.phase === "summary",
        run: () => openRecipe(api, id),
      })),
    });
  }

  function openRecipe(api, recipeId) {
    const shop = api.flags.shop;
    const recipe = recipes[recipeId];
    const choices = recipe.variants.map(variant => ({
      label: variant.label ? `做一份 · ${variant.label}` : "做一份",
      description: stockSummary(shop, variant.needs),
      disabled: !canMake(shop, variant.needs) || shop.phase === "summary" || Boolean(shop.tray),
      run: () => prepare(api, recipeId, variant.id),
    }));
    api.panel({
      title: recipe.name,
      text: "先核对订单的口味。备齐食材后，就能到台面上动手做。",
      items: choices.every(choice => choice.disabled)
        ? [...choices, { label: shop.phase === "ready" ? "查看补货篮" : "查看食材库存", run: () => openStock(api) }]
        : [{ label: "返回制作台", run: () => openKitchen(api) }, ...choices],
    });
  }

  function prepare(api, recipeId, variantId) {
    const shop = api.flags.shop;
    const variant = recipeVariant(recipeId, variantId);
    if (!variant || !shop.recipes.includes(recipeId) || shop.tray || shop.phase === "summary") return;
    if (!canMake(shop, variant.needs)) {
      openStock(api);
      return;
    }
    if (shop.craft && (shop.craft.recipe !== recipeId || shop.craft.variant !== variantId)) {
      openKitchen(api);
      return;
    }
    if (!shop.craft) {
      shop.craft = { recipe: recipeId, variant: variantId, mode: "service", state: { index: 0, units: 0 } };
      save(api);
    }
    const draft = shop.craft;
    const title = dishName(recipeId, variantId);
    api.workbench({
      recipeId, variantId, title, state: draft.state,
      steps: window.CRAFT_RECIPES.plan(recipeId, variantId, draft.mode),
      onProgress(state) {
        if (shop.craft !== draft) return;
        draft.state = state;
        api.save({ silent: true });
      },
      onComplete(result) {
        if (shop.craft !== draft || shop.tray || shop.phase === "summary") return;
        if (!canMake(shop, variant.needs)) {
          draft.state = { index: 0, units: 0 };
          save(api);
          openStock(api);
          return;
        }
        for (const [id, count] of Object.entries(variant.needs)) shop.stock[id] -= count;
        shop.tray = { recipe: recipeId, variant: variantId };
        if (result?.careful) shop.tray.careful = true;
        shop.craft = null;
        save(api);
        api.sound("brew");
        api.feedback(`${title}做好了。` + (result?.careful ? "手艺小费已记在托盘上。" : "现在可以把托盘递给客人。"));
      },
      onLeave() {
        api.feedback("台面上的进度已记下。点制作台即可接着做。");
      },
    });
  }

  function matchTray(shop, order) {
    return shop.tray?.recipe === order.recipe && shop.tray.variant === order.variant;
  }

  function openGuest(api, index) {
    const shop = api.flags.shop;
    const order = shop.orders[index];
    if (!order || shop.phase !== "open") return;
    const guest = guests[order.guest];
    if (order.served) {
      const text = shop.visits[order.guest] > 1 ? guest.return : guest.served;
      api.say([[guest.name, text]]);
      return;
    }
    const first = !order.heard;
    let message = order.takeout && order.delivered
      ? `袋子里已经放了 ${order.delivered} 份。我在这儿等剩下的。` : guest.waiting;
    if (first) {
      const arrival = order.arrival || (shop.visits[order.guest] > 0 ? guest.return : guest.arrival);
      const request = order.takeout === 2 ? "请装两份一样的，我想带一份回家。" :
        order.takeout ? "这份我想带着走。" : order.recommended ? "我看了小黑板，想试试这份。" : "我今天想要这份。";
      message = arrival + "\n\n" + request + "\n" + dishName(order.recipe, order.variant);
      order.heard = true;
      save(api);
    }
    api.panel({
      title: guest.name,
      text: message,
      items: [
        { label: first ? "记好了" : "回柜台", run: api.closePanel },
        shop.tray ? { label: "递上托盘里的餐点", run: () => deliver(api, index) }
          : { label: "去制作台", run: () => openKitchen(api) },
      ],
    });
  }

  function deliver(api, index) {
    const shop = api.flags.shop;
    const order = shop.orders[index];
    if (!shop.tray || !order || order.served || shop.phase !== "open") {
      api.feedback("把托盘递给还没收到餐点的街坊。");
      return false;
    }
    if (!order.heard) {
      openGuest(api, index);
      return false;
    }
    const guest = guests[order.guest];
    if (!matchTray(shop, order)) {
      api.closePanel();
      api.feedback(`${guest.name}轻轻摆了摆手。这份餐点先留在托盘里。`);
      return false;
    }
    const recipe = recipes[order.recipe];
    const variant = recipeVariant(order.recipe, order.variant);
    const sale = recipe.price + (variant.bonus || 0);
    const craftBonus = shop.tray.careful ? carefulTip : 0;
    const tip = craftBonus + (order.recommended ? 1 : 0) + (shop.decor.plants ? 1 : 0) +
      (shop.decor.lantern && ["mist", "rain"].includes(shop.weather) ? 2 : 0);
    shop.tray = null;
    if (order.takeout) order.delivered++;
    if (!order.takeout || order.delivered === order.takeout) order.served = order.recipe;
    const pickupIncome = order.takeout ? 3 + (order.takeout === 2 && order.served ? 8 : 0) : 0;
    shop.coins += sale + tip + pickupIncome;
    shop.daily.sales += sale;
    shop.daily.tips += tip;
    if (pickupIncome) shop.daily.pickupIncome = (shop.daily.pickupIncome || 0) + pickupIncome;
    if (craftBonus) shop.daily.craftTips = (shop.daily.craftTips || 0) + craftBonus;
    shop.daily.served++;
    shop.totalServed++;
    if (!order.takeout) cleanup.add(shop, dishKind(order.recipe));
    upgrades.recordServing(shop, order);
    let gift = "";
    if (order.served) {
      shop.visits[order.guest] = (shop.visits[order.guest] || 0) + 1;
      if (shop.visits[order.guest] === 2) {
        const { item, amount, note } = guest.gift;
        shop.stock[item] += amount;
        api.note(`shop-visit-${order.guest}`, `${guest.name}留的小记`, note);
        gift = `${guest.name}回赠了 ${amount} 份${ingredients[item].name}，还留下一张便签。`;
      }
    }
    const reward = commissions.settle(api, order);
    if (reward) upgrades.recordCommission(shop);
    api.closePanel();
    save(api);
    api.sound("bell");
    const pickupNote = order.takeout ? (order.served ? "外带单已经交齐。" : `外带装好了 ${order.delivered} / ${order.takeout} 份。`) : "";
    api.feedback(`${guest.name}收到餐点，收入 ${sale + tip + pickupIncome} 枚。` +
      (craftBonus ? `其中有 ${craftBonus} 枚手艺小费。` : "") + (pickupNote || reward || gift || guest.served));
    return true;
  }

  function openRecipes(api) {
    const shop = api.flags.shop;
    const overdue = finances.owes(shop);
    api.panel({
      title: "新配方",
      text: overdue ? `账本上还欠 ${overdue} 枚。先做几天生意把账结清，再来学新配方。` :
        "跟街坊学做新点心。记熟的配方会加入菜单，下次开门时街坊也可能点到它。",
      stats: [{ label: "累计出餐", value: `${shop.totalServed} 份` }, { label: "手头", value: `${shop.coins} 枚` }],
      items: Object.entries(recipes).filter(([, recipe]) => recipe.cost).map(([id, recipe]) => {
        const learned = shop.recipes.includes(id);
        return {
          label: recipe.name,
          description: learned ? "已学会" : `${recipe.cost} 枚 · 累计出餐 ${recipe.minServed} 份可学 · ${marketNeeds(recipe.variants[0].needs)}`,
          disabled: learned || Boolean(overdue) || shop.phase === "summary" || shop.totalServed < recipe.minServed || shop.coins < recipe.cost,
          run: () => {
            if (shop.recipes.includes(id) || finances.owes(shop) || shop.phase === "summary" || shop.totalServed < recipe.minServed || shop.coins < recipe.cost) return;
            shop.recipes.push(id);
            shop.coins -= recipe.cost;
            shop.daily.expense += recipe.cost;
            save(api);
            openRecipes(api);
            api.feedback(`小诺把${recipe.name}的做法抄进了配方簿。`);
          },
        };
      }),
    });
  }

  function openDecorations(api) {
    const shop = api.flags.shop;
    const overdue = finances.owes(shop);
    api.panel({
      title: "布置咖啡馆",
      text: overdue ? `账本上还欠 ${overdue} 枚。打烊结清以后，就能继续添置东西。` :
        "用营业攒下的零钱添几件东西。添置好就能在店里看到。",
      stats: cashStats(shop),
      items: [...Object.entries(decorations).map(([id, decor]) => ({
        label: decor.name,
        description: shop.decor[id] ? `已布置 · ${decor.effect}` : `${decor.cost} 枚 · ${decor.effect}`,
        disabled: shop.decor[id] || Boolean(overdue) || shop.phase === "summary" || shop.coins < decor.cost,
        run: () => {
          if (shop.decor[id] || finances.owes(shop) || shop.phase === "summary" || shop.coins < decor.cost) return;
          shop.decor[id] = true;
          shop.coins -= decor.cost;
          shop.daily.expense += decor.cost;
          api.closePanel();
          save(api);
          api.feedback(decor.effect);
        },
      })), { label: "店铺升级", description: "加座、开外带窗和升级窗台", run: () => upgrades.open(api, () => manage(api)) }],
    });
  }

  function openLedger(api) {
    const shop = api.flags.shop;
    const recent = shop.history.slice(-5).map(day => {
      const balance = income(day) - day.expense;
      const rent = day.bill?.rent ? " · 交租日" : "";
      return `第 ${day.day} 天 ${weather[day.weather].name} · 差额 ${balance >= 0 ? "+" : ""}${balance} 枚` + rent;
    }).reverse();
    api.panel({
      title: "咖啡馆账本",
      text: [
        `房租每 ${finances.cycle} 天 ${finances.rent} 枚，营业日水电 ${finances.utilities} 枚。打烊时一起结账。`,
        finances.describe(shop) + "。",
        shop.phase === "summary" ? finances.billSummary(shop) || "今天的账已经合上了。" : `出餐 ${shop.daily.sales} 枚，小费 ${shop.daily.tips} 枚` +
          (shop.daily.craftTips ? `（其中手艺小费 ${shop.daily.craftTips} 枚）` : "") +
          (shop.daily.reward ? `，委托谢礼 ${shop.daily.reward} 枚` : "") +
          (shop.daily.pickupIncome ? `，外带附加收入 ${shop.daily.pickupIncome} 枚` : "") + `，共支出 ${shop.daily.expense} 枚。`,
        shop.daily.weekBonus ? `本周谢礼 ${shop.daily.weekBonus} 枚，已经入账。` : "",
        shop.daily.marketExpense ? `早市进货 ${shop.daily.marketExpense} 枚，计入今日支出。` : "",
        shop.daily.wages ? `已付阿杏工钱 ${shop.daily.wages} 枚，计入今日支出。` : "",
        ...(recent.length ? ["近几天", ...recent] : ["完成一天营业后，这里会留下收支记录。"]),
      ].join("\n"),
      stats: [{ label: "手头", value: `${shop.coins} 枚` }, { label: "累计出餐", value: `${shop.totalServed} 份` }],
      items: [{ label: "翻回店务", run: () => manage(api) }],
    });
  }

  function openCommission(api) {
    commissions.open(api, order => guests[order.guest].name + " · " + dishName(order.recipe, order.variant));
  }

  function openCleanup(api) {
    cleanup.open(api, () => api.flags.shop.phase === "summary" ? summaryPanel(api) : manage(api));
  }

  function manage(api) {
    const shop = api.flags.shop;
    api.panel({
      title: "老街咖啡馆",
      text: dayStat(shop),
      stats: cashStats(shop),
      items: [
        { label: "店铺升级", description: "接待、窗台、招牌配方", run: () => upgrades.open(api, () => manage(api)) },
        { label: "打烊收拾", description: shop.phase === "summary" && cleanup.remaining(shop)
          ? `待洗 ${cleanup.remaining(shop)} 件餐具` : "水槽、洗碗机和帮工", run: () => openCleanup(api) },
        { label: "本周目标", run: () => upgrades.openWeek(api, () => manage(api)) },
        { label: "制作台", description: shop.tray ? `待送 · ${dishName(shop.tray.recipe, shop.tray.variant)}`
          : shop.craft ? `制作中 · ${dishName(shop.craft.recipe, shop.craft.variant)}` : "查看菜单和库存", run: () => openKitchen(api) },
        ...(shop.phase === "ready" ? [{ label: "今日推荐", description: shop.recommendation ? recipes[shop.recommendation].name : "在小黑板上写下今天推荐的餐点", run: () => openRecommendation(api) }] : []),
        { label: "窗台花盆", description: shop.garden.pots.length + " 盆 · 查看种植进度", run: () => garden.open(api) },
        ...(upgrades.level(shop, "service") >= 2 ? [{ label: "门边外带窗", run: () => openTakeout(api) }] : []),
        { label: "街坊委托", description: commissions.describe(shop), run: () => openCommission(api) },
        { label: shop.phase === "ready" ? "早市补货" : "食材库存", run: () => openStock(api) },
        { label: "学习新配方", run: () => openRecipes(api) },
        { label: "布置咖啡馆", run: () => openDecorations(api) },
        { label: "咖啡馆账本", description: finances.describe(shop), run: () => openLedger(api) },
        { label: shop.phase === "open" ? "营业牌 · 打烊" : shop.phase === "ready" ? "营业牌 · 开门" : "营业小结", run: () => openSign(api) },
      ],
    });
  }

  function readyProps(shop) {
    return [
      makeProp("shopSign", shop.phase === "open" ? "营业牌" : shop.phase === "summary" ? "营业小结" : "开门", "sign", 48, 322, { showLabel: true, remote: true, w: 58 }),
      ...(upgrades.level(shop, "service") >= 2 ? [makeProp("takeoutSign", "外带窗", "takeoutSign", 51, 257,
        { showLabel: true, remote: true, open: Boolean(shop.upgrades.takeaway) })] : []),
      makeProp("shopDecor", "布置", "pattern", 128, 327, { showLabel: true, remote: true }),
      makeProp("shopCommission", "委托", "commissionLetter", 203, 324, { showLabel: true, remote: true, w: 48, sealed: Boolean(shop.commission?.completed) }),
      makeProp("shopSink", "水槽", "sink", 130, 374, { showLabel: true, remote: true, h: 44, w: 55,
        dirty: cleanup.remaining(shop), glow: shop.phase === "summary" && cleanup.remaining(shop) > 0 }),
      makeProp("shopWindow", "窗边", "window", 307, 315, { remote: true, w: 74, weather: shop.weather }),
      ...garden.props(shop),
      makeProp("shopLedger", "账本", "order", 48, 423, { showLabel: true, remote: true,
        glow: Boolean(finances.owes(shop) || finances.dueRent(shop)) }),
      makeProp("shopSupply", shop.phase === "ready" ? "补货" : "库存", "basket", 128, 422, { showLabel: true, remote: true, glow: needsAid(shop) }),
      makeProp("shopKitchen", "制作台", "kettle", 212, 423, { showLabel: true, remote: true }),
      makeProp("shopDog", "玉桂狗", "dog", 31, 497, { w: 45, remote: true, glow: shop.pettedDay === shop.day }),
    ];
  }

  function shopProps(shop) {
    const props = readyProps(shop);
    if (shop.tray) {
      const { recipe, variant } = shop.tray;
      props.push(makeProp("shopTray", dishName(recipe, variant), recipes[recipe].art, 307, 423, {
        draggable: true, showLabel: true, glow: true, careful: shop.tray.careful, recipe, variant: `${recipe}-${variant}`, w: 58,
      }));
    } else {
      props.push(makeProp("shopTray", shop.craft ? "备餐中的托盘" : "托盘", "servingTray", 307, 423,
        { remote: true, w: 56, glow: Boolean(shop.craft) }));
    }
    if (shop.phase === "open") {
      const positions = shop.orders.length > guestPositions.length ? pickupPositions : guestPositions;
      for (const [index, order] of shop.orders.entries()) {
        const guest = guests[order.guest];
        const orderPending = !order.heard && !order.served;
        const label = orderPending ? guest.name + "，等着点单" : guest.name;
        props.push(makeProp(`shopGuest${index}`, label, guest.kind, positions[index], 493, {
          drop: !order.served, showLabel: !order.served, orderPending,
          takeout: order.takeout, w: 54, h: 64, approach: [positions[index], ground], served: Boolean(order.served),
        }));
      }
    }
    return props;
  }

  const cafeShop = {
    chapter: "自由经营",
    title: "老街咖啡馆",
    width: 390, ground, spawn: [196, ground],
    enter(api) {
      if (!api.flags.shop) {
        api.flags.shop = newShop();
        api.note("shop-guide", "小诺的店务备忘", "在翻营业牌之前备好食材。每位街坊当天只报一次菜名和口味，带小气泡的是还在等点单的客人。记好后到制作台动手做，再把托盘拖给客人，或点托盘再点客人。营业和打烊都由你决定。");
      }
      const changedUpgrades = upgrades.initialize(api.flags.shop);
      const changedGarden = garden.initialize(api.flags.shop);
      const changedCommissions = commissions.initialize(api.flags.shop);
      const changedFinances = finances.initialize(api.flags.shop);
      const changedCleanup = cleanup.initialize(api.flags.shop, dishKind);
      const changedMarket = market.initialize(api.flags.shop, ingredients);
      if (changedUpgrades || changedGarden || changedCommissions || changedFinances || changedCleanup || changedMarket) save(api);
    },
    objective(flags) {
      const shop = shopState(flags);
      if (shop.phase === "summary") return cleanup.remaining(shop)
        ? `水槽还有 ${cleanup.remaining(shop)} 件餐具。洗好再开始下一天。`
        : "看看今天的收支，想开门时就翻到下一天。";
      if (shop.craft) return `回制作台，接着做${dishName(shop.craft.recipe, shop.craft.variant)}。`;
      if (shop.phase === "ready" && garden.harvestSlot(shop) !== -1) return "窗台的香草可以采了。采下来试试新茶，再翻牌开门。";
      if (shop.phase === "ready") return "在店里随意走走。整理好食材，就翻牌开门。";
      if (waiting(shop) === -1) return "街坊都收到了餐点。可以留在店里走走，或翻牌打烊。";
      if (shop.tray) return "想想是谁点了这份，再把托盘递过去。";
      return shop.orders.some(order => !order.heard && !order.served)
        ? "点带气泡的街坊。每桌只报一次菜名和口味。"
        : "回想每桌的菜名和口味，再去制作台。";
    },
    hud(flags) {
      const shop = shopState(flags);
      const bill = finances.owes(shop) ? { label: "欠费", value: String(finances.owes(shop)) } :
        finances.dueRent(shop) ? { label: "今日房租", value: String(finances.rent) } : null;
      return [{ label: `第 ${shop.day} 天`, value: weather[shop.weather].name }, { label: "金币", value: String(shop.coins) },
        ...(bill ? [bill] : [])];
    },
    hint(flags) {
      const shop = shopState(flags);
      if (shop.craft && shop.phase !== "summary") {
        return { ids: ["shopKitchen"], text: "制作台保留了备餐进度。点制作台，选「继续制作」。" };
      }
      if (needsAid(shop)) return { ids: ["shopSupply"], text: "今天红茶叶见底了。点补货篮，收下早市捎来的两份茶叶。" };
      if (shop.phase === "ready") {
        const pot = garden.harvestSlot(shop);
        if (pot !== -1) return { ids: [`shopPot${pot}`], text: "香草长好了。点窗台上亮起的花盆，选「采收」。" };
      }
      if (shop.phase !== "open") {
        if (shop.phase === "summary" && cleanup.remaining(shop)) {
          return { ids: ["shopSink"], text: "点水槽洗好餐具，把它们放进碗架。洗到一半的进度也会留下。" };
        }
        return { ids: ["shopSign"], text: shop.phase === "summary" ? "点营业小结，开始下一天后就能再开店。" : "点左侧的「开门」，翻过营业牌，街坊就会进来。" };
      }
      if (waiting(shop) === -1) return { ids: ["shopSign"], text: "今天点过单的街坊都收到餐点了。点营业牌打烊，对一对账目。" };
      if (shop.tray) {
        return { ids: ["shopTray"], text: "回想哪桌点了托盘上的菜和口味。可以拖过去，也可以先点托盘，再点客人。" };
      }
      const pending = shop.orders.findIndex(order => !order.heard && !order.served);
      if (pending !== -1) return { ids: [`shopGuest${pending}`], text: "亮着小气泡的客人在等点单。听过的那一句只说一次，关上对话前记好菜名和口味。" };
      return { ids: ["shopKitchen"], text: "从记得最清楚的一桌做起。看看制作台里的做法和手头食材。" };
    },
    props: flags => shopProps(shopState(flags)),
    manage,
    act(id, api) {
      const shop = api.flags.shop;
      if (id === "shopSign") openSign(api);
      else if (id === "shopSink") openCleanup(api);
      else if (id === "shopDecor") openDecorations(api);
      else if (id === "shopWindow") api.feedback(weather[shop.weather].view);
      else if (id.startsWith("shopPot")) garden.inspect(api, Number(id.slice("shopPot".length)));
      else if (id === "takeoutSign") openTakeout(api);
      else if (id === "shopCommission") openCommission(api);
      else if (id === "shopLedger") openLedger(api);
      else if (id === "shopSupply") openStock(api);
      else if (id === "shopKitchen" || id === "shopTray") openKitchen(api);
      else if (id === "shopDog") {
        shop.pettedDay = shop.day;
        save(api);
        api.feedback(shop.weather === "rain" ? "玉桂狗贴着小诺的袖口蹭了蹭，耳尖还带着一点雨气。" : "玉桂狗把两只爪子往前伸，让小诺挠挠下巴。");
      } else if (id.startsWith("shopGuest")) {
        openGuest(api, Number(id.slice("shopGuest".length)));
      }
    },
    drop(id, target, api) {
      if (id !== "shopTray") return false;
      if (!target?.startsWith("shopGuest")) {
        api.feedback("托盘放回柜台了。把餐点递给点单的街坊吧。");
        return false;
      }
      return deliver(api, Number(target.slice("shopGuest".length)));
    },
  };

  window.CAFE_MANAGEMENT = { scenes: { cafeShop } };
})();
