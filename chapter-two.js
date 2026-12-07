(function () {
  "use strict";

  const ground = 525;
  const prop = (id, label, kind, x, y, options = {}) => ({ id, label, kind, x, y, ...options });
  const target = (ids, text) => ({ ids, text });
  const speak = (api, person, text, done) => api.say([[person, text]], done);
  const save = (api) => {
    api.refresh();
    api.save({ silent: true });
  };
  const mark = (api, key, value = true) => {
    api.flags[key] = value;
    save(api);
  };

  const teaRecipe = "先把红茶叶备到壶旁。听见壶底细细作响、看见水里浮起小泡时冲泡。倒进杯里，等热气散一散，再舀一勺蜂蜜。\n\n外婆在下面写着「蜂蜜罐的盖子记得旋紧，柜台底下的小家伙总想来闻」。";
  const marketListText = "开门要用的红茶叶还够。各带一份蜂蜜、草莓和吐司回来。\n\n蜂蜜要调茶，草莓要铺在吐司上。口袋里有七张早市券，等选齐了再一起结。";

  function chooseHeat(api, observation = "端着杯子听了一会儿，外婆似乎总等壶里有很细的声音才冲茶。") {
    api.panel({
      title: "看水壶里的泡",
      text: observation,
      items: [
        {
          label: "水面很静",
          description: "只升起一点热气",
          run: () => chooseHeat(api, "茶叶在温水里还没舒展开。可以继续烧这一壶。"),
        },
        {
          label: "浮起细泡",
          description: "壶底传来细细的响声",
          run() {
            api.closePanel();
            mark(api, "ch2TeaSteeped");
            api.sound("snap");
            api.feedback("红茶泡开了。杯里的热气散下来，可以调蜂蜜了。");
          },
        },
        {
          label: "滚起大泡",
          description: "壶盖也跟着颤动",
          run: () => chooseHeat(api, "水滚过头了。小诺把壶挪离炉子，等水声小一点再试。"),
        },
      ],
    });
  }

  const morningCafe = {
    chapter: "第二章",
    title: "雨后的第一杯",
    width: 550,
    ground,
    spawn: [162, ground],
    enter(api) {
      if (api.flags.ch2MorningIntro) return;
      api.say([
        ["小诺", "昨晚钟楼散席后下了一场雨，今天一早门框都还是凉的。外婆以前会先给自己泡一杯茶，再开门。"],
        ["玉桂狗", "窗外有谁在走？雾太厚了，我只看见一把黄伞往早市去了。"],
      ], () => mark(api, "ch2MorningIntro"));
    },
    objective(f) {
      if (!f.ch2MorningOpen) return "翻开营业牌，准备开门";
      if (!f.ch2RecipeRead) return "看看外婆夹在柜台上的食谱";
      if (!f.ch2TeaLeaves) return "把红茶叶拖到壶旁，准备冲茶";
      if (!f.ch2TeaSteeped) return "点开水壶，听听水烧到了哪一步";
      if (!f.ch2TeaFinished) return "把蜂蜜拖到热气散了的茶杯里";
      return "带上采购单，去老街早市";
    },
    hint(f) {
      if (!f.ch2MorningOpen) return target(["openMorning"], "点门边的营业牌，把它翻到营业的一面。");
      if (!f.ch2RecipeRead) return target(["oldRecipe"], "点柜台上压着的纸。配方会收进订单夹，泡茶时还能回来查。");
      if (!f.ch2TeaLeaves) return target(["teaLeaves", "morningKettle"], "把方茶罐拖到水壶上松手。也可以先点茶罐，再点水壶。");
      if (!f.ch2TeaSteeped) return target(["morningKettle"], "点壶，选「浮起细泡」。水太凉或大滚了，都能重试。");
      if (!f.ch2TeaFinished) return target(["honeyJar", "warmTea"], "茶已经倒到杯里了。把蜂蜜罐拖到杯子上，就能调好第一杯茶。");
      return target(["morningExit"], "门外的黄伞已经走远了。点店门，沿街去早市。");
    },
    props(f) {
      return [
        prop("openMorning", f.ch2MorningOpen ? "营业中" : "翻营业牌", "sign", 68, 379,
          { w: 72, h: 43, showLabel: !f.ch2MorningOpen, glow: !f.ch2MorningOpen }),
        prop("mistedWindow", f.ch2WindowCleared ? "雨后的窗" : "起雾的窗", "windowMist", 361, 290,
          { w: 88, h: 109, swipe: !f.ch2WindowCleared, clear: f.ch2WindowCleared }),
        ...(f.ch2MorningOpen && !f.ch2RecipeRead ? [
          prop("oldRecipe", "外婆的食谱", "order", 131, 441, { w: 60, h: 45, showLabel: true, glow: true }),
        ] : []),
        ...(!f.ch2TeaLeaves ? [
          prop("teaLeaves", "红茶叶", "teaTin", 193, 443, {
            w: 45, h: 49, draggable: f.ch2RecipeRead, showLabel: f.ch2RecipeRead,
          }),
        ] : []),
        prop("morningKettle", "水壶", "kettle", 262, 443, {
          w: 55, h: 56, drop: f.ch2RecipeRead && !f.ch2TeaSteeped,
          showLabel: f.ch2RecipeRead && !f.ch2TeaSteeped, glow: f.ch2TeaLeaves && !f.ch2TeaSteeped,
        }),
        ...(!f.ch2TeaFinished ? [
          prop("honeyJar", "蜂蜜", "honeyJar", 337, 443, {
            w: 44, h: 44, draggable: f.ch2RecipeRead, showLabel: f.ch2TeaSteeped,
          }),
        ] : []),
        ...(f.ch2TeaSteeped ? [
          prop("warmTea", f.ch2TeaFinished ? "泡好的蜂蜜红茶" : "温热的红茶", "teaCup", 416, 443, {
            w: 58, h: 47, drop: !f.ch2TeaFinished, glow: !f.ch2TeaFinished, showLabel: !f.ch2TeaFinished,
          }),
        ] : []),
        prop("morningExit", "去老街早市", "doorway", 487, 476,
          { w: 64, h: 87, showLabel: f.ch2TeaFinished, glow: f.ch2TeaFinished }),
      ];
    },
    act(id, api) {
      const f = api.flags;
      if (id === "openMorning") {
        if (f.ch2MorningOpen) {
          api.feedback("营业牌轻轻碰了一下门框。");
          return;
        }
        mark(api, "ch2MorningOpen");
        api.feedback("门口的铜铃响了一声。柜台上还有一页旧食谱。");
        return;
      }
      if (id === "mistedWindow") {
        if (!f.ch2WindowCleared) {
          api.note("morning-window", "雾窗上的星星", "窗上有颗手指画的小星星。玉桂狗说是小禾一早画给你的。");
          mark(api, "ch2WindowCleared");
          api.feedback("窗上的雾被擦开，露出小禾画的小星星。");
        } else speak(api, "玉桂狗", "水珠落下来的时候，那颗星星也跟着往下一点点。");
        return;
      }
      if (id === "oldRecipe") {
        api.note("grandma-tea", "外婆的蜂蜜红茶", teaRecipe);
        mark(api, "ch2RecipeRead");
        speak(api, "外婆的食谱", teaRecipe);
        return;
      }
      if (id === "morningKettle") {
        if (!f.ch2TeaLeaves) api.feedback("壶里只有水。先在柜台上找找红茶叶。");
        else if (!f.ch2TeaSteeped) chooseHeat(api);
        else api.feedback("茶已经倒好了。");
        return;
      }
      if (id === "morningExit") {
        if (f.ch2TeaFinished) api.go("morningMarket", true);
        else api.feedback("先泡好第一杯茶，带着热气出门。");
        return;
      }
      if (id === "teaLeaves" || id === "honeyJar") api.feedback("看看柜台上的食谱，照着顺序来。");
      if (id === "warmTea") api.feedback(f.ch2TeaFinished ? "杯子暖乎乎的，有一点花蜜香。" : "热气散了一些，可以加蜂蜜了。");
    },
    drop(id, to, api) {
      if (id === "teaLeaves" && to === "morningKettle" && !api.flags.ch2TeaLeaves) {
        mark(api, "ch2TeaLeaves");
        api.feedback("茶叶准备好了。现在点水壶，听听水声。");
        return true;
      }
      if (id === "honeyJar" && to === "warmTea" && api.flags.ch2TeaSteeped && !api.flags.ch2TeaFinished) {
        api.note("morning-grocery", "老街早市采购单", marketListText);
        mark(api, "ch2TeaFinished");
        api.say([
          ["玉桂狗", "蜂蜜香飘到窗边了。那把黄伞转进的是早市吧？"],
          ["小诺", "是陈姨。好让昨晚那些客人今天也有东西可点，我们去把蜂蜜、面包和草莓补齐。"],
        ], () => api.move(338, ground));
        return true;
      }
      if (id === "honeyJar") api.feedback("蜂蜜要等茶泡好后再加进杯子。");
      else api.feedback("把茶叶送到水壶旁试试。");
      return false;
    },
  };

  const marketGoods = [
    { id: "marketHoney", label: "蜂蜜", kind: "honeyJar", cost: 2, x: 162, needed: true },
    { id: "marketStrawberry", label: "草莓", kind: "strawberry", cost: 3, x: 231, needed: true },
    { id: "marketBread", label: "吐司", kind: "bread", cost: 2, x: 304, needed: true },
    { id: "marketApple", label: "苹果", kind: "apple", cost: 2, x: 377 },
    { id: "marketFlowers", label: "小花", kind: "flowerVase", cost: 2, x: 451 },
  ];
  const marketBudget = 7;

  function marketSelection(f) {
    return marketGoods.filter(item => (f.ch2MarketBasket || []).includes(item.id));
  }

  function marketCost(selection) {
    return selection.reduce((cost, item) => cost + item.cost, 0);
  }

  function openBasket(api, notice = "") {
    const selection = marketSelection(api.flags);
    const cost = marketCost(selection);
    api.panel({
      title: "早市的采购篮",
      text: notice || (selection.length ? selection.map(item => `${item.label} ${item.cost} 券`).join("、") : "篮子还是空的。把今天要用的那三样放进来。"),
      stats: [{ label: "篮内小计", value: `${cost} 券` }, { label: "早市券", value: `${marketBudget} 券` }],
      items: [
        ...selection.map(item => ({
          label: `放回${item.label}`,
          run() {
            mark(api, "ch2MarketBasket", selection.filter(added => added.id !== item.id).map(added => added.id));
            openBasket(api);
          },
        })),
        { label: "继续挑选", run: () => api.closePanel() },
      ],
    });
  }

  function payMarket(api) {
    const f = api.flags;
    const selection = marketSelection(f);
    const cost = marketCost(selection);
    const missing = marketGoods.filter(item => item.needed && !selection.includes(item)).map(item => item.label);
    if (missing.length || cost > marketBudget) {
      const feedback = missing.length ? `还差${missing.join("、")}。` : "";
      const change = cost > marketBudget ? `篮子多了 ${cost - marketBudget} 券的东西，可以先放回暂时不用的。\n` : "";
      openBasket(api, change + feedback + "结账前都可以重新挑。");
      return;
    }
    api.note("morning-market", "早市采购小票", "蜂蜜 2 券，草莓 3 券，吐司 2 券。\n\n陈姨说：当天用的先买齐。以后再照订单补货，免得把新鲜的草莓放坏。");
    mark(api, "ch2MarketBought");
    api.say([
      ["陈姨", "三样都齐了，刚好七张。草莓给你放在筐顶，回去走平路，别像昨晚一样把它们滚到坡底去。"],
      ["小诺", "前两份我想留给小禾和老周。他俩昨晚说，今天忙完还想来店里坐坐。"],
    ], () => api.go("serviceCafe", true));
  }

  const morningMarket = {
    chapter: "第二章",
    title: "黄伞下的早市",
    width: 575,
    ground,
    spawn: [220, ground],
    objective(f) {
      if (f.ch2MarketBought) return "带着已经买好的食材回咖啡馆";
      const chosen = marketSelection(f);
      return marketGoods.every(item => !item.needed || chosen.includes(item))
        ? "点陈姨的收钱匣，核一核篮子"
        : "把蜂蜜、草莓和吐司放进采购篮";
    },
    hint(f) {
      if (f.ch2MarketBought) return target(["marketPay"], "陈姨已经帮你捆好了食材。点收钱匣就能回咖啡馆。");
      const selection = marketSelection(f);
      const missing = marketGoods.filter(item => item.needed && !selection.includes(item));
      if (missing.length) return target([...missing.map(item => item.id), "marketBasket"], "拖入蜂蜜、草莓和吐司，每种一份。买错也没关系，点篮子可以放回。");
      return target(["marketBasket", "marketPay"], "对着采购单检查篮子。蜂蜜 2 券、草莓 3 券、吐司 2 券，刚好七券，再点收钱匣。");
    },
    props(f) {
      const basket = marketSelection(f);
      return [
        prop("marketList", "早市牌", "sign", 87, 423, { w: 55, h: 46 }),
        prop("marketBaker", "陈姨", "baker", 127, 488, { w: 54, h: 72 }),
        ...marketGoods.filter(item => !basket.includes(item)).map(item => prop(item.id,
          item.label, item.kind, item.x, 421, {
            w: 49, h: 41, draggable: !f.ch2MarketBought, showLabel: !f.ch2MarketBought, price: item.cost,
          })),
        prop("marketBasket", "采购篮", "basket", 268, 478, {
          w: 75, h: 45, showLabel: !f.ch2MarketBought, drop: !f.ch2MarketBought, filled: basket.length,
        }),
        prop("marketPay", f.ch2MarketBought ? "带食材回店" : "核单结账", "cashBox", 418, 478,
          { w: 87, h: 48, showLabel: true }),
      ];
    },
    act(id, api) {
      if (id === "marketBaker") {
        speak(api, "陈姨", "今天的吐司刚出炉，袋子上摸得出温度呢。你先慢慢挑，我这边有秤和算盘。");
        return;
      }
      if (id === "marketList") {
        speak(api, "早市牌", "今早的市集开到午饭前。伞下的花还有水珠，装草莓的纸袋是昨晚灯笼巷剩下的画纸。");
        return;
      }
      if (id === "marketBasket") openBasket(api);
      if (id === "marketPay") {
        if (api.flags.ch2MarketBought) api.go("serviceCafe", true);
        else payMarket(api);
      }
    },
    drop(id, to, api) {
      const item = marketGoods.find(goods => goods.id === id);
      if (!item || to !== "marketBasket" || api.flags.ch2MarketBought) {
        api.feedback("准备买的东西先放进柜台前的竹篮。");
        return false;
      }
      const selection = marketSelection(api.flags);
      if (selection.includes(item)) return false;
      selection.push(item);
      mark(api, "ch2MarketBasket", selection.map(added => added.id));
      const cost = marketCost(selection);
      api.feedback(cost <= marketBudget ? `收到篮子里了。小计 ${cost} / ${marketBudget} 券。` : `小计 ${cost} 券，超过预算。点篮子可以放回。`);
      return true;
    },
  };

  const customers = [
    {
      id: "serviceChild", request: "ch2ChildOrder", served: "ch2ChildServed",
      name: "小禾", role: "child", x: 144, order: "草莓吐司，不撒糖粉",
      wants: "plain", meal: "toast", line: "我想要草莓吐司。留住草莓的颜色就好，不撒糖粉。昨天挂灯时沾在手上的白颜料，我搓了两遍才掉呢。",
      thanks: "草莓真的还是亮亮的。晚点我来教你在营业牌上画星星。",
    },
    {
      id: "serviceDriver", request: "ch2DriverOrder", served: "ch2DriverServed",
      name: "老周", role: "driver", x: 407, order: "蜂蜜红茶，半甜",
      wants: "half", meal: "teaCup", line: "昨晚回车库时淋了雨。给我一杯蜂蜜红茶暖暖手吧，半甜就好。",
      thanks: "刚好暖手，也没盖住茶香。明天交完班，我把新来的乘客领到这条街上。",
    },
  ];
  const recipes = [
    { id: "plain", recipe: "berryToast", variant: "plain", label: "草莓吐司 · 不撒糖粉", meal: "toast", request: "ch2ChildOrder", served: "ch2ChildServed" },
    { id: "sugar", recipe: "berryToast", variant: "powder", label: "草莓吐司 · 撒糖粉", meal: "toast", request: "ch2ChildOrder", served: "ch2ChildServed" },
    { id: "half", recipe: "honeyTea", variant: "half", label: "蜂蜜红茶 · 半甜", meal: "teaCup", request: "ch2DriverOrder", served: "ch2DriverServed" },
    { id: "full", recipe: "honeyTea", variant: "full", label: "蜂蜜红茶 · 全甜", meal: "teaCup", request: "ch2DriverOrder", served: "ch2DriverServed" },
  ];

  function awaitingCount(f) {
    return customers.filter(customer => f[customer.request] && !f[customer.served]).length;
  }
  function servedCount(f) {
    return customers.filter(customer => f[customer.served]).length;
  }

  function openOrders(api) {
    const f = api.flags;
    const served = servedCount(f);
    const lines = customers.map(customer => {
      if (f[customer.served]) return `${customer.name} · 已上桌`;
      if (f[customer.request]) return `${customer.name} · ${customer.order}`;
      return `${customer.name} · 还没点单`;
    });
    api.panel({
      title: "柜台上的订单簿",
      text: lines.join("\n"),
      stats: [{ label: "已招待", value: `${served} / ${customers.length} 位` }],
      items: [{ label: "合上订单簿", run: () => api.closePanel() }],
    });
  }

  function workOnServiceRecipe(recipe, api) {
    const f = api.flags;
    const draft = f.ch2ServiceCraft?.recipeId === recipe.id ? f.ch2ServiceCraft : {
      recipeId: recipe.id, state: { index: 0, units: 0 },
    };
    f.ch2ServiceCraft = draft;
    save(api);
    api.workbench({
      recipeId: recipe.recipe, variantId: recipe.variant, title: recipe.label, state: draft.state,
      onProgress(state) {
        if (f.ch2ServiceCraft !== draft) return;
        draft.state = state;
        api.save({ silent: true });
      },
      onComplete() {
        if (f.ch2ServiceCraft !== draft) return;
        f.ch2ServiceCraft = null;
        f.ch2ServicePrepared = recipe.id;
        save(api);
        api.feedback("餐盘备好了。拖给点这道菜的客人。");
      },
      onLeave() {
        api.feedback("这份先留在制作台。点备餐台可以接着做。");
      },
    });
  }

  function prepareService(api) {
    const f = api.flags;
    const choices = recipes.filter(recipe => f[recipe.request] && !f[recipe.served]);
    if (!choices.length) {
      api.feedback(servedCount(f) === customers.length ? "两份都上桌了。看看柜台上的钥匙。" : "先问问客人想吃什么。");
      return;
    }
    const current = recipes.find(recipe => recipe.id === f.ch2ServicePrepared);
    const pending = choices.find(recipe => recipe.id === f.ch2ServiceCraft?.recipeId);
    api.panel({
      title: "备一份餐",
      text: pending
        ? `${pending.label}还在制作台上。可以接着做，或换一道从头开始。`
        : current ? `盘上是${current.label}。也可以回到制作台重做一份。` : "看清订单里的小要求，再动手做一份。",
      items: choices.map(recipe => ({
        label: recipe.label,
        description: pending === recipe ? "继续上次的制作步骤" : undefined,
        run: () => workOnServiceRecipe(recipe, api),
      })),
    });
  }

  const serviceCafe = {
    chapter: "第二章",
    title: "坐在窗边的两位客人",
    width: 555,
    ground,
    spawn: [260, ground],
    enter(api) {
      if (api.flags.ch2ServiceIntro) return;
      api.say([
        ["小诺", "雨停了，旧钟楼的报时听得比昨晚清楚。今天的第一桌，外婆会怎么招待呢？"],
        ["玉桂狗", "先问他们想吃什么。猜错了，吐司还可以放回柜台。"],
      ], () => mark(api, "ch2ServiceIntro"));
    },
    objective(f) {
      if (servedCount(f) === customers.length) return "拿起柜台上的钥匙，自己开店";
      if (f.ch2ServicePrepared) return "把备好的餐送给对的客人";
      if (f.ch2ServiceCraft) return "到备餐台，继续手上的餐点";
      if (awaitingCount(f)) return "到备餐台，照着点单要求做一份";
      return "点窗边的客人问问他们想点什么";
    },
    hint(f) {
      if (servedCount(f) === customers.length) return target(["shopKey"], "点柜台上的钥匙，可以开始自由经营咖啡馆。");
      if (f.ch2ServicePrepared) {
        const recipe = recipes.find(item => item.id === f.ch2ServicePrepared);
        const customer = customers.find(guest => guest.meal === recipe?.meal && !f[guest.served]);
        return target(["serviceTray", customer?.id].filter(Boolean), "把托盘拖给对应的客人。小禾要不撒糖粉的草莓吐司，老周要半甜蜂蜜红茶。做岔了可以点备餐台重新配。");
      }
      if (awaitingCount(f)) return target(["serviceWorkbench", "serviceOrders"], "点备餐台选菜。忘了客人的小要求，可以点订单簿再看一眼。");
      return target(customers.filter(customer => !f[customer.served]).map(customer => customer.id), "点小禾或老周，先确认他们各自的口味。");
    },
    props(f) {
      const tray = recipes.find(recipe => recipe.id === f.ch2ServicePrepared);
      const finished = servedCount(f) === customers.length;
      return [
        ...customers.map(customer => prop(
          customer.id,
          `${customer.name}${f[customer.served] ? " · 用餐中" : f[customer.request] ? " · 等餐" : ""}`,
          customer.role, customer.x, 488,
          { w: 63, h: 72, drop: f[customer.request] && !f[customer.served], showLabel: !f[customer.served] },
        )),
        prop("serviceOrders", "订单簿", "order", 221, 387,
          { w: 62, h: 46, showLabel: Boolean(awaitingCount(f)) && !tray }),
        prop("serviceWorkbench", "备餐台", "workbench", 245, 463,
          { w: 87, h: 50, showLabel: !finished }),
        ...(tray ? [
          prop("serviceTray", tray.label, tray.meal, 333, 449,
            { w: 62, h: 49, draggable: true, showLabel: true, glow: true, variant: tray.id }),
        ] : []),
        ...(finished ? [
          prop("shopKey", "接过咖啡馆钥匙", "cafeKey", 326, 435,
            { w: 66, h: 53, showLabel: true, glow: true }),
        ] : []),
      ];
    },
    act(id, api) {
      const f = api.flags;
      const customer = customers.find(guest => guest.id === id);
      if (customer) {
        if (f[customer.served]) speak(api, customer.name, customer.thanks);
        else if (f[customer.request]) speak(api, customer.name, `我点的是${customer.order}。`);
        else {
          api.note(customer.request, `${customer.name}的点单`, customer.order);
          mark(api, customer.request);
          speak(api, customer.name, customer.line);
        }
        return;
      }
      if (id === "serviceOrders") openOrders(api);
      if (id === "serviceWorkbench") prepareService(api);
      if (id === "shopKey" && servedCount(f) === customers.length) {
        api.note("first-shop-day", "留给自己的一张桌", "会有人早一点到，也会有人淋过雨才来。问问他们想喝什么，日子就从这一杯开始。");
        api.say([
          ["老周", "小诺，以后几点翻营业牌，你自己定。早点来也好，晚点来也好，我们总会看一眼窗灯。"],
          ["小禾", "门口那张旧凳子我给你擦了。要是今天还有客人，让她坐我的位置吧。"],
          ["小诺", "钥匙握在手里的时候，才觉得真的轮到我了。明天想卖什么，今晚可以慢慢想。"],
        ], () => {
          f.chapterTwoComplete = true;
          f.chapterTwoSupplierKnown = true;
          api.go("cafeShop", true);
        });
      }
    },
    drop(id, to, api) {
      const f = api.flags;
      const recipe = recipes.find(item => item.id === f.ch2ServicePrepared);
      const customer = customers.find(guest => guest.id === to);
      if (id !== "serviceTray" || !recipe || !customer || !f[customer.request] || f[customer.served]) {
        api.feedback("把这一份放到正在等餐的客人桌上。");
        return false;
      }
      if (recipe.id !== customer.wants) {
        api.feedback(`${customer.name}要的是${customer.order}。餐还在托盘上，可以送给另一位客人或重新配。`);
        return false;
      }
      f[customer.served] = true;
      f.ch2ServicePrepared = null;
      if (recipes.find(item => item.id === f.ch2ServiceCraft?.recipeId)?.served === customer.served) f.ch2ServiceCraft = null;
      save(api);
      speak(api, customer.name, customer.thanks);
      return true;
    },
  };

  window.CHAPTER_TWO = { first: "morningCafe", scenes: { morningCafe, morningMarket, serviceCafe } };
})();
