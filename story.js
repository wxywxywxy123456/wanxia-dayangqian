(function () {
  "use strict";

  const ground = 525;
  const cafeSignX = 60;
  const prop = (id, label, kind, x, y, options = {}) => ({ id, label, kind, x, y, ...options });
  const target = (ids, text) => ({ ids, text });
  const speak = (api, speaker, text, done) => api.say([[speaker, text]], done);

  const orderMessage = "一份草莓奶油蛋糕，\n送到旧钟楼。\n记得多带几把叉子。";
  const orderText = `${orderMessage}\n\n纸角画着一颗五角星，右上角缺了一小截。`;
  const basketText = "老周，我先去终点站占桌。苹果派在篮子里，第一口给你。\n——陈姨";
  const routeText = "站台 → 花圃 → 石桥 → 终点站\n\n车库和回车道都是支线。过石桥前，要先经过花圃。";
  const patternText = "纸样上画着灯铺的左窗、拱门和右边的低钩。弯月应映在左窗上。\n\n小禾把矮凳搬到了右边。她站上去，刚好够到低钩。";
  const drawingText = "画上是旧钟楼和一张排满餐具的长桌。右下角那颗五角星缺了一小截，和第一张订单上的记号一样。";
  const receiptMessage = "等我当上店长，晚饭钟一响，就请整条街的人一起吃草莓蛋糕。\n\n小诺";
  const receiptText = `${receiptMessage}　（旁边画着一颗缺角的小星星）`;

  const cafe = {
    chapter: "序章",
    title: "咖啡馆的第一张订单",
    width: 560,
    ground,
    spawn: [180, ground],
    signNearby(x) { return Math.abs(x - cafeSignX) <= 34; },
    objective(f, opening, nearby) {
      if (opening) return opening.phase === "flip" ? "等营业牌翻过去" : "留意门缝";
      if (!f.cafeTurned) return nearby ? "长按门口的营业牌" : "走到门口的营业牌旁";
      if (!f.orderRead) return "点开地上的信封";
      if (!f.packed) return "把草莓奶油蛋糕拖进纸盒";
      if (!f.forks) return "点叉子筒，多带几把叉子";
      return "从店门出去，追上玉桂狗";
    },
    hint(f, nearby) {
      if (!f.cafeTurned) return target(["sign"], nearby ? "按住营业牌，等进度条填满。" : "点牌子或它旁边的地面，让小诺先走到牌子旁。");
      if (!f.orderRead) return target(["order"], "点地上的信封，放大后再点封蜡拆信。");
      if (!f.packed) return target(["cake", "box"], "把草莓蛋糕拖到柜台右边打开的纸盒上，再松手。");
      if (!f.forks) return target(["forks"], "点纸盒右边的叉子筒，把几把叉子装进袋子里。");
      return target(["exit"], "点最右边的店门，沿着街口追过去。");
    },
    props(f, opening, nearby) {
      const turned = f.cafeTurned || opening?.phase === "letter";
      return [
        prop("sign", turned ? "打烊牌" : nearby ? "长按营业牌" : "走近营业牌", "sign", cafeSignX, 380, {
          w: 68, h: 42, face: turned ? "打烊" : "营业", hold: !turned && !opening,
          remote: !turned, showLabel: !turned && !opening, approach: [57, ground],
        }),
        ...(!f.orderRead && turned ? [prop("order", "查看信封", "order", 135, 521, {
          interactive: !opening, remote: true, glow: !opening, showLabel: !opening,
        })] : []),
        ...(!f.packed ? [prop("cake", "草莓奶油蛋糕", "cake", 230, 437, { w: 62, h: 58, draggable: f.orderRead })] : []),
        prop("box", f.packed ? "装好的蛋糕盒" : "打开的纸盒", "box", 320, 437, { w: 66, h: 48, drop: !f.packed }),
        prop("forks", "叉子筒", "forks", 409, 438, { w: 47, h: 56 }),
        ...(!f.cafeDusk ? [prop("companion", "窗沿上的玉桂狗", "dog", 482, 392, { w: 57, h: 51 })] : []),
        prop("exit", "咖啡馆店门", "doorway", 520, 476, { w: 66, h: 81, glow: f.cafeDusk, showLabel: f.cafeDusk }),
      ];
    },
    act(id, api) {
      const f = api.flags;
      if (id === "sign") {
        if (f.cafeTurned) {
          speak(api, "小诺", "明天早点开门，给外婆的老客人留一张桌。");
        } else api.playCafeOpening();
      }
      if (id === "order") {
        api.readPaper({
          title: "订单", message: orderMessage, sealed: true, star: true, action: "收好订单",
          done: () => {
            api.note("order", "送往旧钟楼的订单", orderText);
            f.orderRead = true;
          },
        });
      }
      if (id === "cake" || id === "box") {
        if (!f.orderRead) api.feedback("先看看客人点了什么。");
        else if (!f.packed) api.feedback("按住草莓蛋糕，拖进打开的纸盒。");
        else api.feedback("纸盒里是装好的草莓奶油蛋糕。");
      }
      if (id === "companion") speak(api, "小诺", "你也想送第一张订单？等我数好叉子。");
      if (id === "forks") {
        if (!f.packed) {
          api.feedback("先把容易晃动的蛋糕装好。");
          return;
        }
        if (f.forks) {
          api.feedback("叉子已经收好了。");
          return;
        }
        f.forks = true;
        api.refresh();
        api.say([
          ["小诺", "一把、两把……多带几把。咦，钟怎么停在六点半了？"],
          ["街坊", "两杯茶。另一杯是给谁带的来着？"],
          ["小诺", "玉桂狗，等我一下！"],
        ], () => {
          f.cafeDusk = true;
          api.refresh();
          api.feedback("坡道一路暗下去。玉桂狗叼着蛋糕盒跑出了门。");
        });
      }
      if (id === "exit") {
        if (f.cafeDusk) api.go("slope", true);
        else api.feedback("送货前，先把订单和蛋糕收好。");
      }
    },
    drop(id, to, api) {
      if (id !== "cake") return;
      if (to !== "box") {
        api.feedback("纸盒在蛋糕右边。");
        return;
      }
      api.flags.packed = true;
      api.refresh();
      api.feedback("蛋糕刚好放进纸盒。");
    },
  };

  function checkedSlope(f) {
    return f.petalsLow && f.petalsUp;
  }

  function slopeLampLit(f) {
    return f.slopeLampLit ?? Boolean(f.cakeRecovered);
  }

  const slope = {
    chapter: "第一关",
    title: "樱花坡的草莓",
    width: 665,
    ground,
    spawn: [151, ground],
    objective(f) {
      if (!checkedSlope(f)) return "拨开岔口的两处落花，找到草莓的去向";
      if (!f.ladderSet) return "拖动木梯，让梯脚和梯头对上标记";
      if (f.cakeRecovered) {
        if (!slopeLampLit(f)) return f.slopeUp ? "想办法照亮露台下的路牌" : "回露台看看怎么点亮路灯";
        return f.slopeUp ? "沿木梯回到坡道" : "沿着「面包铺」路牌继续走";
      }
      if (!f.slopeUp) return "点搭好的木梯，爬上露台";
      if (!f.dogComfort) return "到栏边接回玉桂狗";
      return "扣紧蛋糕盒的盖子";
    },
    hint(f) {
      if (!checkedSlope(f)) {
        return target([!f.petalsLow && "petalsLow", !f.petalsUp && "petalsUp"].filter(Boolean),
          "划开低巷口和石阶下的落花。草莓沾着奶油，爪印往石阶上去了。");
      }
      if (!f.ladderSet) return target(["ladder", "ladderSlot"], "把坡脚的木梯拖到露台下面。上面的挂钩和下面的凹槽会吸住梯子。");
      if (f.cakeRecovered) {
        if (!slopeLampLit(f)) {
          return f.slopeUp
            ? target(["slopeLamp"], "栏杆尽头垂着一只小铜环。拉动它，看看灯光能照到哪里。")
            : target(["ladder"], "从木梯回露台，看看右边灯杆的下方。");
        }
        return f.slopeUp
          ? target(["ladder"], "点搭好的木梯，回到亮起来的路牌旁。")
          : target(["bakerySign"], "点灯下的「面包铺」路牌，沿坡继续走。");
      }
      if (!f.slopeUp) return target(["ladder"], "木梯已经扣好，点它就能上露台。");
      if (!f.dogComfort) return target(["terraceDog"], "玉桂狗在栏边抱着蛋糕盒。点它，让小诺蹲下来。");
      return target(["lid"], "点玉桂狗旁边的盒盖，把盒子扣好。");
    },
    bounds(f) {
      if (f.slopeUp) return [487, 644];
      if (f.cakeRecovered) return [16, 649];
      return [16, 487];
    },
    walkY(x, f) {
      if (f.slopeUp) return 423;
      if (f.cakeRecovered || x < 172 || x > 389) return ground;
      const rise = Math.min(x - 172, 389 - x);
      return ground - Math.floor(rise / 12) * 4;
    },
    cameraY(f) {
      return f.slopeUp ? -65 : 0;
    },
    props(f) {
      const lit = slopeLampLit(f);
      return [
        prop("petalsLow", f.petalsLow ? "低巷的落花湿痕" : "低巷的落花", "blossoms", 102, 495, { w: 68, h: 49, swipe: !f.petalsLow }),
        prop("petalsUp", f.petalsUp ? "奶油草莓和爪印" : "石阶下的落花", f.petalsUp ? "strawberry" : "blossoms", 241, 472, { w: 68, h: 52, swipe: !f.petalsUp, glow: f.petalsUp }),
        ...(checkedSlope(f) && !f.ladderSet ? [
          prop("ladderSlot", "露台下的挂钩和凹槽", "ladderSlot", 487, 467, { w: 59, h: 117, drop: true, glow: true, approach: [475, ground] }),
        ] : []),
        f.ladderSet
          ? prop("ladder", "搭好的木梯", "ladder", 487, 467, { w: 45, h: 112, approach: f.slopeUp ? [510, 423] : [473, ground], showLabel: !f.cakeRecovered })
          : prop("ladder", "坡脚的木梯", "ladder", 388, 501, { w: 95, h: 48, draggable: checkedSlope(f), approach: [388, ground] }),
        ...(checkedSlope(f) && !f.cakeRecovered ? [
          prop("terraceDog", "抱住蛋糕盒的玉桂狗", "dog", 563, 398, { w: 55, h: 52, approach: f.slopeUp ? [550, 423] : [473, ground] }),
          prop("lid", "露台栏边的盒盖", "boxLid", 624, 406, { w: 47, h: 49, glow: f.dogComfort, approach: f.slopeUp ? [606, 423] : [473, ground] }),
        ] : []),
        ...(f.slopeUp ? [prop("slopeLamp", "路灯下的小铜环", "lampPull", 642, 350, {
          w: 52, h: 54, approach: [605, 423], lit, interactive: !lit,
          glow: !lit && (f.cakeRecovered || f.noticedDarkSign),
        })] : []),
        prop("bakerySign", lit ? "前往面包铺" : "黑暗里的路牌", "sign", 601, 479, {
          w: 69, h: 47, lit, face: lit ? "面包铺" : "", showLabel: lit,
        }),
      ];
    },
    act(id, api) {
      const f = api.flags;
      if (id === "petalsLow" || id === "petalsUp") {
        const low = id === "petalsLow";
        const key = low ? "petalsLow" : "petalsUp";
        const newlyChecked = !f[key];
        f[key] = true;
        api.refresh();
        api.feedback(low
          ? "低巷里只有落花压出来的湿痕。"
          : "一颗沾着奶油的草莓。旁边的爪印顺着石阶往上。");
        if (newlyChecked && checkedSlope(f)) {
          api.move(337, ground, () => speak(api, "小诺", "栏边那片是盒盖！玉桂狗也在上面。先看看这架木梯。"));
        }
      }
      if (id === "ladderSlot") api.feedback("梯脚要落进凹槽，梯头要扣住墙上的挂钩。");
      if (id === "ladder") {
        if (!f.ladderSet) {
          api.feedback(checkedSlope(f) ? "按住木梯，把它拖到墙上的两处标记之间。" : "先拨开岔口的落花，看看该往哪一边去。");
          return;
        }
        if (f.slopeUp) {
          api.move(474, ground, () => {
            f.slopeUp = false;
            api.refresh();
            if (f.cakeRecovered && slopeLampLit(f)) api.save({ silent: true });
          });
        } else {
          api.move(522, 423, () => {
            f.slopeUp = true;
            api.refresh();
          });
        }
      }
      if (id === "terraceDog") {
        if (!f.slopeUp) {
          api.feedback("露台要从搭好的木梯上去。");
          return;
        }
        speak(api, "玉桂狗", "我想赶在天黑前带你找到路。后来我连自己的脚印都看不见了。", () => {
          f.dogComfort = true;
          api.refresh();
        });
      }
      if (id === "lid") {
        if (!f.slopeUp || !f.dogComfort) {
          api.feedback(f.slopeUp ? "先过去看看还抱着盒子的玉桂狗。" : "盒盖在露台上。");
          return;
        }
        f.slopeLampLit ??= false;
        f.cakeRecovered = true;
        f.dogFollowing = true;
        api.sound("snap");
        api.refresh();
        api.save({ silent: true });
        api.feedback(slopeLampLit(f)
          ? "盒盖扣紧了。玉桂狗朝木梯摇了摇尾巴。"
          : "盒盖扣紧了。玉桂狗朝栏杆尽头的小铜环抬了抬头。");
      }
      if (id === "slopeLamp" && f.slopeUp && !slopeLampLit(f)) {
        f.slopeLampLit = true;
        api.sound("snap");
        api.refresh();
        api.save({ silent: true });
        api.feedback("铜环碰了一下灯杆。路牌上的「面包铺」三个字亮了出来。");
      }
      if (id === "bakerySign") {
        if (!slopeLampLit(f)) {
          f.noticedDarkSign = true;
          api.feedback("路牌藏在阴影里。栏杆尽头有一只小铜环，偶尔反一点光。");
        } else if (!f.cakeRecovered) api.feedback("路牌写着「面包铺」。先把玉桂狗和蛋糕接下来。");
        else if (f.slopeUp) api.feedback("灯照着木梯下的路牌。沿原路下去就能走到牌子旁。");
        else api.go("bakery");
      }
    },
    drop(id, to, api) {
      if (id !== "ladder" || !checkedSlope(api.flags)) return;
      if (to !== "ladderSlot") {
        api.feedback("梯脚没有落进凹槽。看一下露台下面的两处标记。");
        return;
      }
      api.flags.ladderSet = true;
      api.refresh();
      api.feedback("咔嗒，梯脚和梯头都扣紧了。");
    },
  };

  const bakery = {
    chapter: "第二关",
    title: "面包铺的晚餐便签",
    width: 480,
    ground,
    spawn: [122, ground],
    objective: (f) => f.basketFound ? "带着苹果派去坡下的站台" : "看看面包铺门口的餐篮",
    hint: (f) => f.basketFound
      ? target(["tramSteps"], "点右侧石阶，老周在坡下的夜班电车旁。")
      : target(["basket"], "点橱窗下面的餐篮，读一读陈姨留的便签。"),
    props: (f) => [
      ...(!f.basketFound ? [prop("basket", "夹着便签的餐篮", "basket", 235, 486, { w: 69, h: 64, glow: true })] : []),
      prop("tramSteps", "前往站台", "steps", 411, 476, { w: 67, h: 69, glow: f.basketFound, showLabel: f.basketFound }),
    ],
    act(id, api) {
      if (id === "basket") {
        api.note("basket", "陈姨留在餐篮的便签", basketText);
        api.readPaper({
          title: "餐篮上的便签", message: basketText, action: "带上餐篮",
          done: () => {
            api.flags.basketFound = true;
            api.feedback("餐篮收好了。橱窗外，夜班电车停在坡下。");
          },
        });
      }
      if (id === "tramSteps") {
        if (api.flags.basketFound) api.go("tram");
        else api.feedback("面包铺门口还放着一只餐篮。");
      }
    },
  };

  function openRoute(api, error = "") {
    const f = api.flags;
    const a = f.tramA || "车库";
    const b = f.tramB || "回车道";
    api.panel({
      title: "夜班电车线路板",
      text: error || "翻动两个道岔。车头的纸路线图还能看清。",
      route: { a, b, error: error ? (a === "车库" ? "a" : "b") : "" },
      items: [
        { label: "第一道岔 · " + a, run() {
          f.tramA = a === "车库" ? "花圃" : "车库";
          openRoute(api);
        } },
        { label: "第二道岔 · " + b, run() {
          f.tramB = b === "回车道" ? "石桥" : "回车道";
          openRoute(api);
        } },
        { label: "发车", run() {
          api.closePanel();
          const wrong = a === "车库"
            ? "电车开进了车库。原路返回后，调整第一道岔。"
            : b === "回车道" ? "电车开到了回车道。原路返回后，调整第二道岔。" : "";
          if (wrong) {
            api.ride({ distance: a === "车库" ? 78 : 114, duration: 1600, returnToStart: true }, () => openRoute(api, wrong));
          } else {
            api.ride({ distance: 148, duration: 1850 }, () => api.go("terminus", true));
          }
        } },
      ],
    });
  }

  const tram = {
    chapter: "第二关",
    title: "终点站的苹果派",
    width: 630,
    ground,
    spawn: [116, ground],
    objective: (f) => f.basketGiven ? "接通去终点站的线路，发车赴约" : "把餐篮交给夜班司机老周",
    hint: (f) => f.basketGiven
      ? target(["route"], "点线路板，把第一道岔切到花圃、第二道岔切到石桥，再点发车。")
      : target(["driver"], "点车门旁的老周，在对话里选择把陈姨的餐篮交给他。"),
    props: (f) => [
      prop("driver", "老周", "driver", 199, 489, { w: 57, h: 66, glow: !f.basketGiven }),
      ...(f.basketGiven ? [prop("pieBasket", "老周手边的餐篮", "basket", 250, 501, { w: 40, h: 41 })] : []),
      prop("route", "线路板", "route", 318, 438, { w: 64, h: 54, glow: f.basketGiven, showLabel: f.basketGiven }),
      prop("tram", "夜班电车", "tram", 458, 452, { w: 218, h: 134, approach: [373, ground] }),
    ],
    act(id, api) {
      const f = api.flags;
      if (id === "driver") {
        if (f.basketGiven) {
          speak(api, "老周", "陈姨还等着呢。线路接好了就上车，我送你们到终点。");
          return;
        }
        api.panel({
          title: "老周",
          text: "我记得要开夜班车。可下班了，我还急着去哪儿来着？",
          items: [{
            label: "把陈姨的餐篮交给老周",
            run() {
              api.closePanel();
              f.basketGiven = true;
              api.save();
              api.refresh();
              speak(api, "老周", "陈姨每次都把这一角留给我。她还在终点站等我呢。");
            },
          }],
        });
      }
      if (id === "pieBasket") api.feedback("餐篮在老周手边，还留着陈姨的那一半。");
      if (id === "route" || id === "tram") {
        if (!f.basketGiven) {
          api.feedback("老周还站在车门口。先把餐篮交给他。");
          return;
        }
        api.note("route", "夜班电车的纸路线图", routeText);
        openRoute(api);
      }
    },
  };

  const terminus = {
    chapter: "第二关",
    title: "晚餐桌边的空椅子",
    width: 520,
    ground,
    spawn: [123, ground],
    objective: (f) => f.reunionLit ? "跟着站台灯，从站后的楼梯去灯笼巷" : "走到桌边，让陈姨和老周一起坐下",
    hint: (f) => f.reunionLit
      ? target(["lanternSteps"], "点最右边的楼梯，亮起来的灯照着灯笼巷。")
      : target(["baker", "supper"], "点桌边的陈姨。老周到了，可以把苹果派放上桌。"),
    props: (f) => [
      prop("baker", "面包师陈姨", "baker", 180, 489, { w: 57, h: 65 }),
      prop("supper", "晚餐桌和空椅子", "table", 269, 475, { w: 102, h: 71 }),
      prop("driver", "来赴约的老周", "driver", 354, 489, { w: 54, h: 65 }),
      prop("lanternSteps", "前往灯笼巷", "steps", 464, 471, { w: 68, h: 66, glow: f.reunionLit, showLabel: f.reunionLit }),
    ],
    act(id, api) {
      const f = api.flags;
      if (id === "lanternSteps") {
        if (f.reunionLit) api.go("lantern");
        else api.feedback("楼梯还在暗处。陈姨在等桌边那个人。");
        return;
      }
      if (f.reunionLit) {
        speak(api, "陈姨", "顺着站后亮起来的楼梯上去吧。钟楼还在坡顶。");
        return;
      }
      api.say([
        ["陈姨", "我把椅子擦了两遍。老周，你可算来了。"],
        ["老周", "我来晚了，你那一半还热着。"],
        ["小诺", "陈姨，您见过这张送蛋糕去钟楼的订单吗？"],
        ["陈姨", "见过。我下午从钟楼取信格拿出来的，来占桌之前放在你店门口。"],
        ["陈姨", "信格偶尔会有人放张旧信，托街坊到了日子再送。外头写着咖啡馆开张那天，我就带给你了。"],
      ], () => {
        f.reunionLit = true;
        api.refresh();
        api.feedback("两人掰开了苹果派。站台灯沿着楼梯一盏盏亮了。");
        api.move(374, ground);
      });
    },
  };

  const lampNames = { moon: "月亮", cloud: "云", star: "星星" };
  const lampIds = ["moon", "cloud", "star"];
  const lanternPositions = {
    moon: { x: 248, hookY: 373, restY: 471, hook: "左窗" },
    cloud: { x: 354, hookY: 350, restY: 471, hook: "中间的拱门" },
    star: { x: 460, hookY: 413, restY: 480, hook: "右边的低钩" },
  };

  function placeLamp(f, lamp, mount) {
    const placed = f.lampPositions || {};
    const displaced = lampIds.find((other) => other !== lamp && placed[other] === mount);
    if (displaced) {
      if (placed[lamp]) placed[displaced] = placed[lamp];
      else delete placed[displaced];
    }
    placed[lamp] = mount;
    f.lampPositions = placed;
  }

  function testLamps(api) {
    const f = api.flags;
    const placed = f.lampPositions || {};
    const missing = lampIds.filter((lamp) => !placed[lamp]);
    if (missing.length) {
      api.feedback("还要放上" + missing.map((lamp) => lampNames[lamp] + "灯").join("、") + "。");
      return;
    }
    const wrong = lampIds.filter((lamp) => placed[lamp] !== lamp);
    if (wrong.length) {
      f.lampPreview = true;
      api.refresh();
      const observations = {
        moon: "弯月照偏了，左窗上的投影对不上纸样。",
        cloud: "风从拱门穿过，可以听见挂钩轻响。",
        star: "小禾站上矮凳踮起脚，还是够不到星星。",
      };
      api.feedback(wrong.map((lamp) => observations[lamp]).join(" "));
      return;
    }
    f.lanternsLit = true;
    api.refresh();
    api.say([
      ["孟婆婆", "我托住灯底。小禾，你把最后那颗星星挂牢。"],
      ["小禾", "挂牢啦！婆婆，这张旧图是谁画的？钟楼底下还画了一张好大的桌子。"],
      ["孟婆婆", "以前一个小孩子画的。钟楼下还留着她的寄存联。"],
    ], () => {
      api.note("drawing", "旧图 · 钟楼和长桌", drawingText);
      f.drawingFound = true;
      api.save();
      api.refresh();
      api.feedback("三盏灯照亮了通往钟楼的石阶。");
    });
  }

  const lantern = {
    chapter: "第三关",
    title: "灯笼巷的两代人",
    width: 655,
    ground,
    spawn: [115, ground],
    objective(f) {
      if (!f.lanternStarReady) return "看看小禾抱着的星星灯";
      if (!f.lanternGrandma) return "把小禾的星星灯拖到婆婆的工作台上";
      if (!f.lanternsLit) return "查看纸样和矮凳，挂好三盏灯，再试亮";
      return "带着旧图，顺亮起来的石阶去钟楼";
    },
    hint(f) {
      if (!f.lanternStarReady) return target(["child"], "点灯铺门外的小禾，问问她为什么抱着一盏灯。");
      if (!f.lanternGrandma) return target(["star", "workbench"], "把小禾怀里的星星灯拖到右边婆婆的工作台上。");
      if (!f.lanternsLit) return target(["pattern", "stool", "trial"], "月亮放左窗，云放中间拱门，星星放右边低钩。摆好后点试亮。");
      return target(["towerSteps"], "点最右侧亮起来的石阶，带着旧图去钟楼。");
    },
    props(f) {
      const base = [
        prop("child", "小禾", "child", 118, 493, { w: 48, h: 61, glow: !f.lanternStarReady }),
        prop("grandma", "孟婆婆", "grandma", f.lanternGrandma ? 607 : 282, 490, { w: 48, h: 67 }),
      ];
      if (!f.lanternGrandma) {
        return base.concat([
          prop("workbench", "婆婆的工作台", "workbench", 215, 477, { w: 87, h: 61, drop: true, glow: f.lanternStarReady }),
          ...(f.lanternStarReady ? [prop("star", "小禾的星星灯", "starLantern", 141, 431, { w: 52, h: 50, draggable: true })] : []),
        ]);
      }
      const placed = f.lampPositions || {};
      const hooks = lampIds.map((id) => {
        const pos = lanternPositions[id];
        return prop(id + "Hook", pos.hook, id + "Hook", pos.x, pos.hookY, { w: 53, h: 49, drop: !f.lanternsLit, glow: f.lanternsLit });
      });
      const lamps = lampIds.map((id) => {
        const own = lanternPositions[id];
        const hook = lanternPositions[placed[id]];
        return prop(id, lampNames[id] + "灯", id + "Lantern", hook ? hook.x : own.x, hook ? hook.hookY : own.restY, {
          w: 48, h: 49, draggable: !f.lanternsLit, glow: f.lanternsLit || (f.lampPreview && placed[id] === id),
        });
      });
      return base.concat([
        prop("pattern", "左窗的纸样", "pattern", 172, 411, { w: 44, h: 50 }),
        prop("stool", "小禾搬来的矮凳", "stool", 513, 495, { w: 43, h: 42 }),
        ...(f.lanternsLit ? [
          prop("towerSteps", "前往钟楼", "steps", 589, 439, { w: 65, h: 62, glow: true, showLabel: true }),
        ] : [
          prop("trial", "试亮", "switch", 543, 419, { w: 56, h: 48, showLabel: true }),
        ]),
      ], hooks, lamps);
    },
    act(id, api) {
      const f = api.flags;
      if (id === "child" && !f.lanternStarReady) {
        speak(api, "小禾", "说好打烊后一起挂灯的。你看，我这颗星星是不是有点歪？", () => {
          f.lanternStarReady = true;
          api.refresh();
        });
        return;
      }
      if (id === "child") speak(api, "小禾", f.lanternsLit ? "从巷子另一头也能看见我们挂的星星。" : "我想站在小凳子上，自己把星星挂牢。");
      if (id === "grandma") speak(api, "孟婆婆", f.lanternGrandma ? "三盏都挂齐了，就试着点一下灯。" : "今天的灯纸收好了。我该打烊了吧？");
      if (id === "pattern") {
        api.note("pattern", "灯铺的纸样和矮凳", patternText);
        speak(api, "灯铺纸样", "纸上在左窗的位置画了一枚弯月。窗上的弯月投影要和图样对齐。");
      }
      if (id === "stool") speak(api, "小禾", "我站上小凳子，刚好能摸到右边的低钩。那颗星星我想自己挂。");
      if (id.endsWith("Hook")) {
        const spot = lanternPositions[id.slice(0, -4)];
        if (spot) speak(api, "挂灯的位置", spot.hook + "。上面留了一个挂灯的钩子。");
      }
      if (lampIds.includes(id)) api.feedback(f.lanternsLit ? lampNames[id] + "灯已经挂牢。" : "按住灯，把它拖到准备挂的位置。");
      if (id === "workbench") api.feedback("桌上还留着一圈没干的颜料。可以把小禾的灯放在这里。");
      if (id === "trial") testLamps(api);
      if (id === "towerSteps" && f.drawingFound) api.go("tower");
    },
    drop(id, to, api) {
      const f = api.flags;
      if (!f.lanternGrandma) {
        if (id !== "star") return;
        if (to !== "workbench") {
          api.feedback("把星星灯放到婆婆卷灯纸的工作台上。");
          return;
        }
        api.say([
          ["竹圈里的字", "我画好啦，等你陪我挂。"],
          ["孟婆婆", "这圈颜料还湿着。早上我还替你扶着竹圈呢。"],
          ["孟婆婆", "快去把小凳子搬来。星星我们一起挂。"],
        ], () => {
          f.lanternGrandma = true;
          api.refresh();
          api.move(350, ground);
        });
        return;
      }
      if (!lampIds.includes(id) || f.lanternsLit) return;
      const mount = to && to.endsWith("Hook") ? to.slice(0, -4) : null;
      if (!lampIds.includes(mount)) {
        api.feedback("把纸灯拖到三个挂钩中的一个。");
        return;
      }
      placeLamp(f, id, mount);
      f.lampPreview = false;
      api.refresh();
      api.feedback(lampNames[id] + "灯放到了" + lanternPositions[mount].hook + "。");
    },
  };

  const tower = {
    chapter: "终章",
    title: "记得多带几把叉子",
    width: 545,
    ground,
    spawn: [140, ground],
    objective: (f) => f.towerRead ? "带着蛋糕，去钟楼下的长桌" : "比对旧图，打开记号相同的取信格",
    hint: (f) => f.towerRead
      ? target(["feastSteps"], "点右边通往长桌的石阶，准备摆桌。")
      : target(["letterCircle", "letterFull", "letterNotch"], "打开订单夹，看旧图和第一张订单角上的小星星。点最右边那颗缺了一小截的星。"),
    props: (f) => [
      prop("letterCircle", "圆形记号的取信格", "mailboxCircle", 178, 419, { w: 67, h: 62 }),
      prop("letterFull", "完整星星记号的取信格", "mailboxFull", 268, 419, { w: 67, h: 62 }),
      prop("letterNotch", "缺角星星记号的取信格", "mailboxNotch", 358, 419, { w: 67, h: 62, glow: f.towerRead }),
      prop("feastSteps", "前往长桌", "steps", 474, 480, { w: 68, h: 58, glow: f.towerRead, showLabel: f.towerRead }),
    ],
    act(id, api) {
      const f = api.flags;
      if (id === "letterCircle") api.feedback("这个格子刻着圆圈。旧图右下角的记号有五个角。");
      if (id === "letterFull") api.feedback("这颗星星五个角都完整。订单上的星星有一小段断开了。");
      if (id === "letterNotch") {
        api.readPaper({ title: "旧钟楼的寄存联", message: receiptMessage, star: true, action: "收好寄存联",
          done: f.towerRead ? undefined : () => {
            api.note("receipt", "旧钟楼的寄存联", receiptText);
            api.say([
              ["小时候的小诺", "外婆，我帮你收完盘子了。我什么时候也能当店长呀？"],
              ["外婆", "先给你一张空订单。写一件你当上店长那天想做的事吧。"],
              ["小诺", "我写的是请大家吃蛋糕。多带几把叉子，也是我补上去的。"],
            ], () => {
              f.towerRead = true;
              api.refresh();
            });
          },
        });
      }
      if (id === "feastSteps") {
        if (f.towerRead) api.go("feast");
        else api.feedback("先找一找旧图上那颗星星的寄存联。");
      }
    },
  };

  const feast = {
    chapter: "终章",
    title: "给小诺留一块",
    width: 580,
    ground,
    spawn: [189, ground],
    objective(f) {
      if (!f.feastCake) return "把蛋糕盒拖到长桌中央";
      if (!f.feastFork) return "把叉子拖到最近的空盘旁";
      if (!f.feastStarted) return "给街坊留好椅子，开席";
      if (!f.firstSlice) return "点小禾的盘子，递出第一块蛋糕";
      if (!f.feastDone) return "把最后一块蛋糕拖到小诺的盘子";
      return "谢谢你陪小诺赴约";
    },
    hint(f) {
      if (!f.feastCake) return target(["cakeBox", "cakeTable"], "拖动左侧的蛋糕盒，放到长桌中央。");
      if (!f.feastFork) return target(["fork", "nearPlate"], "把左边的叉子拖到长桌右边最近的空盘旁。");
      if (!f.feastStarted) return target(["serve"], "点「开席」，等街坊沿着亮起来的路走过来。");
      if (!f.firstSlice) return target(["childPlate"], "点小禾面前的盘子，把第一块草莓蛋糕递给她。");
      if (!f.feastDone) return target(["slice", "noPlate"], "把桌上最后一块蛋糕拖到右边小诺的空盘里。");
      return target(["noPlate"], "点小诺的盘子，再看一遍街灯亮起的结尾。");
    },
    props(f) {
      return [
        prop("cakeTable", "长桌中央", "table", 304, 469, { w: 122, h: 57, drop: !f.feastCake, glow: !f.feastCake }),
        ...(!f.feastCake
          ? [prop("cakeBox", "要送达的蛋糕盒", "box", 176, 467, { w: 56, h: 48, draggable: true })]
          : !f.firstSlice ? [prop("cake", "摆好的草莓奶油蛋糕", "cake", 304, 431, { w: 59, h: 55 })] : []),
        ...(f.feastCake && !f.feastFork ? [
          prop("fork", "多带的一把叉子", "fork", 179, 491, { w: 43, h: 44, draggable: true }),
          prop("nearPlate", "最近的空盘", "plate", 365, 461, { w: 50, h: 45, drop: true, glow: true }),
        ] : []),
        ...(f.feastFork && !f.feastStarted ? [prop("serve", "开席", "switch", 459, 487, { w: 58, h: 49, glow: true, showLabel: true })] : []),
        ...(f.feastStarted ? [
          prop("baker", "带着苹果派的陈姨", "baker", 46, 489, { w: 44, h: 62 }),
          prop("driver", "老周", "driver", 107, 489, { w: 44, h: 62 }),
          prop("grandma", "孟婆婆", "grandma", 493, 491, { w: 45, h: 63 }),
          prop("child", "小禾", "child", 552, 497, { w: 43, h: 51 }),
          prop("childPlate", "小禾的盘子", "plate", 233, 446, { w: 47, h: 44, glow: !f.firstSlice }),
        ] : []),
        ...(f.firstSlice ? [
          prop("noPlate", "小诺的盘子", "plate", 401, 444, { w: 53, h: 47, drop: !f.feastDone, glow: true }),
          ...(!f.feastDone ? [prop("slice", "最后一块蛋糕", "slice", 304, 425, { w: 47, h: 49, draggable: true })] : []),
        ] : []),
      ];
    },
    act(id, api) {
      const f = api.flags;
      if (id === "cakeBox") api.feedback("把纸盒拖到桌面中央。");
      if (id === "cakeTable" && !f.feastCake) api.feedback("长桌腾出了位置，正好放蛋糕。");
      if (id === "fork" || id === "nearPlate") api.feedback("把叉子放到最近的空盘旁。");
      if (id === "serve") {
        f.feastStarted = true;
        api.refresh();
        api.say([
          ["陈姨", "我们把剩下的苹果派也带来了。"],
          ["小禾", "灯笼巷那三盏灯，从这里也看得到！"],
          ["小诺", "我答应过，今天请大家吃蛋糕。"],
          ["钟楼", "当——"],
        ], () => api.feedback("钟楼敲响第一声。远处，咖啡馆的灯牌也亮了回来。"));
      }
      if (id === "childPlate" || id === "child") {
        if (!f.firstSlice) {
          f.firstSlice = true;
          api.refresh();
          speak(api, "小禾", "第一块给我？那也要给你留一块。你忙了一路，快坐下来吧。");
        } else speak(api, "小禾", "谢谢小诺。蛋糕上这颗草莓给你。");
      }
      if (id === "slice" || id === "noPlate") {
        if (f.feastDone) api.finish();
        else api.feedback("把最后一块蛋糕拖到小诺面前的空盘里。");
      }
      if (id === "baker") speak(api, "陈姨", "钟楼的晚饭钟响了。我们都有地方坐。");
      if (id === "driver") speak(api, "老周", "我记得了，下了夜班就来这里。");
      if (id === "grandma") speak(api, "孟婆婆", "小禾把星星挂得牢牢的。今晚走石阶的人都有灯照路。");
    },
    drop(id, to, api) {
      const f = api.flags;
      if (id === "cakeBox" && !f.feastCake) {
        if (to !== "cakeTable") {
          api.feedback("蛋糕放在长桌中央，大家都够得着。");
          return;
        }
        f.feastCake = true;
        api.refresh();
        api.feedback("草莓奶油蛋糕平安送到了。");
      }
      if (id === "fork" && f.feastCake && !f.feastFork) {
        if (to !== "nearPlate") {
          api.feedback("把叉子放到刚才空着的盘子旁边。");
          return;
        }
        f.feastFork = true;
        api.refresh();
        api.feedback("小诺把剩下的叉子也摆好。玉桂狗跳上矮凳，望着灯亮起来的老街。");
      }
      if (id === "slice" && f.firstSlice && !f.feastDone) {
        if (to !== "noPlate") {
          api.feedback("右边那只空盘是小诺的。");
          return;
        }
        f.feastDone = true;
        api.refresh();
        api.say([
          ["小诺", "原来最后这一块是留给我的。那我也坐下啦。"],
          ["玉桂狗", "晚安，小诺。"],
        ], () => {
          api.save();
          api.finish();
        });
      }
    },
  };

  window.STORY = {
    first: "cafe",
    scenes: { cafe, slope, bakery, tram, terminus, lantern, tower, feast },
  };
})();
