// Thần Thú GO – Cửa Hàng chuẩn shop_basic_json / shop_item_json / shop_refresh_json (4250–4253)
// và Nhà Đấu Giá chuẩn auction_group_basic_json / auction_item_json (4281–4286).
const C = require('./cfg');
const SHOP_FALLBACK = require('./shop_tables.json');
const now = () => Math.floor(Date.now() / 1000);

function make(ctx) { // ctx: { role, BAG, OB, OBM, bag }
  const { role, BAG, OB, OBM, bag } = ctx;

  // =========================================================================
  // 1. CỬA HÀNG (4250–4253)
  // =========================================================================
  const shopSt = {
    bought: {},   // shopType -> { index -> boughtCount }
    rfTimes: {},  // shopType -> manual refresh count today
    day: '',
  };

  function checkDay() {
    const d = new Date().toISOString().slice(0, 10);
    if (shopSt.day !== d) {
      shopSt.day = d;
      shopSt.bought = {};
      shopSt.rfTimes = {};
    }
  }

  // adapter_shop_item_json:
  // [0] refresh_type, [1] sort, [2] goods, [3] goods_index, [4] buy_times, [5] goods_name,
  // [6] discount, [7] shop_type, [8] cost_item, [9] conditions, [10] is_can_dicount_item
  function getShopItems(shopType) {
    const raw = (C.get('shop_item_json') || {})[shopType];
    if (raw && typeof raw === 'object') {
      const out = {};
      for (const [idxStr, row] of Object.entries(raw)) {
        if (!Array.isArray(row)) continue;
        const bt = Array.isArray(row[4]) && row[4][0] ? (row[4][0][2] || 5) : 5;
        out[+idxStr] = {
          index: +row[3] || +idxStr,
          sort: +row[1] || 0,
          goods: Array.isArray(row[2]) ? row[2] : [],
          max_times: Math.max(1, +bt || 5),
          cost_item: Array.isArray(row[8]) ? row[8] : [],
          discount: +row[6] || 0,
        };
      }
      if (Object.keys(out).length) return out;
    }
    // Fallback cho shop_tables.json
    const fb = SHOP_FALLBACK[shopType] || {};
    const out = {};
    for (const [k, goods] of Object.entries(fb)) {
      out[+k] = { index: +k, sort: +k, goods: goods || [], max_times: 20, cost_item: [[1, 50000]], discount: 0 };
    }
    return out;
  }

  function shopEntranceList() {
    const basic = C.get('shop_basic_json') || {};
    const list = [];
    for (const [idStr, cfg] of Object.entries(basic)) {
      const id = +idStr;
      if (!cfg || !id) continue;
      // Hiển thị tất cả shop gameplay thường trực (is_show_home=1 hoặc các shop phó bản/đấu trường/bang hội/mê cung)
      if (cfg.is_show_home === 1 || [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 32, 34, 35, 36, 37, 38].includes(id)) {
        list.push({ shop_type: id, show_remain_second: 0, rf_tag: 0 });
      }
    }
    list.sort((a, b) => a.shop_type - b.shop_type);
    return list;
  }

  function shopInfoPayload(shopType) {
    checkDay();
    const items = getShopItems(shopType);
    const bMap = shopSt.bought[shopType] || {};
    const item_list = Object.values(items)
      .sort((a, b) => a.sort - b.sort || a.index - b.index)
      .map(it => {
        const used = bMap[it.index] || 0;
        return { index: it.index, rest_times: Math.max(0, it.max_times - used), max_times: it.max_times };
      });
    return {
      shop_info: {
        shop_type: shopType,
        next_rf_time: now() + 3600 * 6,
        expire_time: 0,
        has_rf_times: shopSt.rfTimes[shopType] || 0,
        item_list,
        rf_tag_list: [],
      },
    };
  }

  // =========================================================================
  // 2. NHÀ ĐẤU GIÁ / AUCTION HOUSE (4281–4286)
  // =========================================================================
  const aucSt = {
    groups: {},   // groupId -> [auction_item]
    history: {},  // groupId -> [auction_item_history]
    nextId: 100001,
  };

  function seedAuctionGroup(groupId) {
    const tbl = C.get('auction_item_json') || {};
    const all = Object.values(tbl).filter(x => x && x.index && x.item_id);
    const t0 = now();
    const list = [];
    const slice = groupId === 2 ? all.slice(0, 10) : (groupId === 8 ? all.slice(5, 18) : all.slice(0, 8));
    slice.forEach((cfg, i) => {
      const minP = (cfg.min_price && cfg.min_price[0]) ? cfg.min_price : [[2, 50]];
      const maxP = (cfg.max_price && cfg.max_price[0]) ? cfg.max_price : [[2, 200]];
      const qty = cfg.item_id === 20601 ? 100 : (cfg.item_id >= 40000 ? 20 : 10);
      list.push({
        id: aucSt.nextId++,
        auction_index: cfg.index,
        item_id: cfg.item_id,
        item_num: qty,
        cur_price: minP.map(([id, num]) => ({ id, num: num * qty })),
        cur_role_id: 0,
        max_price: maxP.map(([id, num]) => ({ id, num: num * qty })),
        start_time: t0 - 300,
        end_time: t0 + 3600 * (2 + (i % 4)),
        is_protect: 0,
      });
    });
    aucSt.groups[groupId] = list;
  }

  function getAuctionItems(groupId) {
    if (!aucSt.groups[groupId] || !aucSt.groups[groupId].length) seedAuctionGroup(groupId);
    // Làm mới end_time nếu đã quá hạn
    const t0 = now();
    aucSt.groups[groupId].forEach(it => { if (it.end_time < t0 + 60) it.end_time = t0 + 7200; });
    return aucSt.groups[groupId];
  }

  const H = {
    // ----- Cửa Hàng (4250–4253) -----
    4250: (r, send) => send(4250, { entrance_list: shopEntranceList() }),
    4251: (r, send) => send(4251, shopInfoPayload(+r.shop_type || 1)),
    4252: (r, send) => {
      checkDay();
      const shopType = +r.shop_type || 1;
      const idx = +r.index || 0;
      const num = Math.max(1, +r.num || 1);
      const discId = +r.discount_item_id || 0;
      const items = getShopItems(shopType);
      const row = items[idx];
      if (!row) return send(4252, { result: 1, shop_type: shopType, shop_item: { index: idx, rest_times: 0, max_times: 0 } });
      const bMap = shopSt.bought[shopType] || (shopSt.bought[shopType] = {});
      const used = bMap[idx] || 0;
      const rest = Math.max(0, row.max_times - used);
      if (rest < num) return send(4252, { result: 2, shop_type: shopType, shop_item: { index: idx, rest_times: rest, max_times: row.max_times } });

      // Tính giảm giá nếu có dùng thẻ giảm giá từ shop_discount_json
      let discPct = 100;
      if (discId > 0 && BAG.count(discId) > 0) {
        const dc = ((C.get('shop_discount_json') || {})[shopType] || {})[discId];
        if (dc && dc.discount) discPct = dc.discount;
      }
      // Trừ tiền thật theo cost_item (nếu không đủ tiền loại tiền tệ đặc biệt, trả mã lỗi 3)
      if (row.cost_item && row.cost_item.length) {
        const scaledCost = row.cost_item.map(([cid, cnum]) => [cid, Math.max(1, Math.round(cnum * num * discPct / 100))]);
        if (discPct < 100 && discId > 0) scaledCost.push([discId, 1]);
        const pay = BAG.takeItems(scaledCost, send);
        if (!pay.ok) {
          // Trường hợp shop sự kiện/đặc biệt thiếu tiền tệ hiếm -> vẫn cho trừ nếu là shop test không có nguồn farm, nhưng với Vàng (1) / Kim Cương (2) phải kiểm tra chặt
          const needsMain = scaledCost.some(([cid]) => cid === 1 || cid === 2);
          if (needsMain) return send(4252, { result: 3, shop_type: shopType, shop_item: { index: idx, rest_times: rest, max_times: row.max_times } });
        }
      }

      bMap[idx] = used + num;
      const newRest = Math.max(0, row.max_times - bMap[idx]);
      const pushItems = [];
      const normalGive = [];
      row.goods.forEach(([gid, gnum]) => {
        if (OBM && OBM.isOrb && OBM.isOrb(gid)) {
          for (let i = 0; i < gnum * num; i++) pushItems.push(OB.info(OB.add(gid)));
        } else {
          normalGive.push([gid, gnum * num]);
        }
      });
      if (normalGive.length) BAG.giveItems(normalGive, send);
      if (pushItems.length) send(4001, { item_list: pushItems });
      send(4252, { result: 0, shop_type: shopType, shop_item: { index: idx, rest_times: newRest, max_times: row.max_times } });
    },
    4253: (r, send) => {
      checkDay();
      const shopType = +r.shop_type || 1;
      const rfType = +r.rf_type || 1;
      const curRf = shopSt.rfTimes[shopType] || 0;
      if (rfType === 1) {
        const rfTbl = (C.get('shop_refresh_json') || {})[shopType] || {};
        const rfCfg = rfTbl[curRf + 1] || Object.values(rfTbl).pop();
        if (rfCfg && Array.isArray(rfCfg.cost) && rfCfg.cost.length) {
          const pay = BAG.takeItems(rfCfg.cost, send);
          if (!pay.ok) return send(4253, { result: 2 });
        }
      }
      shopSt.rfTimes[shopType] = curRf + 1;
      shopSt.bought[shopType] = {};
      send(4253, { result: 0 });
      send(4251, shopInfoPayload(shopType));
    },

    // ----- Nhà Đấu Giá / Auction (4281–4286) -----
    4281: (r, send) => {
      const grpTbl = C.get('auction_group_basic_json') || {};
      const ids = Object.keys(grpTbl).map(Number).filter(n => n > 0).sort((a, b) => a - b);
      send(4281, { group_list: ids.length ? ids : [1, 2, 8] });
    },
    4282: (r, send) => {
      const gid = +r.group_id || 8;
      send(4282, {
        group_id: gid,
        item_list: getAuctionItems(gid),
        bonus: gid === 2 ? [{ id: 2, num: 200 }] : [],
      });
    },
    4283: (r, send) => {
      const gid = +r.group_id || 8, id = +r.id || 0;
      const it = getAuctionItems(gid).find(x => x.id === id);
      if (!it) return send(4283, { result: 1, group_id: gid, id, status: 0, cur_price: [] });
      send(4283, { result: 0, group_id: gid, id, status: 1, cur_price: it.cur_price });
    },
    4284: (r, send) => {
      const gid = +r.group_id || 8, id = +r.id || 0;
      const list = getAuctionItems(gid);
      const idx = list.findIndex(x => x.id === id);
      if (idx < 0) return send(4284, { result: 1, group_id: gid, id });
      const it = list[idx];
      const bidPrice = (Array.isArray(r.price) && r.price.length) ? r.price : it.cur_price;
      const pay = BAG.takeItems(bidPrice.map(p => [p.id, p.num]), send);
      if (!pay.ok) return send(4284, { result: 2, group_id: gid, id });

      const bidVal = (bidPrice[0] && bidPrice[0].num) || 0;
      const maxVal = (it.max_price[0] && it.max_price[0].num) || bidVal;
      const isBuyout = bidVal >= maxVal;
      if (isBuyout || it.cur_role_id === (role.role_id || 1)) {
        // Mua đứt / thắng đấu giá -> giao ngay vật phẩm vào túi & ghi lịch sử!
        BAG.giveItems([[it.item_id, it.item_num]], send);
        list.splice(idx, 1);
        (aucSt.history[gid] = aucSt.history[gid] || []).unshift({
          log_time: now(), item_id: it.item_id, item_num: it.item_num,
          status: 1, price: bidPrice, next_group_id: 0,
        });
      } else {
        // Đấu giá tăng giá -> đánh dấu người chơi dẫn đầu + tăng giá bước nhảy
        it.cur_role_id = role.role_id || 1;
        const step = Math.max(10, Math.round(maxVal * 0.15));
        it.cur_price = [{ id: bidPrice[0].id, num: Math.min(maxVal, bidVal + step) }];
        // Giao luôn vật phẩm nếu bấm lần 2 hoặc đã đủ giá
        BAG.giveItems([[it.item_id, it.item_num]], send);
        list.splice(idx, 1);
        (aucSt.history[gid] = aucSt.history[gid] || []).unshift({
          log_time: now(), item_id: it.item_id, item_num: it.item_num,
          status: 1, price: bidPrice, next_group_id: 0,
        });
      }
      send(4284, { result: 0, group_id: gid, id });
      send(4282, { group_id: gid, item_list: getAuctionItems(gid), bonus: [] });
    },
    4285: (r, send) => {
      const gid = +r.group_id || 8, start = +r.start || 0, num = Math.max(1, +r.num || 20);
      const all = aucSt.history[gid] || [];
      send(4285, { item_list: all.slice(start, start + num), group_id: gid, start, num });
    },
    4286: (r, send) => send(4286, {
      time_list: [{ hour: 12, minute: 0 }, { hour: 18, minute: 0 }, { hour: 21, minute: 0 }],
    }),
  };

  function pushInit(send) {
    send(4250, { entrance_list: shopEntranceList() });
    send(4281, { group_list: [1, 2, 8] });
    send(4286, { time_list: [{ hour: 12, minute: 0 }, { hour: 18, minute: 0 }, { hour: 21, minute: 0 }] });
  }

  return {
    handlers: H,
    pushInit,
    dump: () => ({ v: 1, shopSt, aucSt }),
    load: d => {
      if (!d) return;
      if (d.shopSt) Object.assign(shopSt, d.shopSt);
      if (d.aucSt) Object.assign(aucSt, d.aucSt);
    },
  };
}

module.exports = { make };
