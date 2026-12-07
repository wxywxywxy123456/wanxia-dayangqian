(() => {
  "use strict";

  const weatherSupply = {
    clear: {},
    rain: { changes: { berry: 2, apple: 1, milk: 1 }, note: "下雨了，装鲜货的车比平时少。" },
    mist: { changes: { berry: 1, milk: 1, teaLeaf: 1 }, note: "薄雾压在坡道上，鲜货和红茶叶都到晚了。" },
    breeze: { changes: { apple: -1 }, note: "风大，苹果摊今天想早点收摊。" },
  };

  const arrivals = [
    {},
    { changes: { teaLeaf: -1, cinnamon: -1 }, note: "茶站今早送来了新茶叶和肉桂。" },
    { changes: { honey: -1 }, note: "蜂农带来的槐花蜜摆了两排。" },
    { changes: { bread: -1 }, note: "陈姨一早多烤了一炉厚吐司。" },
    { changes: { beans: 2 }, note: "山路上的运豆车少来了一辆。" },
    { changes: { berry: -2 }, note: "坡下今早送来了满满一筐草莓。" },
    { changes: { milk: -1, beans: -1 }, note: "鲜奶车到了，旁边还有一箱新上架的咖啡豆。" },
  ];

  function quote(goods, weather = {}, arrival = {}) {
    return Object.fromEntries(Object.entries(goods).filter(([, item]) => item.pack)
      .map(([id, item]) => [id, Math.max(1, item.cost + (weather.changes?.[id] || 0) + (arrival.changes?.[id] || 0))]));
  }

  function initialize(shop, goods) {
    if (shop.market?.day === shop.day) return false;
    if (shop.market) nextDay(shop, goods);
    else shop.market = { day: shop.day, prices: quote(goods), previous: null, notes: [] };
    return true;
  }

  function nextDay(shop, goods) {
    const weather = weatherSupply[shop.weather];
    const arrival = arrivals[(shop.day - 1) % arrivals.length];
    shop.market = {
      day: shop.day,
      prices: quote(goods, weather, arrival),
      previous: shop.market.day === shop.day - 1 ? shop.market.prices : null,
      notes: [weather.note, arrival.note].filter(Boolean),
    };
  }

  function price(shop, id) {
    return shop.market.prices[id];
  }

  function trend(shop, id) {
    const previous = shop.market.previous?.[id];
    if (previous == null) return "";
    const difference = price(shop, id) - previous;
    return difference ? `较昨${difference > 0 ? "涨" : "降"} ${Math.abs(difference)} 枚` : "";
  }

  window.CAFE_MARKET = { initialize, nextDay, price, trend };
})();
