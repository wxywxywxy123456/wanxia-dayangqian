(() => {
  "use strict";

  const offers = {
    clear: {
      id: "window", title: "陈姨的窗边茶点", seal: "面包章", reward: 8,
      note: "今天早点收面包架子。老周说他下班就过来，能留两份茶点吗？我的吐司想撒一点糖粉。——陈姨",
      thanks: "陈姨把面包铺的印章借给小诺。老周用指尖蘸了一点盘沿的糖粉，说末班车开过这里时，还能看见窗灯。",
      orders: [
        { guest: "baker", recipe: "berryToast", variant: "powder", arrival: "面包铺多摆了两把叉子。我来用一回你店里的。" },
        { guest: "driver", recipe: "tea", variant: "plain", arrival: "陈姨让我坐她对面。难得收车早，我可以慢慢坐会儿。" },
      ],
    },
    rain: {
      id: "umbrella", title: "檐下的两份热茶", seal: "雨伞章", reward: 10,
      note: "我把灯纸都挪到屋里了。等雨小点，我跟陈姨共撑一把伞过来。我的蜂蜜多一点，陈姨要清茶。——孟婆婆",
      thanks: "孟婆婆把伞撑在门边晾干。陈姨捧着茶说，下次下雨还想慢慢走这条路。",
      orders: [
        { guest: "grandma", recipe: "honeyTea", variant: "full", arrival: "手还有点凉。我先坐到窗边暖一暖。" },
        { guest: "baker", recipe: "tea", variant: "plain", arrival: "婆婆的伞往我这儿偏了一路，自己肩上倒淋湿了。那把伞就搁在门边吧。" },
      ],
    },
    mist: {
      id: "paperstar", title: "给小禾留个窗位", seal: "纸星章", reward: 8,
      note: "我和阿岚姐姐约好，把做好的纸星带来。吐司请留一份给我，别撒糖粉，我想看清草莓上小小的籽。——小禾",
      thanks: "小禾在蒙雾的窗上用指尖画了颗星。阿岚等水雾散开，才把真正的纸星夹上窗框。",
      orders: [
        { guest: "child", recipe: "berryToast", variant: "plain", arrival: "纸星一路装在口袋里，没压扁，你看。" },
        { guest: "courier", recipe: "tea", variant: "plain", arrival: "还剩最后一封信。喝完茶，我和小禾一起把它送出去。" },
      ],
    },
    breeze: {
      id: "letters", title: "邮差捎来的便签", seal: "邮戳章", reward: 9,
      note: "起风前我把两封取信格的回信找到啦。劳烦替老周留杯咖啡，也给孟婆婆一杯清茶，我来把信交给他们。——阿岚",
      thanks: "老周把家书拆开，替孟婆婆念了第一句。阿岚从邮袋摸出已经干透的邮戳，请小诺盖在委托背面。",
      orders: [
        { guest: "driver", recipe: "coffee", variant: "plain", arrival: "信慢一点拆。我想在出来的这点空当里，坐着读完它。" },
        { guest: "grandma", recipe: "tea", variant: "plain", arrival: "车站的风大，信我到屋里再展开。" },
      ],
    },
  };

  function initialize(shop) {
    if (shop.seals) return false;
    shop.seals = {};
    shop.commission = null;
    return true;
  }

  function active(shop) {
    const today = offers[shop.weather];
    return shop.commission?.id === today.id ? today : null;
  }

  function progress(shop, offer) {
    return shop.orders.filter(order => order.commission === offer.id && order.served).length;
  }

  function settle(api, order) {
    const shop = api.flags.shop;
    const offer = active(shop);
    if (!offer || order.commission !== offer.id || shop.commission.completed || progress(shop, offer) < offer.orders.length) return "";
    shop.commission.completed = true;
    shop.seals[offer.id] = true;
    shop.coins += offer.reward;
    shop.daily.reward = (shop.daily.reward || 0) + offer.reward;
    api.note("shop-seal-" + offer.id, "街坊印章 · " + offer.seal, offer.thanks);
    return `「${offer.title}」完成，收到 ${offer.reward} 枚谢礼和${offer.seal}。`;
  }

  function describe(shop) {
    const offer = offers[shop.weather];
    if (shop.commission?.completed) return offer.title + " · 已盖章";
    const accepted = active(shop);
    if (shop.phase === "ready") return offer.title + (accepted ? " · 已接下" : " · 新便签");
    return accepted ? `已上桌 ${progress(shop, offer)} / ${offer.orders.length} 份` : "下次开门前可查看";
  }

  function sealBook(api, back) {
    const shop = api.flags.shop;
    const entries = Object.values(offers);
    api.panel({
      title: "街坊印章",
      text: entries.map(offer => shop.seals[offer.id] ? `「${offer.seal}」\n${offer.thanks}` : `${offer.seal} · 待收集`).join("\n\n"),
      stats: [{ label: "已收集", value: `${Object.keys(shop.seals).length} / ${entries.length}` }],
      items: [{ label: "翻回今天的便签", run: back }],
    });
  }

  function open(api, describeOrder) {
    const shop = api.flags.shop;
    const offer = offers[shop.weather];
    const accepted = Boolean(active(shop));
    const done = accepted && shop.commission.completed;
    const show = () => open(api, describeOrder);
    const preparing = shop.phase === "ready";
    let text;
    if (preparing) {
      const stage = accepted ? "答应好了。两位街坊会在今天到店。" : "开门前先看看要备的食材，想接再接下便签。";
      text = [offer.note, "", ...offer.orders.map(describeOrder), "", stage, "开门后，便签会收进抽屉。"].join("\n");
    } else if (done) {
      text = offer.thanks;
    } else if (accepted) {
      const stage = shop.phase === "open" ? "委托便签已收进抽屉。等街坊点单时记好他们的口味。" : "今天已经收桌。等街坊改天再来。";
      text = stage + `\n已上桌 ${progress(shop, offer)} / ${offer.orders.length} 份。`;
    } else {
      text = "要接下一张便签，明早开门前再来看看。";
    }
    api.panel({
      title: preparing || done ? offer.title : "街坊委托",
      text,
      stats: [{ label: "谢礼", value: `${offer.reward} 枚 · ${offer.seal}` }],
      items: [
        ...(preparing ? [{ label: accepted ? "暂且放回便签" : "接下委托", run() {
          if (shop.phase !== "ready") return;
          shop.commission = accepted ? null : { id: offer.id, completed: false };
          api.save({ silent: true });
          api.refresh();
          api.sound("snap");
          show();
        } }] : []),
        { label: "翻看街坊印章", run: () => sealBook(api, show) },
      ],
    });
  }

  window.CAFE_COMMISSIONS = { initialize, active, settle, describe, open };
})();
