(() => {
  "use strict";

  const rent = 36;
  const cycle = 3;
  const utilities = 3;
  const stockFloat = 7;

  function initialize(shop) {
    if (shop.lease) return false;
    // Count three more trading days from an existing save, including the current day if it is still playable.
    shop.lease = { nextRent: shop.day + (shop.phase === "summary" ? cycle : cycle - 1), unpaid: 0 };
    return true;
  }

  function dueRent(shop) {
    return shop.lease && shop.phase !== "summary" && shop.day >= shop.lease.nextRent ? rent : 0;
  }

  function owes(shop) {
    return shop.lease?.unpaid || 0;
  }

  function describe(shop) {
    if (owes(shop)) return `欠费 ${owes(shop)} 枚 · ${dueRent(shop) ? "今天交租" : `第 ${shop.lease.nextRent} 天交租`}`;
    return dueRent(shop) ? `今天交租 ${rent} 枚` : `第 ${shop.lease.nextRent} 天交租 ${rent} 枚`;
  }

  function billSummary(shop) {
    const bill = shop.daily.bill;
    if (!bill) return "";
    const charges = [`水电 ${bill.utilities} 枚`, bill.rent && `房租 ${bill.rent} 枚`,
      bill.previous && `前几天欠费 ${bill.previous} 枚`].filter(Boolean).join("、");
    return `${charges}。实付 ${bill.paid} 枚${bill.unpaid
      ? `，剩下 ${bill.unpaid} 枚记账，手头先留 ${Math.min(shop.coins, stockFloat)} 枚备货。`
      : "，这一页账已经结清。"}`;
  }

  function settle(shop) {
    const rentToday = dueRent(shop);
    const previous = owes(shop);
    const total = previous + rentToday + utilities;
    const paid = shop.coins >= total ? total : Math.max(0, shop.coins - stockFloat);
    shop.coins -= paid;
    shop.lease.unpaid = total - paid;
    if (rentToday) shop.lease.nextRent = shop.day + cycle;
    shop.daily.expense += paid;
    shop.daily.bill = { rent: rentToday, utilities, previous, paid, unpaid: shop.lease.unpaid };
  }

  window.CAFE_FINANCES = { initialize, settle, owes, dueRent, describe, billSummary, rent, cycle, utilities };
})();
