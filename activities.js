// Thần Thú GO – Hệ thống Toàn Bộ Sự Kiện, Hoạt Động, Icon Sảnh & Thanh Toán Miễn Phí (3010–3022, 4335/4345–4347, 4741–4742, 9000–9907, 15031).
const now = () => Math.floor(Date.now() / 1000);
const toItems = l => (l || []).map(x => Array.isArray(x) ? { id: +x[0], num: +x[1] } : { id: +x.id, num: +x.num });
const toChestItems = l => (l || []).map(x => Array.isArray(x)
  ? { type: x.length >= 3 ? +x[0] : 1, id: x.length >= 3 ? +x[1] : +x[0], num: x.length >= 3 ? +x[2] : +x[1] }
  : { type: +x.type || 1, id: +x.id, num: +x.num });
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// Danh mục gói nạp chuẩn dùng chung cho VIP Charge & mọi sự kiện (miễn phí trên server riêng qua 4741/4742 & 4346->4347)
const CHARGE_CATALOG = [
  // Gói Kim Cương cơ bản (hiện trong cửa hàng Nạp VIP)
  { id: 10001, icon: 1, money: 6, first_gold: 600, normal_gold: 300, belone_act_type: 0, is_charge_show: 1 },
  { id: 10002, icon: 2, money: 30, first_gold: 3000, normal_gold: 1500, belone_act_type: 0, is_charge_show: 1 },
  { id: 10003, icon: 3, money: 68, first_gold: 6800, normal_gold: 3400, belone_act_type: 0, is_charge_show: 1 },
  { id: 10004, icon: 4, money: 128, first_gold: 12800, normal_gold: 6400, belone_act_type: 0, is_charge_show: 1 },
  { id: 10005, icon: 5, money: 328, first_gold: 32800, normal_gold: 16400, belone_act_type: 0, is_charge_show: 1 },
  { id: 10006, icon: 6, money: 648, first_gold: 64800, normal_gold: 32400, belone_act_type: 0, is_charge_show: 1 },
  // Gói sự kiện (is_charge_show: 0 -> chỉ dùng làm mã charge_id cho nút Mua trong từng sự kiện)
  { id: 10101, icon: 1, money: 6, first_gold: 600, normal_gold: 600, belone_act_type: 10, is_charge_show: 0 },
  { id: 10102, icon: 2, money: 30, first_gold: 3000, normal_gold: 3000, belone_act_type: 10, is_charge_show: 0 },
  { id: 10103, icon: 3, money: 98, first_gold: 9800, normal_gold: 9800, belone_act_type: 10, is_charge_show: 0 },
  { id: 10201, icon: 1, money: 18, first_gold: 1800, normal_gold: 1800, belone_act_type: 3, is_charge_show: 0 },
  { id: 10202, icon: 2, money: 30, first_gold: 3000, normal_gold: 3000, belone_act_type: 3, is_charge_show: 0 },
  { id: 10203, icon: 3, money: 98, first_gold: 9800, normal_gold: 9800, belone_act_type: 3, is_charge_show: 0 },
  { id: 10301, icon: 3, money: 98, first_gold: 9800, normal_gold: 9800, belone_act_type: 1, is_charge_show: 0 },
  { id: 10302, icon: 4, money: 128, first_gold: 12800, normal_gold: 12800, belone_act_type: 5, is_charge_show: 0 },
  { id: 10303, icon: 3, money: 98, first_gold: 9800, normal_gold: 9800, belone_act_type: 76, is_charge_show: 0 },
  { id: 10401, icon: 3, money: 68, first_gold: 6800, normal_gold: 6800, belone_act_type: 34, is_charge_show: 0 },
  { id: 10402, icon: 4, money: 128, first_gold: 12800, normal_gold: 12800, belone_act_type: 34, is_charge_show: 0 },
  { id: 10501, icon: 1, money: 6, first_gold: 600, normal_gold: 600, belone_act_type: 2, is_charge_show: 0 },
  { id: 10502, icon: 2, money: 30, first_gold: 3000, normal_gold: 3000, belone_act_type: 2, is_charge_show: 0 },
  { id: 10503, icon: 3, money: 68, first_gold: 6800, normal_gold: 6800, belone_act_type: 2, is_charge_show: 0 },
  { id: 10504, icon: 4, money: 128, first_gold: 12800, normal_gold: 12800, belone_act_type: 2, is_charge_show: 0 },
  { id: 10601, icon: 3, money: 68, first_gold: 6800, normal_gold: 6800, belone_act_type: 29, is_charge_show: 0 },
  { id: 10701, icon: 2, money: 30, first_gold: 3000, normal_gold: 3000, belone_act_type: 98, is_charge_show: 0 },
  { id: 10801, icon: 2, money: 30, first_gold: 3000, normal_gold: 3000, belone_act_type: 104, is_charge_show: 0 },
  { id: 10802, icon: 3, money: 68, first_gold: 6800, normal_gold: 6800, belone_act_type: 104, is_charge_show: 0 },
  { id: 10803, icon: 4, money: 128, first_gold: 12800, normal_gold: 12800, belone_act_type: 104, is_charge_show: 0 },
  { id: 10901, icon: 1, money: 6, first_gold: 600, normal_gold: 600, belone_act_type: 95, is_charge_show: 0 },
  { id: 10902, icon: 2, money: 18, first_gold: 1800, normal_gold: 1800, belone_act_type: 95, is_charge_show: 0 },
  { id: 10903, icon: 3, money: 30, first_gold: 3000, normal_gold: 3000, belone_act_type: 95, is_charge_show: 0 },
  { id: 10904, icon: 4, money: 68, first_gold: 6800, normal_gold: 6800, belone_act_type: 95, is_charge_show: 0 },
  { id: 10911, icon: 1, money: 12, first_gold: 1200, normal_gold: 1200, belone_act_type: 96, is_charge_show: 0 },
  { id: 10912, icon: 2, money: 30, first_gold: 3000, normal_gold: 3000, belone_act_type: 96, is_charge_show: 0 },
  { id: 10921, icon: 2, money: 30, first_gold: 3000, normal_gold: 3000, belone_act_type: 66, is_charge_show: 0 },
  { id: 10922, icon: 3, money: 68, first_gold: 6800, normal_gold: 6800, belone_act_type: 66, is_charge_show: 0 },
  { id: 10931, icon: 1, money: 6, first_gold: 600, normal_gold: 600, belone_act_type: 67, is_charge_show: 0 },
  { id: 10941, icon: 3, money: 68, first_gold: 6800, normal_gold: 6800, belone_act_type: 77, is_charge_show: 0 },
  { id: 10951, icon: 3, money: 68, first_gold: 6800, normal_gold: 6800, belone_act_type: 65, is_charge_show: 0 },
  { id: 10961, icon: 1, money: 6, first_gold: 600, normal_gold: 600, belone_act_type: 22, is_charge_show: 0 },
];

// Danh sách đầy đủ sự kiện phát qua gói 9000 (act_list)
const mkHead = (uid, act_type, cls, sort, entrance, icon, name, sub_type = 0, help = '') => {
  const end = now() + 86400 * 365;
  return { uid, act_type, cls, sort, entrance, icon, name, begin_time: 1, end_time: end, show_end_time: end, is_old: 1, is_extra_icon: 0, limit_lev: 1, sub_type, args: [], help };
};
function buildActHeaders() {
  const mk = mkHead;
  return [
    // Hệ thống nền (entrance=0): Giftcode & Hồi Quy Pet
    mk(4, 4, 'ActGiftCardPanel', 1, 0, '', 'Mã đổi quà'),
    mk(55, 55, 'ActHeroRollBackNewPage', 2, 0, '', 'Hồi Quy Pet'),

    // === CỤM HOẠT ĐỘNG CHÍNH (entrance=1 -> nút Hoạt Động -> ActPanel) ===
    mk(107, 7, 'ActAccumulativeLoginPage', 1, 1, 'icon_loginin_0001.png', 'Đăng Nhập 7 Ngày'),
    mk(101, 1, 'ActGrowthFundPage', 2, 1, 'icon_czjj_0001.png', 'Quỹ Trưởng Thành'),
    mk(103, 3, 'ActMonthCardPage', 3, 1, 'icon_yk_0001.png', 'Thẻ Tháng'),
    mk(105, 5, 'ActMonthFundPage', 4, 1, 'icon_word_zjj.png', 'Quỹ Tháng', 1),
    mk(122, 22, 'ActVipDailyPage', 5, 1, 'icon_word_vip_sign_0001.png', 'Quà VIP Ngày'),
    mk(109, 9, 'ActCountChargePage', 6, 1, 'icon_cumulative_0001.png', 'Tích Nạp Quà'),
    mk(156, 56, 'ActDayChargeNewPage', 7, 1, 'icon_word_mrlc.png', 'Nạp Hàng Ngày'),
    mk(102, 2, 'ActDirectBuyGiftPage2', 8, 1, 'icon_word_zglb.png', 'Gói Ưu Đãi'),
    mk(125, 25, 'ActRebateDailyPage', 9, 1, 'icon_word_ttfl.png', 'Hoàn Trả Ngày'),
    mk(195, 95, 'ActMustBuyPage', 10, 1, 'icon_word_mrbg.png', 'Quà Tất Yếu'),
    mk(1104, 104, 'ActWorthyInvestmentPage', 11, 1, 'icon_word_cztz.png', 'Siêu Đầu Tư'),

    // === CỤM SỰ KIỆN LỄ HỘI (entrance=2 -> nút Lễ Hội -> ActPanel) ===
    mk(217, 17, 'ActHappyExchangePage', 1, 2, 'icon_word_exchange_0001.png', 'Đổi Quà Vui Vẻ'),
    mk(236, 36, 'ActThemeCelebratePage', 2, 2, 'icon_word_xcqd.png', 'Lễ Hội Sôi Động'),
    mk(2109, 109, 'ActWorldTaskPage', 3, 2, 'icon_word_qmrw.png', 'Nhiệm Vụ Toàn SV'),
    mk(2105, 105, 'ActDestinyTreasurePage', 4, 2, 'icon_world_mybz.png', 'Tầm Bảo Vận Mệnh'),
    mk(259, 59, 'ActBingoPage', 5, 2, 'icon_word_bingo_0001.png', 'Túi Phúc Bingo'),
    mk(2103, 103, 'ActGridTurntablePage', 6, 2, 'icon_word_kxlz.png', 'Xúc Xắc Vui Vẻ'),
    mk(241, 41, 'ActNineBoxDialPage', 7, 2, 'icon_word_chest_reward_0001.png', '9 Ô Kho Báu'),
    mk(297, 97, 'ActChestNewPage', 8, 2, 'icon_ChestNew_0001.png', 'Rương Thần Bí'),
    mk(288, 88, 'ActLimitTimeRankPage', 9, 2, 'icon_word_limited_time_rank_0001.png', 'Đua Top Lực Chiến', 8),
    mk(277, 77, 'ActLimitWarorderPage', 10, 2, 'icon_word_xszl.png', 'Chiến Lệnh Giới Hạn'),
    mk(266, 66, 'ActOptionalGiftPage', 11, 2, 'icon_word_dzlb.png', 'Hộp Quà Tự Chọn'),
    mk(220, 20, 'ActHappyEggPanel', 12, 2, 'icon_word_dscj.png', 'Đập Trứng Vui Vẻ'),

    // === ICON RIÊNG NGOÀI SẢNH CHÍNH (Standalone) ===
    mk(318, 18, 'ActSevenDaysPanel', 1, 0, 'icon_word_dlhl.png', 'Lễ Hội 7 Ngày'),
    mk(310, 10, 'ActFirstChargePanel', 2, 0, 'icon_word_scg.png', 'Quà Nạp Đầu'),
    mk(334, 34, 'ActFightTokenPanel', 3, 0, 'icon_word_xszl.png', 'Chiến Lệnh'),
    mk(315, 15, 'ActDialPage', 4, 0, 'icon_word_zp.png', 'Vòng Quay May Mắn'),
    mk(399, 99, 'ActFreeFashionPanel', 5, 0, 'icon_word_ztdh.png', 'Thời Trang Miễn Phí'),
    mk(329, 29, 'ActFashionSellPage', 6, 5, 'icon_word_cwtm.png', 'Thời Trang Đặc Biệt'),
    mk(306, 6, 'ActLuckyCatPanel', 7, 0, 'icon_word_zcm.png', 'Mèo Chiêu Tài'),
    mk(398, 98, 'ActSevenDaysChargeGiftPanel', 8, 0, 'icon_word_jrlc.png', 'Quà Nạp 7 Ngày'),
    mk(319, 19, 'ActTimeLimitTasksPage', 9, 0, 'icon_word_xsrw.png', 'Vượt Ải Giới Hạn'),
  ];
}

// Danh sách icon hiển thị trên Sảnh Chính (gói 3010 home_icon_info)
function buildHomeIcons() {
  const mk = (id, name, pos, sort_index, pic, opts = {}) => ({
    id,
    sys_id: opts.sys_id || 0,
    name,
    pos,
    sort_index,
    pic,
    effect_ids: opts.effect_ids || '',
    is_show_time: opts.is_show_time || 0,
    panel_event: opts.panel_event || '',
    panel_args: opts.panel_args || '',
    open_time: 0,
    red_type: opts.red_type || 0,
    fatype: opts.fatype || '',
    show_flag: opts.show_flag !== undefined ? opts.show_flag : 2,
    is_panel: opts.is_panel !== undefined ? opts.is_panel : 1,
    entrance: opts.entrance || 0,
    lev: 1,
    dun_id: 0,
    panel: opts.panel || '',
  });
  return [
    // Mọi sự kiện nằm ở khu 1: hàng ngang dưới ảnh đại diện, 7 hình một hàng (vi_patch.js sửa khung). Giữ red_type=0, khung này không có ô số
    // Số thứ ba là khu, số thứ tư là thứ tự
    mk(32, 'Hoạt Động', 1, 1, 'home_btn_xshd.png', { is_panel: 2, entrance: 1, panel: 'act1' }),
    mk(33, 'Lễ Hội', 1, 2, 'home_btn_kfqd.png', { is_panel: 2, entrance: 2, panel: 'act1' }),
    mk(36, 'Sự Kiện Mới', 1, 3, 'home_btn_hlsd.png', { is_panel: 2, entrance: 4, panel: 'act1' }),
    mk(38, 'Quay Kỳ Tích', 1, 8, 'home_btn_zszp2.png', { is_panel: 1, fatype: '{93,0}', panel: 'act_miracle_dial' }),
    mk(31, '7 Ngày', 1, 4, 'home_btn_ztmb.png', { is_panel: 1, fatype: '{18,0}', panel: 'act_seven_days' }),
    mk(3, 'Nạp Đầu', 1, 5, 'home_btn_sc.png', { is_panel: 1, fatype: '{10,0}', panel: 'act_first_charge' }),
    mk(7, 'Chiến Lệnh', 1, 6, 'home_btn_cwzl.png', { is_panel: 1, fatype: '{34,0}', panel: 'act_fight_token' }),
    mk(35, 'Vòng Quay', 1, 7, 'home_btn_qjzp.png', { is_panel: 1, fatype: '{15,0}', panel: 'act_dial' }),
    mk(107, 'Thời Trang Free', 1, 9, 'home_btn_jbsz.png', { is_panel: 1, fatype: '{99,0}', panel: 'act_free_fashion' }),
    mk(9, 'Thời Trang VIP', 1, 10, 'home_btn_sztm.png', { is_panel: 2, entrance: 5, panel: 'act_fashion_sell' }),
    mk(44, 'Mèo Chiêu Tài', 1, 11, 'home_btn_zcm.png', { is_panel: 1, fatype: '{6,0}', panel: 'act_lucky_cat' }),
    mk(110, 'Quà Nạp 7 Ngày', 1, 12, 'home_btn_7rhl.png', { is_panel: 1, fatype: '{98,0}', panel: 'act_seven_days_charge' }),
    mk(2, 'Vượt Ải', 1, 13, 'home_btn_jxcc.png', { is_panel: 1, fatype: '{19,0}', panel: 'act_time_limit_tasks' }),
  ];
}

function make(ctx) {
  const { role, BAG, B, PVP, BX, getStage, getCurDun, live, myTeam } = ctx;
  // sự kiện đời 2024 (events24.js) ghép thêm vào danh sách: heads(mk) tiêu đề, reds() chấm đỏ, onCharge(id, send) khi mua gói, charges các gói
  let X = null; const actList = () => buildActHeaders().concat(X ? X.heads(mkHead) : []), cat = () => (X ? CHARGE_CATALOG.concat(X.charges.map(c => Object.assign({ icon: 1, first_gold: c.money * 100, normal_gold: c.money * 100, belone_act_type: 504, is_charge_show: 0 }, c))) : CHARGE_CATALOG);

  const st = {
    regTime: now(),
    day: '',
    clientCfg: {},
    // Nạp & Tiêu (miễn phí trên server riêng)
    boughtCharges: [],
    totalCharge: 0,
    dayCharge: 0,
    chargeDays: 1,
    spentGold: 0,
    loginDays: 1,
    // Trạng thái từng sự kiện
    growthBought: 0,
    growthDrawn: [],
    limitGrowthBought: 0,
    limitGrowthDrawn: [],
    monthCards: { 1: { rest: 0, drawnDay: '' }, 2: { rest: 0, drawnDay: '' }, 3: { rest: 0, drawnDay: '' } },
    monthFundBought: 0,
    monthFundDrawn: [],
    loginGiftDrawn: [],
    h5LoginDrawn: [],
    firstChargeDone: 0,
    firstChargeDrawn: 0,
    vipDailyDrawn: { 1: '', 2: '', 3: '' },
    vipSharedDay: '',
    countChargeGiftDrawn: 0,
    countChargeDrawn: [],
    sumChargePushDrawn: [],
    dayChargeDrawn: '',
    daySumChargeDrawn: [],
    littleChargeDrawn: [],
    littleChargeBigDrawn: 0,
    dayRebateDrawn: [],
    dayRebateNewDrawn: [],
    singleRebateDrawn: {},
    directChargeBought: {},
    directChargeAccDrawn: 0,
    // 7 Ngày
    sevenDayTasksDrawn: {}, // "day_assort_taskId" -> 1
    sevenDayBought: {},     // "day_assort_taskId" -> count
    sevenDayScore: 0,
    sevenDayChestsDrawn: [],
    // Vượt ải giới hạn
    limitPassStep: 0,
    // Chiến lệnh / Battle Pass
    warorderType: 0, // 0=basic, 1=adv, 2=super
    warorderLv: 1,
    warorderExp: 0,
    warorderGiftDrawn: 0,
    warorderTasksDrawn: [],
    warorderBasicDrawn: [],
    warorderAdvDrawn: [],
    battlePassUnlocked: 0,
    battlePassBasicDrawn: [],
    battlePassExtraDrawn: [],
    limitWarTheme: 1,
    limitWarBought: 0,
    limitWarBasicDrawn: [],
    limitWarAdvDrawn: [],
    // Vòng quay & Mèo Chiêu Tài & Đổi Quà
    dialScore: { 1: 0, 2: 0 },
    dialScoreDrawn: { 1: [], 2: [] },
    dialLogs: { 1: [], 2: [] },
    moneyDialTimes: 5,
    moneyDialGot: [],
    moneyDialLogs: [],
    fortuneCatCount: 0,
    fortuneCatLogs: [],
    exchangeGiftDrawn: 0,
    exchangeBought: {},
    newExchangeBought: {},
    // Thời trang sự kiện
    freeFashionDrawn: [],
    fashionSellBought: 0,
    fashionSellDrawn: 0,
    // Nhiệm vụ / Lễ hội / Toàn server / Sưu tầm
    celebrateDrawn: [],
    actTaskDrawn: [],
    globalTaskDrawn: [],
    worldTaskDrawn: [],
    optTaskDrawn: [],
    collectDrawn: 0,
    // Gói đặc biệt
    mustBuyBought: {},
    mustBuyFreeDrawn: [],
    mustBuyAllDrawn: [],
    privGiftBought: {},
    sevenDayChargeBought: 0,
    sevenDayChargeDrawn: [],
    worthyPagesBought: [],
    worthyDaysDrawn: {},
    worthyThemeDrawn: 0,
    optGiftSelected: {},
    optGiftDrawn: [],
    luckyGiftBought: [],
    luckyGiftDrawn: [],
    themeChargeCur: 1,
    themeChargeDrawn: [],
    themeChargeShop: {},
    // 9 Ô Kho Báu & Rương Mới
    nineBoxLayer: 1,
    nineBoxOpened: [],
    chestNewFloor: 1,
    chestNewBigChoice: 1,
    chestNewOpened: [],
    // Mời bạn & Hoa & Khác
    inviteCodeUsed: 0,
    inviteDrawn: [],
    flowersSent: 0,
    flowersDrawn: 0,
    achShareDrawn: [],
    rankTaskDrawn: [],
    rankGiftBought: {},
  };

  function checkDay() {
    const d = new Date().toISOString().slice(0, 10);
    if (st.day !== d) {
      if (st.day) {
        st.loginDays = Math.min(30, (st.loginDays || 1) + 1);
        if (st.dayCharge > 0) st.chargeDays = Math.min(30, (st.chargeDays || 1) + 1);
      }
      st.day = d;
      st.dayCharge = 0;
      st.daySumChargeDrawn = [];
      st.dayChargeDrawn = '';
    }
  }

  const getRoleLev = () => (role && role.lev) || 1;
  const getVipLev = () => (BX && BX.vipLevNow ? BX.vipLevNow() : (role && role.vip_lev) || 0);
  const getStageNow = () => (getStage ? getStage() : 1);
  const getHeroCount = () => (live ? live().length : 1);
  const getPowerNow = () => (PVP && PVP.teamPower ? PVP.teamPower() : (role && role.power) || 0);

  // ===== HỆ THỐNG NẠP MIỄN PHÍ / VOUCHER (4345, 4346, 4347, 4335, 4741, 4742) =====
  function chargeListMsg() {
    return cat().map(c => ({
      id: c.id, icon: c.icon, money: c.money,
      is_bought: st.boughtCharges.includes(c.id) ? 1 : 0,
      first_gold: c.first_gold, normal_gold: c.normal_gold,
      belone_act_type: c.belone_act_type, is_charge_show: c.is_charge_show,
    }));
  }

  function completeCharge(chargeId, send) {
    checkDay();
    const id = +chargeId || 10001;
    const cfg = cat().find(x => x.id === id) || { id, money: 30, first_gold: 3000, normal_gold: 3000 };
    const first = !st.boughtCharges.includes(id);
    if (first) st.boughtCharges.push(id);
    const goldGain = first ? cfg.first_gold : cfg.normal_gold;
    const real = cfg.vip || cfg.money, vipExp = real * 10;

    st.totalCharge += real;
    st.dayCharge += real;
    st.firstChargeDone = 1;
    st.moneyDialTimes = (st.moneyDialTimes || 0) + 2;

    // Mở khóa sự kiện tương ứng charge_id!
    if (id === 10301) st.growthBought = 1;
    if (id === 10302) st.monthFundBought = 1;
    if (id === 10303) st.limitGrowthBought = 1;
    if (id === 10201) { st.monthCards[1].rest = Math.max(st.monthCards[1].rest, 7); ensureRoleAttr(23, 1); }
    if (id === 10202) { st.monthCards[2].rest = Math.max(st.monthCards[2].rest, 30); ensureRoleAttr(24, 1); }
    if (id === 10203) { st.monthCards[3].rest = Math.max(st.monthCards[3].rest, 180); ensureRoleAttr(25, 1); }
    if (id === 10401) { st.warorderType = Math.max(st.warorderType, 1); }
    if (id === 10402) { st.warorderType = 2; st.warorderLv = Math.min(30, st.warorderLv + 10); }
    if (id === 10601) st.fashionSellBought = 1;
    if (id === 10701) st.sevenDayChargeBought = 1;
    if (id === 10801 && !st.worthyPagesBought.includes(1)) st.worthyPagesBought.push(1);
    if (id === 10802 && !st.worthyPagesBought.includes(2)) st.worthyPagesBought.push(2);
    if (id === 10803 && !st.worthyPagesBought.includes(3)) st.worthyPagesBought.push(3);
    if (id >= 10501 && id <= 10504) {
      const idx = id - 10500;
      st.directChargeBought[idx] = (st.directChargeBought[idx] || 0) + 1;
    }
    if (id >= 10901 && id <= 10904) {
      const idx = id - 10900;
      st.mustBuyBought[idx] = (st.mustBuyBought[idx] || 0) + 1;
    }
    if (id >= 10911 && id <= 10914) {
      const idx = id - 10910;
      st.privGiftBought[idx] = (st.privGiftBought[idx] || 0) + 1;
    }
    if (id === 10921 || id === 10922) {
      const idx = id - 10920;
      if (!st.optGiftDrawn.includes(idx)) st.optGiftDrawn.push(idx);
    }
    if (id === 10931 && !st.luckyGiftBought.includes(1)) st.luckyGiftBought.push(1);
    if (id === 10941) st.limitWarBought = 1;
    if (id === 10951) st.battlePassUnlocked = 1;
    if (X) X.onCharge(id, send);

    BAG.giveItems([[2, goldGain], [6, vipExp]], send);
    if (send) {
      send(4347, { id });
      send(4345, { charge_list: chargeListMsg() });
      pushNoticeList(send);
    }
  }

  function ensureRoleAttr(key, val) {
    let a = role.attr_list.find(x => x.key === key);
    if (!a) role.attr_list.push({ key, value: val });
    else a.value = val;
  }

  // ===== ĐỊNH NGHĨA DỮ LIỆU TỪNG SỰ KIỆN =====
  const GROWTH_TASKS = [
    { task_id: 1, target: 10, reward: [[2, 1000], [10006, 2]] },
    { task_id: 2, target: 20, reward: [[2, 1500], [20601, 5000]] },
    { task_id: 3, target: 30, reward: [[2, 2000], [10006, 5]] },
    { task_id: 4, target: 40, reward: [[2, 3000], [10055, 5]] },
    { task_id: 5, target: 50, reward: [[2, 4000], [13002, 2]] },
    { task_id: 6, target: 65, reward: [[2, 5000], [10006, 10]] },
    { task_id: 7, target: 80, reward: [[2, 6000], [21300, 10000]] },
    { task_id: 8, target: 100, reward: [[2, 8000], [41001, 10]] },
    { task_id: 9, target: 120, reward: [[2, 10000], [41002, 10]] },
    { task_id: 10, target: 150, reward: [[2, 15000], [10153, 5]] },
  ];

  const LOGIN_GIFTS = [
    { day: 1, reward: [[1, 2, 1000], [1, 10006, 5]] },
    { day: 2, reward: [[1, 2, 1500], [1, 20601, 5000]] },
    { day: 3, reward: [[1, 2, 2000], [1, 10055, 5]] },
    { day: 4, reward: [[1, 2, 2500], [1, 21201, 5000]] },
    { day: 5, reward: [[1, 2, 3000], [1, 21300, 5000]] },
    { day: 6, reward: [[1, 2, 4000], [1, 10153, 2]] },
    { day: 7, reward: [[1, 2, 8888], [1, 10006, 20], [1, 61001, 1]] },
  ];

  const MONTH_CARDS = [
    { type: 1, name: 'Thẻ Tuần Đặc Quyền', icon: 'icon_yk_0001.png', charge_id: 10201, reward: [[2, 300], [10006, 1]], buy_reward: [[2, 1800]], total_reward: [[2, 3900]], desc: 'Nhận 300 Kim Cương & 1 Vé Gacha mỗi ngày trong 7 ngày' },
    { type: 2, name: 'Thẻ Tháng Chí Tôn', icon: 'icon_yk_0001.png', charge_id: 10202, reward: [[2, 600], [10006, 2]], buy_reward: [[2, 3000]], total_reward: [[2, 21000]], desc: 'Nhận 600 Kim Cương & 2 Vé Gacha mỗi ngày + Mở Bỏ Qua Trận & x3' },
    { type: 3, name: 'Thẻ Vĩnh Viễn Hoàng Kim', icon: 'icon_yk_0001.png', charge_id: 10203, reward: [[2, 1200], [10055, 2]], buy_reward: [[2, 9800]], total_reward: [[2, 99999]], desc: 'Nhận 1200 Kim Cương & 2 Vé Thần Bí mỗi ngày' },
  ];

  const COUNT_CHARGE_TIERS = [
    { index: 1, total_charge: 6, reward: [[2, 1000], [10006, 5]] },
    { index: 2, total_charge: 30, reward: [[2, 2000], [10006, 10], [20601, 10000]] },
    { index: 3, total_charge: 68, reward: [[2, 3500], [10055, 10], [21300, 10000]] },
    { index: 4, total_charge: 128, reward: [[2, 5000], [10153, 5], [71161, 1]] },
    { index: 5, total_charge: 328, reward: [[2, 10000], [41001, 20], [71162, 1]] },
    { index: 6, total_charge: 648, reward: [[2, 20000], [41002, 30], [71163, 1], [71164, 1]] },
  ];

  const DIRECT_ITEMS = [
    { index: 1, name: 'Gói Tân Thủ Kim Cương', desc: 'Mua bằng Kim Cương', charge_id: 0, buy_cost: [[2, 100]], max_num: 10, discount: 20, reward: [[10006, 5], [20601, 5000], [27, 500000]] },
    { index: 2, name: 'Gói Nguyên Liệu Trainer', desc: 'Mua bằng Kim Cương', charge_id: 0, buy_cost: [[2, 300]], max_num: 10, discount: 30, reward: [[21300, 10000], [21301, 200], [21201, 10000], [21102, 500]] },
    { index: 3, name: 'Gói Thời Trang Đỏ', desc: 'Mua bằng Kim Cương', charge_id: 0, buy_cost: [[2, 500]], max_num: 5, discount: 25, reward: [[61001, 1], [62001, 1], [63001, 1], [64001, 1]] },
    { index: 4, name: 'Gói Ưu Đãi Đặc Biệt I', desc: 'Gói trực tiếp', charge_id: 10501, buy_cost: [], max_num: 5, discount: 10, reward: [[2, 1200], [10006, 10], [10055, 5]] },
    { index: 5, name: 'Gói Ưu Đãi Đặc Biệt II', desc: 'Gói trực tiếp', charge_id: 10502, buy_cost: [], max_num: 5, discount: 15, reward: [[2, 3600], [10153, 5], [21501, 2]] },
    { index: 6, name: 'Gói Thần Thú Origin', desc: 'Gói trực tiếp', charge_id: 10503, buy_cost: [], max_num: 5, discount: 20, reward: [[41001, 15], [41002, 15], [41003, 15]] },
  ];

  const DIAL_POOL_1 = [
    { index: 1, weight: 20, item: [[1, 1, 200000]] },
    { index: 2, weight: 18, item: [[1, 27, 300000]] },
    { index: 3, weight: 15, item: [[1, 20601, 2000]] },
    { index: 4, weight: 12, item: [[1, 10006, 2]] },
    { index: 5, weight: 12, item: [[1, 21201, 3000]] },
    { index: 6, weight: 10, item: [[1, 21300, 3000]] },
    { index: 7, weight: 8, item: [[1, 2, 500]] },
    { index: 8, weight: 5, item: [[1, 10055, 3]] },
  ];
  const DIAL_POOL_2 = [
    { index: 1, weight: 20, item: [[1, 2, 800]] },
    { index: 2, weight: 18, item: [[1, 10006, 5]] },
    { index: 3, weight: 15, item: [[1, 10055, 5]] },
    { index: 4, weight: 12, item: [[1, 13002, 2]] },
    { index: 5, weight: 12, item: [[1, 21301, 50]] },
    { index: 6, weight: 10, item: [[1, 10153, 3]] },
    { index: 7, weight: 8, item: [[1, 41001, 5]] },
    { index: 8, weight: 5, item: [[1, 71161, 1]] },
  ];
  const DIAL_SCORES = [
    { score: 50, item_list: [[2, 500], [10006, 3]] },
    { score: 150, item_list: [[2, 1000], [10055, 5]] },
    { score: 300, item_list: [[2, 2000], [10153, 3]] },
    { score: 500, item_list: [[2, 5000], [41001, 10], [41002, 10]] },
  ];

  const EXCHANGES = [
    { index: 1, cost: [[2, 200]], item: [[10006, 5]], total: 20 },
    { index: 2, cost: [[2, 500]], item: [[10055, 5]], total: 20 },
    { index: 3, cost: [[2, 300]], item: [[21300, 10000], [21301, 100]], total: 20 },
    { index: 4, cost: [[2, 400]], item: [[21201, 20000], [21202, 5000]], total: 20 },
    { index: 5, cost: [[2, 500]], item: [[21102, 1000], [21103, 1000], [21104, 1000]], total: 20 },
    { index: 6, cost: [[2, 1000]], item: [[41001, 10], [41002, 10]], total: 10 },
    { index: 7, cost: [[2, 1000]], item: [[41003, 10], [41004, 10]], total: 10 },
    { index: 8, cost: [[2, 1000]], item: [[41005, 10], [41006, 10]], total: 10 },
  ];

  const SEVEN_DAY_CHESTS = [
    { index: 1, score: 20, card_id: 0, items: [[2, 1000], [10006, 5]], icon: '' },
    { index: 2, score: 40, card_id: 0, items: [[2, 2000], [20601, 10000]], icon: '' },
    { index: 3, score: 60, card_id: 0, items: [[2, 3000], [10055, 10]], icon: '' },
    { index: 4, score: 80, card_id: 0, items: [[2, 5000], [71161, 1], [71162, 1]], icon: '' },
    { index: 5, score: 100, card_id: 1460105, items: [[2, 10000], [10153, 10], [41001, 20]], icon: '' },
  ];

  function buildSevenDayAssorts(day) {
    const d = Math.max(1, Math.min(7, +day || 1));
    const lev = getRoleLev(), stg = getStageNow(), cnt = getHeroCount();
    const mkTask = (assort, id, desc, cur, need, reward, panel = '') => {
      const key = `${d}_${assort}_${id}`;
      const status = st.sevenDayTasksDrawn[key] ? 2 : (cur >= need ? 1 : 0);
      return { task_id: id, panel, desc, finish_num: Math.min(cur, need), need_num: need, status, reward: toItems(reward) };
    };
    const mkGift = (assort, id, desc, price, gift, total = 5, discount = 50) => {
      const key = `${d}_${assort}_${id}`;
      const used = st.sevenDayBought[key] || 0;
      return { task_id: id, limit_vip: 0, discount, desc, price: toItems(price), gift: toItems(gift), rest_times: Math.max(0, total - used), total_times: total };
    };
    return [
      {
        assort_id: 1, title: `Phúc Lợi Ngày ${d}`, type: 1,
        task_list: [
          mkTask(1, 1, `Đăng nhập Ngày ${d}`, Math.max(st.loginDays, d), d, [[2, 500 * d], [10006, 2 + d]]),
          mkTask(1, 2, `Đạt cấp Huấn Luyện Viên Lv.${d * 5}`, lev, d * 5, [[2, 400 * d], [20601, 2000 * d]]),
          mkTask(1, 3, `Vượt ải Chính Tuyến ${d * 2}`, stg, d * 2, [[1, 100000 * d], [27, 100000 * d]]),
        ],
        gift_list: [],
      },
      {
        assort_id: 2, title: 'Bồi Dưỡng Pet', type: 1,
        task_list: [
          mkTask(2, 1, `Sở hữu ${d * 2} Pokémon`, cnt, d * 2, [[10006, 3 + d], [27, 150000 * d]]),
          mkTask(2, 2, `Nâng Lực Chiến đạt ${d * 50000}`, getPowerNow(), d * 50000, [[21201, 3000 * d], [21300, 3000 * d]]),
          mkTask(2, 3, `Sở hữu Tài nguyên đột phá`, Math.max(lev, 10), 1, [[20601, 3000 * d], [10012, 5000 * d]]),
        ],
        gift_list: [],
      },
      {
        assort_id: 3, title: 'Cửa Hàng Nửa Giá', type: 2,
        task_list: [],
        gift_list: [
          mkGift(3, 1, `Gói Vé Gacha Ngày ${d}`, [[2, 200]], [[10006, 10], [10055, 3]], 3, 50),
          mkGift(3, 2, `Gói Châu Báu Trainer Ngày ${d}`, [[2, 300]], [[21300, 15000], [21301, 100], [21501, 1]], 3, 50),
          mkGift(3, 3, `Gói Thời Trang Ngày ${d}`, [[2, 500]], [[61000 + d, 1], [21102, 500]], 2, 40),
        ],
      },
    ];
  }

  const FREE_FASHION_TASKS = [
    { task_index: 1, desc: 'Đăng nhập game nhận thưởng', need: 1, cur: () => st.loginDays, reward: [[61001, 1], [2, 500]] },
    { task_index: 2, desc: 'Đạt Huấn Luyện Viên Lv.10', need: 10, cur: () => getRoleLev(), reward: [[62001, 1], [21102, 300]] },
    { task_index: 3, desc: 'Vượt ải Chính Tuyến 5', need: 5, cur: () => getStageNow(), reward: [[63001, 1], [21103, 300]] },
    { task_index: 4, desc: 'Sở hữu 5 Pokémon', need: 5, cur: () => getHeroCount(), reward: [[64001, 1], [21104, 300]] },
    { task_index: 5, desc: 'Đạt Huấn Luyện Viên Lv.30', need: 30, cur: () => getRoleLev(), reward: [[61002, 1], [2, 1500]] },
    { task_index: 6, desc: 'Vượt ải Chính Tuyến 15', need: 15, cur: () => getStageNow(), reward: [[62002, 1], [10006, 10]] },
  ];

  const CELEBRATE_TASKS = [
    { group: 1, index: 1, desc: 'Đăng nhập Lễ Hội', need: 1, cur: () => st.loginDays, reward: [[2, 1000], [10006, 5]] },
    { group: 1, index: 2, desc: 'Đạt cấp Lv.20', need: 20, cur: () => getRoleLev(), reward: [[2, 1500], [20601, 10000]] },
    { group: 1, index: 3, desc: 'Vượt ải 10', need: 10, cur: () => getStageNow(), reward: [[2, 2000], [21300, 10000]] },
    { group: 1, index: 4, desc: 'Sở hữu 10 Pokémon', need: 10, cur: () => getHeroCount(), reward: [[2, 3000], [10055, 10]] },
    { group: 1, index: 5, desc: 'Đạt Lực Chiến 500,000', need: 500000, cur: () => getPowerNow(), reward: [[2, 5000], [41001, 15]] },
  ];

  const WORLD_TASKS = [
    { task_index: 1, desc: 'Toàn Server đăng nhập', need: 1, cur: () => st.loginDays, reward: [[2, 1000], [10006, 5]] },
    { task_index: 2, desc: 'Toàn Server vượt ải', need: 5, cur: () => getStageNow(), reward: [[2, 2000], [21201, 10000]] },
    { task_index: 3, desc: 'Toàn Server bồi dưỡng Pet', need: 5, cur: () => getHeroCount(), reward: [[2, 3000], [21300, 10000]] },
    { task_index: 4, desc: 'Toàn Server đạt mốc VIP', need: 1, cur: () => Math.max(1, getVipLev()), reward: [[2, 5000], [10153, 5]] },
  ];

  const WARORDER_TASKS = [
    { type: 1, task_id: 1, desc: 'Đăng nhập hôm nay', need: 1, cur: () => st.loginDays, reward: [[2, 200]], exp: 500 },
    { type: 1, task_id: 2, desc: 'Vượt ải Chính Tuyến', need: 3, cur: () => getStageNow(), reward: [[1, 100000]], exp: 500 },
    { type: 2, task_id: 3, desc: 'Đạt Lv.20', need: 20, cur: () => getRoleLev(), reward: [[10006, 3]], exp: 1000 },
    { type: 2, task_id: 4, desc: 'Sở hữu 6 Pokémon', need: 6, cur: () => getHeroCount(), reward: [[20601, 5000]], exp: 1000 },
  ];

  function buildWarorderInfo(uid) {
    const lvList = [];
    for (let lv = 1; lv <= 30; lv++) {
      const unlocked = st.warorderLv >= lv;
      const bStatus = st.warorderBasicDrawn.includes(lv) ? 2 : (unlocked ? 1 : 0);
      const aStatus = st.warorderAdvDrawn.includes(lv) ? 2 : (unlocked && st.warorderType > 0 ? 1 : 0);
      lvList.push({
        lv, exp: lv * 500,
        basic_reward: toItems([[2, 200 + lv * 50], [20601, 1000 * lv]]),
        basic_status: bStatus,
        adv_reward: toItems(lv % 5 === 0 ? [[10006, 10], [41001 + ((lv / 5 - 1) % 6), 10]] : [[2, 500 + lv * 100], [21300, 2000 * lv]]),
        adv_status: aStatus,
        buy_price: toItems([[2, 200]]),
        is_big_reward: lv % 5 === 0 ? 1 : 0,
      });
    }
    return {
      result: 0, uid: +uid || 334,
      lv_list: lvList,
      act_warorder_charge_info: [
        { type: 1, name: 'Chiến Lệnh Cao Cấp', charge_id: 10401, reward_list: toItems([[2, 6800], [10006, 20]]), gift_list: toItems([[10055, 10]]) },
        { type: 2, name: 'Chiến Lệnh Chí Tôn (+10 Cấp)', charge_id: 10402, reward_list: toItems([[2, 12800], [41001, 20]]), gift_list: toItems([[61002, 1]]) },
      ],
      charge_type: st.warorderType,
      gift_status: st.warorderGiftDrawn ? 2 : (st.warorderType > 0 ? 1 : 0),
      task_list: WARORDER_TASKS.map(t => {
        const cur = t.cur();
        const done = st.warorderTasksDrawn.includes(t.task_id);
        return {
          type: t.type, task_id: t.task_id, task_desc: t.desc, task_redirect: '',
          task_event: '', task_value: t.need, cur_value: Math.min(cur, t.need),
          status: done ? 2 : (cur >= t.need ? 1 : 0),
          reward: toItems(t.reward),
        };
      }),
      type_list: [
        { type: 1, end_time: now() + 86400 * 30 },
        { type: 2, end_time: now() + 86400 * 30 },
      ],
      warorder_exp_item_id: 2,
    };
  }

  function buildDialType(type) {
    const pool = type === 2 ? DIAL_POOL_2 : DIAL_POOL_1;
    return {
      type,
      score_reward_list: DIAL_SCORES.map(s => ({ score: s.score, item_list: toItems(s.item_list) })),
      score_draw_list: st.dialScoreDrawn[type] || [],
      dial_item_list: pool.map(p => ({ index: p.index, weight: p.weight, item: toChestItems(p.item) })),
      score: st.dialScore[type] || 0,
      one_cost: toItems([[2, type === 2 ? 200 : 50]]),
      ten_cost: toItems([[2, type === 2 ? 1800 : 450]]),
      need_vip: 0, vip_discount: 100,
      draw_log_list: (st.dialLogs[type] || []).slice(-10),
      next_refresh_cost: toItems([[2, 50]]),
      single_score: type === 2 ? 20 : 10,
    };
  }

  function buildLimitPassTask() {
    const targets = [
      { need: 5, desc: 'Vượt ải Chính Tuyến 5', reward: [[2, 1000], [10006, 5]], card_id: 1460105 },
      { need: 15, desc: 'Vượt ải Chính Tuyến 15', reward: [[2, 2000], [10006, 10]], card_id: 1410105 },
      { need: 30, desc: 'Vượt ải Chính Tuyến 30', reward: [[2, 3000], [10055, 10]], card_id: 1740105 },
      { need: 50, desc: 'Vượt ải Chính Tuyến 50', reward: [[2, 5000], [41001, 20]], card_id: 1730105 },
    ];
    const t = targets[Math.min(st.limitPassStep, targets.length - 1)];
    const cur = getStageNow();
    const done = st.limitPassStep >= targets.length;
    return {
      type: st.limitPassStep + 1, card_id: t.card_id, reward: toItems(t.reward),
      panel: '', desc: t.desc, tip_time: now() + 3600, end_time: now() + 86400 * 30,
      done_times: Math.min(cur, t.need), total_times: t.need,
      status: done ? 2 : (cur >= t.need ? 1 : 0),
    };
  }

  function pushNoticeList(send) {
    const headers = actList(), more = X ? X.reds() : {};
    const list = headers.map(h => {
      let red = more[h.uid] ? 1 : 0;
      if (h.act_type === 7 && st.loginGiftDrawn.length < Math.min(7, st.loginDays)) red = 1;
      if (h.act_type === 22 && st.vipDailyDrawn[1] !== st.day) red = 1;
      if (h.act_type === 10 && st.firstChargeDone && !st.firstChargeDrawn) red = 1;
      if (h.act_type === 18 && st.sevenDayChestsDrawn.length < 5) red = 1;
      if (h.act_type === 99 && st.freeFashionDrawn.length < FREE_FASHION_TASKS.length) red = 1;
      return { uid: h.uid, has_draw: red };
    });
    send(9003, { notice_list: list });
  }

  const H = {
    // ===== Hệ thống Sảnh & Cấu hình client (3010–3022, 15031) =====
    3010: (r, send) => send(3010, { data_list: buildHomeIcons() }),
    3012: (r, send) => send(3012, { data_list: [] }),
    3014: (r, send) => send(3014, { control_list: [1, 1, 1, 1, 1] }),
    3015: (r, send) => send(3015, { resource_type: 1 }),
    3019: (r, send) => send(3019, { role_reg_timestamp: st.regTime }),
    3020: (r, send) => send(3020, { config_list: Object.entries(st.clientCfg).map(([k, v]) => ({ key: +k, value: +v })) }),
    3021: (r, send) => {
      (r.config || []).forEach(c => { st.clientCfg[+c.key] = +c.value; });
      send(3021, { result: 0, config_list: Object.entries(st.clientCfg).map(([k, v]) => ({ key: +k, value: +v })) });
    },
    3022: (r, send) => {
      (r.config || []).forEach(c => { st.clientCfg[+c.key] = +c.value; });
      send(3022, { result: 0 });
    },
    15031: (r, send) => {
      const atk = myTeam ? myTeam() : [];
      const def = B.makeEnemyTeam((live ? live() : []).slice(0, 6), 5);
      const script = B.buildScript(B.simulate(atk, def), 'bg_101');
      send(15031, { result: 0, battle_result: script.battle_result_1 });
    },

    // ===== Thanh toán miễn phí / Voucher (4335, 4345–4347, 4741–4742) =====
    4345: (r, send) => send(4345, { charge_list: chargeListMsg() }),
    4346: (r, send) => {
      const id = +r.id || 10001;
      const oid = Date.now();
      send(4346, { result: 0, id, order_id: oid });
      completeCharge(id, send);
    },
    4335: (r, send) => {
      const id = +r.id || 10001;
      const cfg = cat().find(x => x.id === id) || { money: 30 };
      const oid = Date.now();
      send(4335, { result: 0, id, type: +r.type || 1, req_data: r.req_data || '', order_id: oid, money: cfg.money, resp_data: '{}' });
      completeCharge(id, send);
    },
    4741: (r, send) => {
      const id = +r.id || 10001;
      const cfg = cat().find(x => x.id === id) || { money: 30 };
      send(4741, { result: 0, id, token_num: cfg.money, have_token_num: 999999, is_can_use: 1 });
    },
    4742: (r, send) => {
      const id = +r.id || 10001;
      completeCharge(id, send);
      send(4742, { result: 0, id });
    },

    // ===== Lõi Sự Kiện (9000–9007) =====
    9000: (r, send) => send(9000, { act_list: actList() }),
    9003: (r, send) => pushNoticeList(send),
    9004: (r, send) => {}, // đánh dấu đã xem sự kiện
    9005: (r, send) => send(9005, { uid: +r.uid || 0, desc: 'Chào mừng đến với sự kiện Thần Thú GO! Hoàn thành nhiệm vụ và nhận hàng loạt quà tặng hấp dẫn!' }),
    9006: (r, send) => send(9006, {
      entrance_icon: [
        { entrance_id: 1, icon: 'home_btn_xshd.png' },
        { entrance_id: 2, icon: 'home_btn_kfqd.png' },
        { entrance_id: 5, icon: 'home_btn_sztm.png' },
      ],
    }),
    9007: (r, send) => send(9007, { result: 0, uid: +r.uid || 0, desc: 'Tham gia sự kiện nhận quà cực khủng!', act_title: 'Sự Kiện Thần Thú GO', jump: '' }),

    // ===== 1. Quỹ Trưởng Thành (9101–9102) & Giới Hạn (9756–9757) =====
    9101: (r, send) => {
      const lev = getRoleLev();
      send(9101, {
        result: 0, banner: 'resource/assets/gameui/33_act/22_growth_fund/bg_growth_fund_0002.png', uid: +r.uid || 101, charge_id: 10301, is_buy: st.growthBought,
        growth_fund_list: GROWTH_TASKS.map(t => ({
          task_id: t.task_id,
          status: st.growthDrawn.includes(t.task_id) ? 2 : (st.growthBought && lev >= t.target ? 1 : 0),
          reward: toItems(t.reward),
          desc: `Đạt Huấn Luyện Viên Lv.${t.target}`,
          target: String(t.target), target_value: t.target, redirect: '', value: Math.min(lev, t.target),
        })),
      });
    },
    9102: (r, send) => {
      const idx = +r.index || 0;
      const t = GROWTH_TASKS.find(x => x.task_id === idx);
      if (!t || !st.growthBought || getRoleLev() < t.target || st.growthDrawn.includes(idx)) {
        return send(9102, { result: 1, uid: +r.uid || 101 });
      }
      st.growthDrawn.push(idx);
      BAG.giveItems(t.reward, send);
      send(9102, { result: 0, uid: +r.uid || 101 });
      H[9101](r, send);
    },
    9756: (r, send) => {
      const lev = getRoleLev();
      send(9756, {
        result: 0, banner: 'resource/assets/gameui/33_act/22_growth_fund/bg_growth_fund_0002.png', uid: +r.uid || 101, charge_id: 10303, is_buy: st.limitGrowthBought,
        growth_fund_list: GROWTH_TASKS.map(t => ({
          task_id: t.task_id,
          status: st.limitGrowthDrawn.includes(t.task_id) ? 2 : (st.limitGrowthBought && lev >= t.target ? 1 : 0),
          reward: toItems(t.reward), desc: `Đạt Lv.${t.target}`,
          target: String(t.target), target_value: t.target, redirect: '', value: Math.min(lev, t.target),
        })),
        show_end_time: now() + 86400 * 30,
      });
    },
    9757: (r, send) => {
      const idx = +r.index || 0;
      const t = GROWTH_TASKS.find(x => x.task_id === idx);
      if (!t || !st.limitGrowthBought || getRoleLev() < t.target || st.limitGrowthDrawn.includes(idx)) {
        return send(9757, { result: 1, uid: +r.uid || 101 });
      }
      st.limitGrowthDrawn.push(idx);
      BAG.giveItems(t.reward, send);
      send(9757, { result: 0, uid: +r.uid || 101 });
      H[9756](r, send);
    },

    // ===== 2. Thẻ Tháng (9121–9122) & Quỹ Tháng (9351–9352) =====
    9121: (r, send) => {
      checkDay();
      send(9121, {
        result: 0, uid: +r.uid || 103,
        item_list: MONTH_CARDS.map(c => {
          const mc = st.monthCards[c.type] || { rest: 0, drawnDay: '' };
          const active = mc.rest > 0;
          const drawn = mc.drawnDay === st.day;
          return {
            type: c.type, name: c.name, icon: c.icon, charge_id: c.charge_id,
            rest_day: mc.rest, reward: toItems(c.reward),
            status: !active ? 0 : (drawn ? 2 : 1),
            can_buy: active ? 0 : 1, desc: c.desc,
            buy_reward: toItems(c.buy_reward), total_reward: toItems(c.total_reward),
          };
        }),
      });
    },
    9122: (r, send) => {
      checkDay();
      const ty = +r.type || 1;
      const c = MONTH_CARDS.find(x => x.type === ty);
      const mc = st.monthCards[ty];
      if (!c || !mc || mc.rest <= 0 || mc.drawnDay === st.day) return send(9122, { result: 1, uid: +r.uid || 103, type: ty });
      mc.drawnDay = st.day;
      BAG.giveItems(c.reward, send);
      send(9122, { result: 0, uid: +r.uid || 103, type: ty });
      H[9121](r, send);
    },
    9351: (r, send) => {
      const days = Array.from({ length: 7 }, (_, i) => {
        const d = i + 1;
        const drawn = st.monthFundDrawn.includes(d);
        return {
          day: d, desc: `Quà Quỹ Tháng Ngày ${d}`,
          reward_list: toItems([[2, 1000 * d], [10006, 2 + d]]),
          status: drawn ? 2 : (st.monthFundBought && st.loginDays >= d ? 1 : 0),
        };
      });
      send(9351, {
        result: 0, uid: +r.uid || 105, type: 1, charge_id: 10302,
        status: st.monthFundBought, end_time: now() + 86400 * 30, cur_day: st.loginDays,
        round_id: 1, day_list: days, banner: '',
      });
    },
    9352: (r, send) => {
      const d = +r.day || 1;
      if (!st.monthFundBought || st.monthFundDrawn.includes(d)) return send(9352, { result: 1, uid: +r.uid || 105, day: d });
      st.monthFundDrawn.push(d);
      BAG.giveItems([[2, 1000 * d], [10006, 2 + d]], send);
      send(9352, { result: 0, uid: +r.uid || 105, day: d });
      H[9351](r, send);
    },

    // ===== 3. Quà Đăng Nhập 7 Ngày (9141–9142, 9646–9647) =====
    9141: (r, send) => {
      checkDay();
      const nowDay = Math.min(7, Math.max(1, st.loginDays));
      send(9141, {
        result: 0, uid: +r.uid || 107, now_day: nowDay, banner: 'resource/assets/gameui/33_act/6_loginin/bg_word_loginin_0001.png',
        info_list: LOGIN_GIFTS.map(g => ({
          day: g.day, make_up_cost: { id: 2, num: 50 },
          reward: toChestItems(g.reward),
          status: st.loginGiftDrawn.includes(g.day) ? 2 : (g.day <= nowDay ? 1 : 0),
        })),
      });
    },
    9142: (r, send) => {
      checkDay();
      const d = +r.day || 1;
      const g = LOGIN_GIFTS.find(x => x.day === d);
      if (!g || st.loginGiftDrawn.includes(d)) return send(9142, { result: 1, uid: +r.uid || 107, info_list: [] });
      if (r.type === 1) BAG.takeItems([[2, 50]], send);
      st.loginGiftDrawn.push(d);
      BAG.giveItems(g.reward.map(x => [x[1], x[2]]), send);
      const nowDay = Math.min(7, Math.max(1, st.loginDays));
      send(9142, {
        result: 0, uid: +r.uid || 107,
        info_list: LOGIN_GIFTS.map(x => ({
          day: x.day, make_up_cost: { id: 2, num: 50 }, reward: toChestItems(x.reward),
          status: st.loginGiftDrawn.includes(x.day) ? 2 : (x.day <= nowDay ? 1 : 0),
        })),
      });
    },
    9646: (r, send) => {
      checkDay();
      const nowDay = Math.min(7, Math.max(1, st.loginDays));
      send(9646, {
        result: 0, uid: +r.uid || 107, now_day: nowDay, banner: 'bg_word_loginin_0001.png',
        info_list: LOGIN_GIFTS.map(g => ({
          day: g.day, make_up_cost: { id: 2, num: 50 }, reward: toChestItems(g.reward),
          status: st.h5LoginDrawn.includes(g.day) ? 2 : (g.day <= nowDay ? 1 : 0),
        })),
      });
    },
    9647: (r, send) => {
      const d = +r.day || 1;
      const g = LOGIN_GIFTS.find(x => x.day === d);
      if (!g || st.h5LoginDrawn.includes(d)) return send(9647, { result: 1, uid: +r.uid || 107, day: d, type: +r.type || 0, info_list: [] });
      st.h5LoginDrawn.push(d);
      BAG.giveItems(g.reward.map(x => [x[1], x[2]]), send);
      const nowDay = Math.min(7, Math.max(1, st.loginDays));
      send(9647, {
        result: 0, uid: +r.uid || 107, day: d, type: +r.type || 0,
        info_list: LOGIN_GIFTS.map(x => ({
          day: x.day, make_up_cost: { id: 2, num: 50 }, reward: toChestItems(x.reward),
          status: st.h5LoginDrawn.includes(x.day) ? 2 : (x.day <= nowDay ? 1 : 0),
        })),
      });
    },

    // ===== 4. Quà Nạp Đầu (9170–9172) =====
    9170: (r, send) => {
      send(9170, {
        result: 0, uid: +r.uid || 310, card_id: 1460105, banner: '',
        charge_index: st.firstChargeDone ? 1 : 0, is_draw: st.firstChargeDrawn,
        charge_list: [
          { index: 1, charge_id: 10101, reward: toItems([[10006, 10], [20601, 10000], [71161, 1], [2, 2000]]), index_desc: 'Quà Nạp Đầu Bậc 1', extra_gold: 600 },
          { index: 2, charge_id: 10102, reward: toItems([[10055, 10], [21300, 10000], [71162, 1], [2, 5000]]), index_desc: 'Quà Nạp Đầu Bậc 2', extra_gold: 3000 },
          { index: 3, charge_id: 10103, reward: toItems([[41001, 20], [10153, 5], [71163, 1], [71164, 1]]), index_desc: 'Quà Nạp Đầu Bậc 3', extra_gold: 9800 },
        ],
      });
    },
    9171: (r, send) => {
      if (!st.firstChargeDone || st.firstChargeDrawn) return send(9171, { result: 1, uid: +r.uid || 310 });
      st.firstChargeDrawn = 1;
      BAG.giveItems([[10006, 10], [20601, 10000], [71161, 1], [2, 2000]], send);
      send(9171, { result: 0, uid: +r.uid || 310 });
      H[9170](r, send);
    },
    9172: (r, send) => send(9172, { uid: +r.uid || 310 }),

    // ===== 5. Quà VIP Hàng Ngày (9280–9282) =====
    9280: (r, send) => {
      checkDay();
      const v = getVipLev();
      send(9280, {
        uid: +r.uid || 122, result: 0, vip_lev: v,
        vip_reward_status: st.vipDailyDrawn[1] === st.day ? 2 : 1,
        charge_reward_status: st.vipDailyDrawn[2] === st.day ? 2 : (st.dayCharge > 0 ? 1 : 0),
        share_reward_status: st.vipDailyDrawn[3] === st.day ? 2 : (st.vipSharedDay === st.day ? 1 : 0),
        charge_id: 10961,
        share_done_num: st.vipSharedDay === st.day ? 1 : 0, share_total_num: 1,
        vip_reward_list: toItems([[2, 300 + v * 50], [1, 100000 + v * 20000], [10006, 1 + Math.floor(v / 5)]]),
        share_reward_list: toItems([[2, 200], [20601, 2000]]),
        charge_reward_list: toItems([[2, 1000], [10006, 5], [21300, 3000]]),
      });
    },
    9281: (r, send) => {
      checkDay();
      const ty = +r.type || 1;
      if (st.vipDailyDrawn[ty] === st.day) return send(9281, { uid: +r.uid || 122, result: 1 });
      const v = getVipLev();
      if (ty === 1) BAG.giveItems([[2, 300 + v * 50], [1, 100000 + v * 20000], [10006, 1 + Math.floor(v / 5)]], send);
      else if (ty === 2) {
        if (st.dayCharge <= 0) return send(9281, { uid: +r.uid || 122, result: 2 });
        BAG.giveItems([[2, 1000], [10006, 5], [21300, 3000]], send);
      } else {
        BAG.giveItems([[2, 200], [20601, 2000]], send);
      }
      st.vipDailyDrawn[ty] = st.day;
      send(9281, { uid: +r.uid || 122, result: 0 });
      H[9280](r, send);
    },
    9282: (r, send) => {
      checkDay();
      st.vipSharedDay = st.day;
      send(9282, { uid: +r.uid || 122, result: 0 });
      H[9280](r, send);
    },

    // ===== 6. Gói Ưu Đãi Trực Tiếp (9111–9114) =====
    9111: (r, send) => {
      const totalBought = Object.values(st.directChargeBought).reduce((a, b) => a + b, 0);
      send(9111, {
        result: 0, uid: +r.uid || 102, banner: 'resource/assets/gameui/33_act/3_direct_gift/bg_direct_gift_0004.png', need_buy_time: 3, buy_time: totalBought,
        acc_reward: toItems([[2, 3000], [10055, 10], [41001, 15]]),
        all_acc_reward_draw: st.directChargeAccDrawn, acc_reward_reset_type: 1,
        item_list: DIRECT_ITEMS.map(d => {
          const used = st.directChargeBought[d.index] || 0;
          const rem = Math.max(0, d.max_num - used);
          return {
            index: d.index, name: d.name, desc: d.desc, icon: '',
            item_list: toItems(d.reward), charge_id: d.charge_id,
            status: rem > 0 ? 1 : 2, end_time: now() + 86400 * 30, small_icon: '',
            flag: 0, title_type: 4, remain_num: rem, max_num: d.max_num,
            discount: d.discount, bg: '', buy_cost_list: toItems(d.buy_cost),
          };
        }),
      });
    },
    9112: (r, send) => {
      const d = DIRECT_ITEMS.find(x => x.index === +r.index);
      if (!d) return send(9112, { result: 1, uid: +r.uid || 102, index: +r.index || 0 });
      BAG.giveItems(d.reward, send);
      send(9112, { result: 0, uid: +r.uid || 102, index: d.index });
      H[9111](r, send);
    },
    9113: (r, send) => {
      const d = DIRECT_ITEMS.find(x => x.index === +r.index);
      if (!d) return send(9113, { result: 1, uid: +r.uid || 102, index: +r.index || 0, items: [] });
      const used = st.directChargeBought[d.index] || 0;
      if (used >= d.max_num) return send(9113, { result: 2, uid: +r.uid || 102, index: d.index, items: [] });
      if (d.buy_cost.length) {
        const pay = BAG.takeItems(d.buy_cost, send);
        if (!pay.ok) return send(9113, { result: 3, uid: +r.uid || 102, index: d.index, items: [] });
        d.buy_cost.forEach(([id, num]) => { if (id === 2) st.spentGold += num; });
      }
      st.directChargeBought[d.index] = used + 1;
      BAG.giveItems(d.reward, send);
      send(9113, { result: 0, uid: +r.uid || 102, index: d.index, items: toItems(d.reward) });
      H[9111](r, send);
    },
    9114: (r, send) => {
      const totalBought = Object.values(st.directChargeBought).reduce((a, b) => a + b, 0);
      if (totalBought < 3 || st.directChargeAccDrawn) return send(9114, { result: 1, uid: +r.uid || 102 });
      st.directChargeAccDrawn = 1;
      BAG.giveItems([[2, 3000], [10055, 10], [41001, 15]], send);
      send(9114, { result: 0, uid: +r.uid || 102 });
      H[9111](r, send);
    },

    // ===== 7. Tích Nạp / Nạp Ngày / Hoàn Trả (9151–9162, 9270–9272, 9421–9422, 9496, 9531–9532, 9611–9612, 9636–9637, 9866–9867) =====
    9151: (r, send) => send(9151, {
      result: 0, uid: +r.uid || 109, charge: st.totalCharge,
      info_list: COUNT_CHARGE_TIERS.map(t => ({
        index: t.index, lev_limit: 1, vip_limit: 0, card_id: 1460105, gift_img: '',
        total_charge: t.total_charge, reward: toItems(t.reward),
        status: st.sumChargePushDrawn.includes(t.index) ? 2 : (st.totalCharge >= t.total_charge ? 1 : 0),
        box_icon: '',
      })),
    }),
    9152: (r, send) => {
      const t = COUNT_CHARGE_TIERS.find(x => x.index === +r.index);
      if (!t || st.totalCharge < t.total_charge || st.sumChargePushDrawn.includes(t.index)) return send(9152, { result: 1, uid: +r.uid || 109, info_list: [] });
      st.sumChargePushDrawn.push(t.index);
      BAG.giveItems(t.reward, send);
      send(9152, { result: 0, uid: +r.uid || 109, info_list: [] });
      H[9151](r, send);
    },
    9160: (r, send) => send(9160, {
      result: 0, uid: +r.uid || 109, is_draw_gift: st.countChargeGiftDrawn, banner: 'resource/assets/gameui/33_act/8_cumulative/bg_word_cumulative_0001.png',
      type_list: [{ type: 1, name: 'Tích Nạp Siêu Hời', cur_charge: st.totalCharge, end_time: now() + 86400 * 30 }],
      charge_list: COUNT_CHARGE_TIERS.map(t => ({
        type: 1, index: t.index, total_charge: t.total_charge, reward: toItems(t.reward),
        status: st.countChargeDrawn.includes(t.index) ? 2 : (st.totalCharge >= t.total_charge ? 1 : 0),
      })),
    }),
    9161: (r, send) => {
      const t = COUNT_CHARGE_TIERS.find(x => x.index === +r.index);
      if (!t || st.totalCharge < t.total_charge || st.countChargeDrawn.includes(t.index)) return send(9161, { result: 1, uid: +r.uid || 109, info_list: [] });
      st.countChargeDrawn.push(t.index);
      BAG.giveItems(t.reward, send);
      send(9161, {
        result: 0, uid: +r.uid || 109,
        info_list: COUNT_CHARGE_TIERS.map(x => ({
          type: 1, index: x.index, total_charge: x.total_charge, reward: toItems(x.reward),
          status: st.countChargeDrawn.includes(x.index) ? 2 : (st.totalCharge >= x.total_charge ? 1 : 0),
        })),
      });
    },
    9162: (r, send) => {
      if (st.countChargeGiftDrawn) return send(9162, { result: 1, uid: +r.uid || 109, is_draw_gift: 1 });
      st.countChargeGiftDrawn = 1;
      BAG.giveItems([[2, 500], [10006, 2]], send);
      send(9162, { result: 0, uid: +r.uid || 109, is_draw_gift: 1 });
    },
    9531: (r, send) => {
      checkDay();
      send(9531, {
        result: 0, uid: +r.uid || 156, reward: toItems([[2, 1000], [10006, 5]]),
        status: st.dayChargeDrawn === st.day ? 2 : (st.dayCharge >= 6 ? 1 : 0),
        target_money: 6, charge_money: st.dayCharge,
      });
    },
    9532: (r, send) => {
      checkDay();
      if (st.dayCharge < 6 || st.dayChargeDrawn === st.day) return send(9532, { result: 1, uid: +r.uid || 156 });
      st.dayChargeDrawn = st.day;
      BAG.giveItems([[2, 1000], [10006, 5]], send);
      send(9532, { result: 0, uid: +r.uid || 156 });
      H[9531](r, send);
    },
    9611: (r, send) => {
      checkDay();
      const tiers = [
        { index: 1, target: 6, reward: [[2, 800], [10006, 5]], desc: 'Nạp hôm nay đạt mốc 1' },
        { index: 2, target: 30, reward: [[2, 2000], [10055, 5], [21300, 5000]], desc: 'Nạp hôm nay đạt mốc 2' },
        { index: 3, target: 98, reward: [[2, 5000], [10153, 5], [41001, 10]], desc: 'Nạp hôm nay đạt mốc 3' },
      ];
      send(9611, {
        result: 0, uid: +r.uid || 156, charge_money: st.dayCharge, banner: 'resource/assets/gameui/33_act/38_dailyCharge/bg_dailyCharge_0005.png',
        sum_charge_list: tiers.map(t => ({
          index: t.index, reward: toItems(t.reward), target_money: t.target, desc: t.desc,
          status: st.daySumChargeDrawn.includes(t.index) ? 2 : (st.dayCharge >= t.target ? 1 : 0),
        })),
      });
    },
    9612: (r, send) => {
      checkDay();
      const idx = +r.index || 1;
      const rew = idx === 1 ? [[2, 800], [10006, 5]] : idx === 2 ? [[2, 2000], [10055, 5], [21300, 5000]] : [[2, 5000], [10153, 5], [41001, 10]];
      const target = idx === 1 ? 6 : idx === 2 ? 30 : 98;
      if (st.dayCharge < target || st.daySumChargeDrawn.includes(idx)) return send(9612, { result: 1, uid: +r.uid || 156, index: idx });
      st.daySumChargeDrawn.push(idx);
      BAG.giveItems(rew, send);
      send(9612, { result: 0, uid: +r.uid || 156, index: idx });
      H[9611](r, send);
    },
    9270: (r, send) => send(9270, {
      uid: +r.uid || 109, result: 0, now_day: st.chargeDays, need_day: 5, big_reward_draw: st.littleChargeBigDrawn,
      day_list: Array.from({ length: 5 }, (_, i) => ({
        day: i + 1, charge_gold: 60, cur_charge_gold: st.totalCharge > 0 ? 60 : 0,
        status: st.littleChargeDrawn.includes(i + 1) ? 2 : (st.totalCharge > 0 && st.chargeDays >= i + 1 ? 1 : 0),
        reward: toItems([[2, 600 * (i + 1)], [10006, 3]]),
      })),
      big_reward_list: toItems([[2, 5000], [41001, 15]]),
    }),
    9271: (r, send) => {
      const d = +r.day || 1;
      if (st.littleChargeDrawn.includes(d)) return send(9271, { uid: +r.uid || 109, result: 1 });
      st.littleChargeDrawn.push(d);
      BAG.giveItems([[2, 600 * d], [10006, 3]], send);
      send(9271, { uid: +r.uid || 109, result: 0 });
    },
    9272: (r, send) => {
      if (st.littleChargeBigDrawn) return send(9272, { uid: +r.uid || 109, result: 1 });
      st.littleChargeBigDrawn = 1;
      BAG.giveItems([[2, 5000], [41001, 15]], send);
      send(9272, { uid: +r.uid || 109, result: 0 });
    },
    9421: (r, send) => send(9421, {
      result: 0, uid: +r.uid || 125, reward_preview_list: toItems([[2, 5000], [41002, 15]]), min_money: 6, charge_day: st.chargeDays,
      day_list: Array.from({ length: 5 }, (_, i) => ({
        index: i + 1, day: i + 1, reward: toItems([[2, 800 * (i + 1)], [10006, 4]]),
        status: st.dayRebateDrawn.includes(i + 1) ? 2 : (st.totalCharge > 0 ? 1 : 0),
      })),
    }),
    9422: (r, send) => {
      const idx = +r.index || 1;
      if (st.dayRebateDrawn.includes(idx)) return send(9422, { result: 1, uid: +r.uid || 125, index: idx });
      st.dayRebateDrawn.push(idx);
      BAG.giveItems([[2, 800 * idx], [10006, 4]], send);
      send(9422, { result: 0, uid: +r.uid || 125, index: idx });
      H[9421](r, send);
    },
    9636: (r, send) => H[9421](r, (op, d) => send(9636, d)),
    9637: (r, send) => {
      const idx = +r.index || 1;
      if (st.dayRebateNewDrawn.includes(idx)) return send(9637, { result: 1, uid: +r.uid || 125, index: idx });
      st.dayRebateNewDrawn.push(idx);
      BAG.giveItems([[2, 800 * idx], [10006, 4]], send);
      send(9637, { result: 0, uid: +r.uid || 125, index: idx });
    },
    9496: (r, send) => send(9496, { result: 0, uid: +r.uid || 125, cost_items: toItems([[2, st.spentGold]]), rate: 20 }),
    9866: (r, send) => send(9866, {
      result: 0, uid: +r.uid || 109, banner: '', desc: 'Hoàn trả đơn nạp siêu ưu đãi!',
      data_list: [30, 68, 128].map((m, i) => ({
        index: i + 1, max_reward_num: 5, has_reward_num: st.singleRebateDrawn[i + 1] || 0,
        can_reward_num: st.totalCharge >= m ? Math.max(0, 5 - (st.singleRebateDrawn[i + 1] || 0)) : 0,
        reward_list: toItems([[2, m * 50], [10006, 5]]), gift_desc: `Đơn nạp ${m}`, bg_color: '', money: m, redirect: '',
      })),
    }),
    9867: (r, send) => {
      const idx = +r.index || 1;
      st.singleRebateDrawn[idx] = (st.singleRebateDrawn[idx] || 0) + 1;
      BAG.giveItems([[2, 2000], [10006, 5]], send);
      send(9867, { result: 0, uid: +r.uid || 109, index: idx });
    },

    // ===== 8. Lễ Hội 7 Ngày (9240–9246 & 9651–9657) =====
    9240: (r, send) => send(9240, {
      uid: +r.uid || 318, result: 0, total_day: 7, day_list: [1, 2, 3, 4, 5, 6, 7],
      score: st.sevenDayScore,
      seven_score_chest: SEVEN_DAY_CHESTS.map(c => ({
        index: c.index, score: c.score, card_id: c.card_id, items: toItems(c.items),
        icon: c.icon, is_draw: st.sevenDayChestsDrawn.includes(c.index) ? 1 : 0,
      })),
      reward_name: 'Thần Thú 5★ & Tài Nguyên Khủng',
      reward_desc_1: 'Hoàn thành nhiệm vụ tích điểm mở Rương Thần Thú!',
      reward_desc_2: 'Đạt 100 điểm nhận ngay Rương Origin & 10,000 Kim Cương!',
      end_time: now() + 86400 * 30,
    }),
    9241: (r, send) => send(9241, {
      uid: +r.uid || 318, result: 0, day: +r.day || 1,
      assort_list: buildSevenDayAssorts(r.day),
    }),
    9242: (r, send) => {
      const day = +r.day || 1, assort = +r.assort || 1, tid = +r.task_id || 1;
      const assorts = buildSevenDayAssorts(day);
      const grp = assorts.find(a => a.assort_id === assort);
      const task = grp && grp.task_list.find(t => t.task_id === tid);
      const key = `${day}_${assort}_${tid}`;
      if (!task || task.status !== 1 || st.sevenDayTasksDrawn[key]) {
        return send(9242, { result: 1, uid: +r.uid || 318, day, assort, task_list: grp ? grp.task_list : [], score: st.sevenDayScore });
      }
      st.sevenDayTasksDrawn[key] = 1;
      st.sevenDayScore += 10;
      BAG.giveItems(task.reward.map(x => [x.id, x.num]), send);
      const updated = buildSevenDayAssorts(day).find(a => a.assort_id === assort);
      send(9242, { result: 0, uid: +r.uid || 318, day, assort, task_list: updated ? updated.task_list : [], score: st.sevenDayScore });
    },
    9243: (r, send) => {
      const day = +r.day || 1, assort = +r.assort || 3, tid = +r.task_id || 1, num = Math.max(1, +r.buy_num || 1);
      const assorts = buildSevenDayAssorts(day);
      const grp = assorts.find(a => a.assort_id === assort);
      const gift = grp && grp.gift_list.find(g => g.task_id === tid);
      const key = `${day}_${assort}_${tid}`;
      if (!gift || gift.rest_times < num) {
        return send(9243, { result: 1, uid: +r.uid || 318, day, assort, gift_list: grp ? grp.gift_list : [], score: st.sevenDayScore });
      }
      const pay = BAG.takeItems(gift.price.map(x => [x.id, x.num * num]), send);
      if (!pay.ok) return send(9243, { result: 2, uid: +r.uid || 318, day, assort, gift_list: grp.gift_list, score: st.sevenDayScore });
      st.sevenDayBought[key] = (st.sevenDayBought[key] || 0) + num;
      st.sevenDayScore += 5 * num;
      BAG.giveItems(gift.gift.map(x => [x.id, x.num * num]), send);
      const updated = buildSevenDayAssorts(day).find(a => a.assort_id === assort);
      send(9243, { result: 0, uid: +r.uid || 318, day, assort, gift_list: updated ? updated.gift_list : [], score: st.sevenDayScore });
    },
    9246: (r, send) => {
      const idx = +r.score_index || 1;
      const ch = SEVEN_DAY_CHESTS.find(c => c.index === idx);
      if (!ch || st.sevenDayScore < ch.score || st.sevenDayChestsDrawn.includes(idx)) {
        return send(9246, { result: 1, uid: +r.uid || 318, score_index: idx, card_id: 0, target_item: [] });
      }
      st.sevenDayChestsDrawn.push(idx);
      BAG.giveItems(ch.items, send);
      send(9246, { result: 0, uid: +r.uid || 318, score_index: idx, card_id: ch.card_id, target_item: toItems(ch.items) });
    },
    9651: (r, send) => H[9240](r, (op, d) => send(9651, d)),
    9652: (r, send) => H[9241](r, (op, d) => send(9652, d)),
    9653: (r, send) => H[9242](r, (op, d) => send(9653, d)),
    9654: (r, send) => H[9243](r, (op, d) => send(9654, d)),
    9657: (r, send) => H[9246](r, (op, d) => send(9657, d)),

    // ===== 9. Vượt Ải Giới Hạn (9250–9253) =====
    9250: (r, send) => send(9250, { uid: +r.uid || 319, result: 0, limit_pass_task: buildLimitPassTask() }),
    9251: (r, send) => {
      const t = buildLimitPassTask();
      if (t.status !== 1) return send(9251, { uid: +r.uid || 319, result: 1 });
      BAG.giveItems(t.reward.map(x => [x.id, x.num]), send);
      st.limitPassStep++;
      send(9251, { uid: +r.uid || 319, result: 0 });
      H[9250](r, send);
    },

    // ===== 10. Vòng Quay May Mắn (9180–9185) & Vòng Quay Kim Cương (9411–9414) =====
    9180: (r, send) => send(9180, {
      result: 0, uid: +r.uid || 315,
      type_list: [buildDialType(1), buildDialType(2)],
      end_time: now() + 86400 * 30,
    }),
    9181: (r, send) => {
      const ty = +r.type === 2 ? 2 : 1;
      const n = +r.num_type === 2 ? 10 : 1;
      const cost = ty === 2 ? (n === 10 ? 1800 : 200) : (n === 10 ? 450 : 50);
      const pay = BAG.takeItems([[2, cost]], send);
      if (!pay.ok) return send(9181, { result: 1, uid: +r.uid || 315, type: ty, score: st.dialScore[ty], reward_list: [], log: [] });
      st.spentGold += cost;
      const pool = ty === 2 ? DIAL_POOL_2 : DIAL_POOL_1;
      const got = [], give = [], newLogs = [];
      for (let i = 0; i < n; i++) {
        const p = pick(pool);
        got.push({ index: p.index, weight: p.weight, item: toChestItems(p.item) });
        p.item.forEach(x => give.push([x[1], x[2]]));
        const logRow = { index: p.index, name: role.name || 'HLV', reward: toChestItems(p.item) };
        st.dialLogs[ty].push(logRow);
        newLogs.push(logRow);
      }
      if (st.dialLogs[ty].length > 20) st.dialLogs[ty] = st.dialLogs[ty].slice(-20);
      st.dialScore[ty] = (st.dialScore[ty] || 0) + n * (ty === 2 ? 20 : 10);
      BAG.giveItems(give, send);
      send(9181, { result: 0, uid: +r.uid || 315, type: ty, score: st.dialScore[ty], reward_list: got, log: newLogs });
    },
    9182: (r, send) => {
      const ty = +r.type === 2 ? 2 : 1;
      const pool = ty === 2 ? DIAL_POOL_2 : DIAL_POOL_1;
      send(9182, { result: 0, uid: +r.uid || 315, type: ty, reward_list: pool.map(p => ({ index: p.index, weight: p.weight, item: toChestItems(p.item) })) });
    },
    9183: (r, send) => {
      const ty = +r.type === 2 ? 2 : 1;
      send(9183, { result: 0, uid: +r.uid || 315, type: ty, log_list: (st.dialLogs[ty] || []).slice(-10) });
    },
    9184: (r, send) => {
      const ty = +r.type === 2 ? 2 : 1, sc = +r.score || 50;
      const box = DIAL_SCORES.find(s => s.score === sc);
      if (!box || (st.dialScore[ty] || 0) < sc || (st.dialScoreDrawn[ty] || []).includes(sc)) {
        return send(9184, { result: 1, uid: +r.uid || 315, type: ty, score: sc, reward_list: [] });
      }
      st.dialScoreDrawn[ty].push(sc);
      BAG.giveItems(box.item_list, send);
      send(9184, { result: 0, uid: +r.uid || 315, type: ty, score: sc, reward_list: toItems(box.item_list) });
    },
    9185: (r, send) => {
      const ty = +r.type === 2 ? 2 : 1;
      BAG.takeItems([[2, 50]], send);
      send(9185, { result: 0, uid: +r.uid || 315, type: ty, type_info: buildDialType(ty) });
    },
    9411: (r, send) => send(9411, {
      result: 0, uid: +r.uid || 315, total_charge: st.totalCharge, rest_times: st.moneyDialTimes,
      charge_tier: [30, 68, 128, 328, 648],
      reward_list: DIAL_POOL_2.map((p, i) => ({
        index: i + 1, is_up: i >= 6 ? 1 : 0, has_get: st.moneyDialGot.includes(i + 1) ? 1 : 0,
        reward: toItems(p.item.map(x => [x[1], x[2]])),
      })),
    }),
    9412: (r, send) => {
      if (st.moneyDialTimes <= 0) return send(9412, { result: 1, uid: +r.uid || 315, index: 1, reward_list: [], log: [] });
      st.moneyDialTimes--;
      const p = pick(DIAL_POOL_2);
      if (!st.moneyDialGot.includes(p.index)) st.moneyDialGot.push(p.index);
      BAG.giveItems(p.item.map(x => [x[1], x[2]]), send);
      const logRow = { index: p.index, type: 1, name: role.name || 'HLV', reward: toItems(p.item.map(x => [x[1], x[2]])) };
      st.moneyDialLogs.push(logRow);
      send(9412, { result: 0, uid: +r.uid || 315, index: p.index, reward_list: [{ index: p.index, weight: p.weight, item: toChestItems(p.item) }], log: [logRow] });
    },
    9413: (r, send) => send(9413, { result: 0, uid: +r.uid || 315, index: 1, reward_list: DIAL_POOL_2.map(p => ({ index: p.index, weight: p.weight, item: toChestItems(p.item) })) }),
    9414: (r, send) => send(9414, { result: 0, uid: +r.uid || 315, log_list: st.moneyDialLogs.slice(-10) }),

    // ===== 11. Đổi Quà Vui Vẻ (9190–9192, 9461–9462, 9860–9861) =====
    9190: (r, send) => send(9190, {
      result: 0, uid: +r.uid || 217, banner: 'bg_word_exchange_0001.png', is_draw: st.exchangeGiftDrawn,
      info_list: EXCHANGES.map(e => {
        const used = st.exchangeBought[e.index] || 0;
        return { index: e.index, exchange_item: toItems(e.item), exchange_cost: toItems(e.cost), rest_times: Math.max(0, e.total - used), total_times: e.total };
      }),
    }),
    9191: (r, send) => {
      const idx = +r.index || 1, num = Math.max(1, +r.num || 1);
      const e = EXCHANGES.find(x => x.index === idx);
      const used = st.exchangeBought[idx] || 0;
      if (!e || used + num > e.total) return send(9191, { result: 1, uid: +r.uid || 217, info_list: [] });
      const pay = BAG.takeItems(e.cost.map(([id, c]) => [id, c * num]), send);
      if (!pay.ok) return send(9191, { result: 2, uid: +r.uid || 217, info_list: [] });
      st.exchangeBought[idx] = used + num;
      BAG.giveItems(e.item.map(([id, c]) => [id, c * num]), send);
      send(9191, {
        result: 0, uid: +r.uid || 217,
        info_list: EXCHANGES.map(x => ({ index: x.index, exchange_item: toItems(x.item), exchange_cost: toItems(x.cost), rest_times: Math.max(0, x.total - (st.exchangeBought[x.index] || 0)), total_times: x.total })),
      });
    },
    9192: (r, send) => {
      if (st.exchangeGiftDrawn) return send(9192, { result: 1, uid: +r.uid || 217, is_draw: 1 });
      st.exchangeGiftDrawn = 1;
      BAG.giveItems([[2, 500], [10006, 3]], send);
      send(9192, { result: 0, uid: +r.uid || 217, is_draw: 1 });
    },
    9461: (r, send) => send(9461, { result: 0, uid: +r.uid || 217, banner: '', data_list: [] }),
    9462: (r, send) => send(9462, { result: 0, uid: +r.uid || 217, id: +r.id || 1, gain_list: [] }),
    9860: (r, send) => send(9860, { result: 0, uid: +r.uid || 217, banner: '', data_list: [], exc_item_id: [2] }),
    9861: (r, send) => send(9861, { result: 0, uid: +r.uid || 217, id: +r.id || 1, gain_list: [] }),

    // ===== 12. Chiến Lệnh / Battle Pass / Chiến Lệnh Giới Hạn (9390–9396, 9661–9662, 9761–9765) =====
    9390: (r, send) => send(9390, buildWarorderInfo(r.uid)),
    9391: (r, send) => send(9391, { uid: +r.uid || 334, task_list: buildWarorderInfo(r.uid).task_list }),
    9392: (r, send) => {
      if (st.warorderType <= 0 || st.warorderGiftDrawn) return send(9392, { result: 1, uid: +r.uid || 334, items: [], gift_status: st.warorderGiftDrawn ? 2 : 0 });
      st.warorderGiftDrawn = 1;
      const rew = [[2, 2000], [10055, 10]];
      BAG.giveItems(rew, send);
      send(9392, { result: 0, uid: +r.uid || 334, items: toItems(rew), gift_status: 2 });
    },
    9393: (r, send) => {
      const tid = +r.task_id || 1;
      const t = WARORDER_TASKS.find(x => x.task_id === tid);
      if (!t || t.cur() < t.need || st.warorderTasksDrawn.includes(tid)) return send(9393, { result: 1, uid: +r.uid || 334, type: +r.type || 1, task_id: tid, items: [] });
      st.warorderTasksDrawn.push(tid);
      st.warorderExp += t.exp;
      while (st.warorderExp >= 500 && st.warorderLv < 30) { st.warorderExp -= 500; st.warorderLv++; }
      BAG.giveItems(t.reward, send);
      send(9393, { result: 0, uid: +r.uid || 334, type: t.type, task_id: tid, items: toItems(t.reward) });
      send(9390, buildWarorderInfo(r.uid));
    },
    9394: (r, send) => {
      const ty = +r.type || 1, lv = +r.lev || 1;
      if (lv > st.warorderLv) return send(9394, { result: 1, uid: +r.uid || 334, type: ty, lev: lv });
      const info = buildWarorderInfo(r.uid);
      const row = info.lv_list.find(x => x.lv === lv);
      if (!row) return send(9394, { result: 1, uid: +r.uid || 334, type: ty, lev: lv });
      if (ty === 1) {
        if (st.warorderBasicDrawn.includes(lv)) return send(9394, { result: 1, uid: +r.uid || 334, type: ty, lev: lv });
        st.warorderBasicDrawn.push(lv);
        BAG.giveItems(row.basic_reward.map(x => [x.id, x.num]), send);
      } else {
        if (st.warorderType <= 0 || st.warorderAdvDrawn.includes(lv)) return send(9394, { result: 1, uid: +r.uid || 334, type: ty, lev: lv });
        st.warorderAdvDrawn.push(lv);
        BAG.giveItems(row.adv_reward.map(x => [x.id, x.num]), send);
      }
      send(9394, { result: 0, uid: +r.uid || 334, type: ty, lev: lv });
      send(9390, buildWarorderInfo(r.uid));
    },
    9395: (r, send) => {
      const info = buildWarorderInfo(r.uid);
      const give = [];
      info.lv_list.forEach(row => {
        if (row.basic_status === 1) { st.warorderBasicDrawn.push(row.lv); row.basic_reward.forEach(x => give.push([x.id, x.num])); }
        if (row.adv_status === 1) { st.warorderAdvDrawn.push(row.lv); row.adv_reward.forEach(x => give.push([x.id, x.num])); }
      });
      if (give.length) BAG.giveItems(give, send);
      send(9395, { result: 0, uid: +r.uid || 334 });
      send(9390, buildWarorderInfo(r.uid));
    },
    9396: (r, send) => {
      const nextLv = Math.min(30, Math.max(st.warorderLv + 1, +r.next_lev || (st.warorderLv + 1)));
      const diff = nextLv - st.warorderLv;
      if (diff <= 0) return send(9396, { result: 1, uid: +r.uid || 334 });
      const pay = BAG.takeItems([[2, diff * 200]], send);
      if (!pay.ok) return send(9396, { result: 2, uid: +r.uid || 334 });
      st.warorderLv = nextLv;
      send(9396, { result: 0, uid: +r.uid || 334 });
      send(9390, buildWarorderInfo(r.uid));
    },
    9661: (r, send) => send(9661, {
      result: 0, uid: +r.uid || 334, desc: 'Tích lũy điểm nhận thưởng Kháo Thưởng Lệnh!',
      battle_pass_item: 2, unlock_status: st.battlePassUnlocked, unlock_charge_id: 10951,
      pass_index_list: Array.from({ length: 10 }, (_, i) => {
        const idx = i + 1, need = idx * 100;
        const ok = getRoleLev() * 5 >= need;
        return {
          index: idx, need_num: need,
          basic_status: st.battlePassBasicDrawn.includes(idx) ? 2 : (ok ? 1 : 0),
          extra_status: st.battlePassExtraDrawn.includes(idx) ? 2 : (ok && st.battlePassUnlocked ? 1 : 0),
          basic_chest_item: toChestItems([[1, 2, 300 * idx]]),
          extra_chest_item: toChestItems([[1, 10006, 2 * idx], [1, 21300, 1000 * idx]]),
        };
      }),
    }),
    9662: (r, send) => {
      const idx = +r.index || 1, ty = +r.type || 1;
      if (ty === 1) { if (!st.battlePassBasicDrawn.includes(idx)) { st.battlePassBasicDrawn.push(idx); BAG.giveItems([[2, 300 * idx]], send); } }
      else if (st.battlePassUnlocked && !st.battlePassExtraDrawn.includes(idx)) { st.battlePassExtraDrawn.push(idx); BAG.giveItems([[10006, 2 * idx], [21300, 1000 * idx]], send); }
      H[9661](r, (op, d) => send(9662, { result: 0, uid: d.uid, index: idx, type: ty, pass_index_list: d.pass_index_list }));
    },
    9761: (r, send) => {
      const mkTheme = (th, card, name) => ({
        th_index: th, show_card_id: card, theme_name: name,
        warorder_term_list: Array.from({ length: 8 }, (_, i) => {
          const rw = i + 1, need = rw * 5, cur = getStageNow();
          const ok = cur >= need;
          return {
            rw_index: rw,
            basic_reward: toItems([[2, 300 * rw], [10006, 2]]),
            basic_status: st.limitWarBasicDrawn.includes(rw) ? 2 : (ok ? 1 : 0),
            adv_reward: toItems([[2, 800 * rw], [41000 + th, 5]]),
            adv_status: st.limitWarAdvDrawn.includes(rw) ? 2 : (ok && st.limitWarBought ? 1 : 0),
            cur_num: Math.min(cur, need), conf_num: need,
            term_desc: `Vượt ải Chính Tuyến ${need}`, is_spe: rw === 8 ? 1 : 0,
          };
        }),
      });
      send(9761, {
        result: 0, uid: +r.uid || 277, cur_th_index: st.limitWarTheme, can_change_th: 1,
        cur_buy_status: st.limitWarBought, charge_id: 10941, redirect: '',
        themes_list: [mkTheme(1, 3010315, 'Chủ Đề Rayquaza'), mkTheme(2, 3020315, 'Chủ Đề Lugia')],
      });
    },
    9762: (r, send) => { st.limitWarTheme = +r.th_index || 1; send(9762, { result: 0, uid: +r.uid || 277, cur_th_index: st.limitWarTheme, can_change_th: 1 }); },
    9763: (r, send) => {
      const rw = +r.rw_index || 1, ty = +r.reward_type || 1;
      if (ty === 1 && !st.limitWarBasicDrawn.includes(rw)) { st.limitWarBasicDrawn.push(rw); BAG.giveItems([[2, 300 * rw], [10006, 2]], send); }
      if (ty === 2 && st.limitWarBought && !st.limitWarAdvDrawn.includes(rw)) { st.limitWarAdvDrawn.push(rw); BAG.giveItems([[2, 800 * rw], [41000 + st.limitWarTheme, 5]], send); }
      H[9761](r, (op, d) => {
        const curTh = d.themes_list.find(x => x.th_index === st.limitWarTheme) || d.themes_list[0];
        send(9763, { result: 0, uid: d.uid, can_change_th: 1, themes: curTh });
      });
    },
    9764: (r, send) => {
      H[9761](r, (op, d) => {
        const curTh = d.themes_list.find(x => x.th_index === st.limitWarTheme) || d.themes_list[0];
        const give = [];
        curTh.warorder_term_list.forEach(t => {
          if (t.basic_status === 1) { st.limitWarBasicDrawn.push(t.rw_index); t.basic_reward.forEach(x => give.push([x.id, x.num])); t.basic_status = 2; }
          if (t.adv_status === 1) { st.limitWarAdvDrawn.push(t.rw_index); t.adv_reward.forEach(x => give.push([x.id, x.num])); t.adv_status = 2; }
        });
        if (give.length) BAG.giveItems(give, send);
        send(9764, { result: 0, uid: d.uid, can_change_th: 1, themes: curTh });
      });
    },
    9765: (r, send) => H[9761](r, (op, d) => send(9765, { result: 0, uid: d.uid, themes: d.themes_list[0] })),

    // ===== 13. Thời Trang Miễn Phí (9855–9856) & Thời Trang Đặc Biệt (9471–9472) =====
    9855: (r, send) => send(9855, {
      result: 0, uid: +r.uid || 399, suit_id: 1, suit_stage: 1, banner: 'word_free_fashion_001.png',
      task_list: FREE_FASHION_TASKS.map(t => {
        const cur = t.cur();
        const done = st.freeFashionDrawn.includes(t.task_index);
        return {
          task_index: t.task_index, status: done ? 2 : (cur >= t.need ? 1 : 0),
          cur_num: Math.min(cur, t.need), need_num: t.need,
          desc: t.desc, reward: toItems(t.reward), redirect: '',
        };
      }),
    }),
    9856: (r, send) => {
      const idx = +r.index || 1;
      const t = FREE_FASHION_TASKS.find(x => x.task_index === idx);
      if (!t || t.cur() < t.need || st.freeFashionDrawn.includes(idx)) return send(9856, { result: 1, uid: +r.uid || 399, index: idx });
      st.freeFashionDrawn.push(idx);
      BAG.giveItems(t.reward, send);
      send(9856, { result: 0, uid: +r.uid || 399, index: idx });
      H[9855](r, send);
    },
    9471: (r, send) => send(9471, {
      result: 0, uid: +r.uid || 329, charge_id: 10601, origin_price: 198,
      reward_list: toItems([[61002, 1], [62002, 1], [63002, 1], [64002, 1], [2, 3000]]),
      fashion_info: [{ type: 1, index: 4 }, { type: 2, index: 2 }, { type: 3, index: 3 }, { type: 4, index: 5 }],
      status: st.fashionSellDrawn ? 2 : (st.fashionSellBought ? 1 : 0),
    }),
    9472: (r, send) => {
      if (!st.fashionSellBought || st.fashionSellDrawn) return send(9472, { result: 1, uid: +r.uid || 329 });
      st.fashionSellDrawn = 1;
      BAG.giveItems([[61002, 1], [62002, 1], [63002, 1], [64002, 1], [2, 3000]], send);
      send(9472, { result: 0, uid: +r.uid || 329 });
      H[9471](r, send);
    },

    // ===== 14. Mèo Chiêu Tài (9340–9343) =====
    9340: (r, send) => {
      const tiers = [500, 1000, 2000, 5000, 10000, 20000];
      const cost = tiers[Math.min(st.fortuneCatCount, tiers.length - 1)];
      send(9340, {
        result: 0, uid: +r.uid || 306, num: st.fortuneCatCount, max_count: tiers.length,
        cost_gold: cost, min_gold: Math.round(cost * 1.25), max_gold: Math.round(cost * 2.0),
        need_vip: 0, charge_gold: 0, cur_charge_gold: st.totalCharge,
        log_list: st.fortuneCatLogs.slice(-10),
        desc: 'Đặt cược Kim Cương nhận ngay x1.25 đến x2.0 Kim Cương hoàn trả!',
      });
    },
    9341: (r, send) => {
      const tiers = [500, 1000, 2000, 5000, 10000, 20000];
      if (st.fortuneCatCount >= tiers.length) return send(9341, { result: 2, uid: +r.uid || 306, get_gold: 0 });
      const cost = tiers[st.fortuneCatCount];
      const pay = BAG.takeItems([[2, cost]], send);
      if (!pay.ok) return send(9341, { result: 1, uid: +r.uid || 306, get_gold: 0 });
      const mul = 1.25 + Math.random() * 0.75;
      const gain = Math.round(cost * mul);
      st.fortuneCatCount++;
      st.fortuneCatLogs.push({ log_index: st.fortuneCatLogs.length + 1, role_name: role.name || 'HLV', get_gold: gain });
      BAG.giveItems([[2, gain]], send);
      send(9341, { result: 0, uid: +r.uid || 306, get_gold: gain });
      H[9340](r, send);
    },
    9342: (r, send) => send(9342, { result: 0, uid: +r.uid || 306, log_list: st.fortuneCatLogs.slice(-10) }),
    9343: (r, send) => send(9343, { result: 0, uid: +r.uid || 306, get_gold: 0 }),

    // ===== 15. Lễ Hội / Nhiệm Vụ / Toàn Server / Sưu Tầm (9320–9321, 9431–9432, 9501–9502, 9511–9512, 9630–9631, 9906–9907) =====
    9431: (r, send) => send(9431, {
      result: 0, uid: +r.uid || 236, banner: 'resource/assets/gameui/33_act/27_topicExchange/bg_word_topicExchange_0005.png',
      act_celebrate_task_list: CELEBRATE_TASKS.map(t => {
        const cur = t.cur();
        return {
          group: t.group, index: t.index, finish_num: Math.min(cur, t.need), need_num: t.need,
          desc: t.desc, redirect: '', status: st.celebrateDrawn.includes(t.index) ? 2 : (cur >= t.need ? 1 : 0),
          reward: toItems(t.reward),
        };
      }),
    }),
    9432: (r, send) => {
      const idx = +r.index || 1;
      const t = CELEBRATE_TASKS.find(x => x.index === idx);
      if (!t || t.cur() < t.need || st.celebrateDrawn.includes(idx)) return send(9432, { result: 1, uid: +r.uid || 236, index: idx });
      st.celebrateDrawn.push(idx);
      BAG.giveItems(t.reward, send);
      send(9432, { result: 0, uid: +r.uid || 236, index: idx });
      H[9431](r, send);
    },
    9501: (r, send) => H[9431](r, (op, d) => send(9501, { result: 0, uid: d.uid, banner: '', task_list: d.act_celebrate_task_list })),
    9502: (r, send) => H[9432](r, (op, d) => send(9502, d)),
    9511: (r, send) => send(9511, {
      result: 0, uid: +r.uid || 236, banner: '',
      task_list: CELEBRATE_TASKS.map(t => {
        const cur = t.cur();
        return {
          group: t.group, index: t.index, finish_num: Math.min(cur, t.need), need_num: t.need,
          desc: t.desc, redirect: '', status: st.globalTaskDrawn.includes(t.index) ? 2 : (cur >= t.need ? 1 : 0),
          reward: toItems(t.reward), max_num: 999, cur_num: 100,
        };
      }),
    }),
    9512: (r, send) => {
      const idx = +r.index || 1;
      const t = CELEBRATE_TASKS.find(x => x.index === idx);
      if (!t || st.globalTaskDrawn.includes(idx)) return send(9512, { result: 1, uid: +r.uid || 236, index: idx });
      st.globalTaskDrawn.push(idx);
      BAG.giveItems(t.reward, send);
      send(9512, { result: 0, uid: +r.uid || 236, index: idx });
    },
    9630: (r, send) => send(9630, {
      result: 0, uid: +r.uid || 236, banner: '',
      task_list: CELEBRATE_TASKS.map(t => ({
        index: t.index, task_desc: t.desc, reward: toItems(t.reward), redirect: '',
        status: st.optTaskDrawn.includes(t.index) ? 2 : (t.cur() >= t.need ? 1 : 0),
      })),
    }),
    9631: (r, send) => {
      const idx = +r.index || 1;
      const t = CELEBRATE_TASKS.find(x => x.index === idx);
      if (!t || st.optTaskDrawn.includes(idx)) return send(9631, { result: 1, uid: +r.uid || 236, index: idx });
      st.optTaskDrawn.push(idx);
      BAG.giveItems(t.reward, send);
      send(9631, { result: 0, uid: +r.uid || 236, index: idx });
    },
    9906: (r, send) => send(9906, {
      result: 0, uid: +r.uid || 2109, banner: '../27_topicExchange/bg_word_xsrw_0001.png', end_time: now() + 86400 * 30, show_end_time: now() + 86400 * 30,
      task_list: WORLD_TASKS.map(t => {
        const cur = t.cur();
        return {
          task_index: t.task_index, status: st.worldTaskDrawn.includes(t.task_index) ? 2 : (cur >= t.need ? 1 : 0),
          cur_num: Math.min(cur, t.need), need_num: t.need, desc: t.desc, reward: toItems(t.reward), redirect: '',
        };
      }),
    }),
    9907: (r, send) => {
      const idx = +r.task_index || 1;
      const t = WORLD_TASKS.find(x => x.task_index === idx);
      if (!t || t.cur() < t.need || st.worldTaskDrawn.includes(idx)) return send(9907, { result: 1, uid: +r.uid || 2109, task_index: idx });
      st.worldTaskDrawn.push(idx);
      BAG.giveItems(t.reward, send);
      send(9907, { result: 0, uid: +r.uid || 2109, task_index: idx });
      H[9906](r, send);
    },
    9320: (r, send) => {
      const cnt = getHeroCount();
      send(9320, {
        uid: +r.uid || 236, reward_status: st.collectDrawn ? 2 : (cnt >= 5 ? 1 : 0),
        reward_card_id: 1460105, reward_item_list: toItems([[2, 3000], [10006, 10]]),
        title_pic: '', bg_ground: '', ui_type: 1,
        task_list: [{ index: 1, event: 'hero', value: Math.min(cnt, 5), target_value: 5, desc: 'Sở hữu 5 Pokémon', panel: '', quick_panel: '', status: cnt >= 5 ? 1 : 0 }],
      });
    },
    9321: (r, send) => {
      if (st.collectDrawn) return send(9321, { result: 1, uid: +r.uid || 236 });
      st.collectDrawn = 1;
      BAG.giveItems([[2, 3000], [10006, 10]], send);
      send(9321, { result: 0, uid: +r.uid || 236 });
    },

    // ===== 16. Siêu Đầu Tư / Quà Tất Yếu / Quà 7 Ngày Nạp / Tự Chọn / May Mắn / Đặc Quyền (9836–9851, 9891–9893, 9670–9683, 9711–9714) =====
    9891: (r, send) => send(9891, {
      result: 0, uid: +r.uid || 1104, banner: 'bg_word_worthy_investment_001.png', act_day: st.loginDays,
      theme_list: toItems([[2, 10000], [41001, 20]]),
      theme_status: st.worthyThemeDrawn ? 2 : (st.worthyPagesBought.length >= 2 ? 1 : 0),
      page_list: [1, 2, 3].map(p => {
        const bought = st.worthyPagesBought.includes(p);
        return {
          page: p, page_name: `Gói Đầu Tư ${p}`, charge_id: 10800 + p, page_status: bought ? 1 : 0,
          day_list: Array.from({ length: 5 }, (_, i) => {
            const d = i + 1, k = `${p}_${d}`;
            return {
              day: d, gift_name: `Ngày ${d}`,
              reward: toItems([[2, 800 * p * d], [10006, 2 * p]]),
              status: st.worthyDaysDrawn[k] ? 2 : (bought && st.loginDays >= d ? 1 : 0),
            };
          }),
        };
      }),
    }),
    9892: (r, send) => {
      const p = +r.page || 1, d = +r.day || 1, k = `${p}_${d}`;
      if (!st.worthyPagesBought.includes(p) || st.worthyDaysDrawn[k]) return send(9892, { result: 1, uid: +r.uid || 1104, page: p, day: d });
      st.worthyDaysDrawn[k] = 1;
      BAG.giveItems([[2, 800 * p * d], [10006, 2 * p]], send);
      send(9892, { result: 0, uid: +r.uid || 1104, page: p, day: d });
      H[9891](r, send);
    },
    9893: (r, send) => {
      if (st.worthyThemeDrawn || st.worthyPagesBought.length < 2) return send(9893, { result: 1, uid: +r.uid || 1104 });
      st.worthyThemeDrawn = 1;
      BAG.giveItems([[2, 10000], [41001, 20]], send);
      send(9893, { result: 0, uid: +r.uid || 1104 });
      H[9891](r, send);
    },
    9836: (r, send) => send(9836, {
      result: 0, uid: +r.uid || 195, banner: 'word_Must_buy_001.png', desc: 'Quà Tất Yếu hàng ngày siêu hời!',
      pack_list: [{
        pack_index: 1, pack_name: 'Gói Tất Yếu', pack_charge_id: 10904,
        free_reward: toItems([[2, 500], [10006, 2]]),
        free_reward_status: st.mustBuyFreeDrawn.includes(1) ? 2 : 1,
        buy_time: Object.values(st.mustBuyBought).reduce((a, b) => a + b, 0),
        need_buy_time: 3, all_buy_reward: toItems([[2, 5000], [10055, 10]]),
        gift_list: [1, 2, 3].map(g => ({
          gift_index: g, gift_name: `Quà Tất Yếu ${g}`, gift_bg: '', gift_charge_id: 10900 + g,
          gift_rebate: 500, day_buy_time: st.mustBuyBought[g] || 0, gift_limit_time: 5,
          gift_lev_name: 'Lv.1', status: (st.mustBuyBought[g] || 0) > 0 ? 1 : 0,
          gift_cur_lev: 1, gift_buy_time: st.mustBuyBought[g] || 0,
          gift_lev_list: [{ lev: 1, gift_up_time: 1, reward: toItems([[2, 1000 * g], [10006, 5 * g]]), show_lev_preview: toItems([[2, 1000 * g]]) }],
        })),
      }],
    }),
    9837: (r, send) => { BAG.giveItems([[2, 1000], [10006, 5]], send); send(9837, { result: 0, uid: +r.uid || 195, pack_index: +r.pack_index || 1, gift_index: +r.gift_index || 1 }); },
    9838: (r, send) => {
      const p = +r.pack_index || 1;
      if (st.mustBuyFreeDrawn.includes(p)) return send(9838, { result: 1, uid: +r.uid || 195, pack_index: p });
      st.mustBuyFreeDrawn.push(p);
      BAG.giveItems([[2, 500], [10006, 2]], send);
      send(9838, { result: 0, uid: +r.uid || 195, pack_index: p });
      H[9836](r, send);
    },
    9839: (r, send) => {
      const p = +r.pack_index || 1;
      if (st.mustBuyAllDrawn.includes(p)) return send(9839, { result: 1, uid: +r.uid || 195, pack_index: p });
      st.mustBuyAllDrawn.push(p);
      BAG.giveItems([[2, 5000], [10055, 10]], send);
      send(9839, { result: 0, uid: +r.uid || 195, pack_index: p });
    },
    9841: (r, send) => send(9841, {
      result: 0, uid: +r.uid || 195, banner: '', desc: 'Gói Đặc Quyền VIP!',
      gift_list: [1, 2].map(g => ({
        gift_index: g, gift_name: `Đặc Quyền ${g}`, discount: 20, charge_id: 10910 + g,
        day_buy_time: st.privGiftBought[g] || 0, day_limit_time: 3, to_free_buy_time: 3,
        status: (st.privGiftBought[g] || 0) > 0 ? 1 : 0, reward: toItems([[2, 2000 * g], [10006, 5 * g]]),
      })),
    }),
    9842: (r, send) => { BAG.giveItems([[2, 2000], [10006, 5]], send); send(9842, { result: 0, uid: +r.uid || 195, gift_index: +r.gift_index || 1 }); },
    9850: (r, send) => send(9850, {
      result: 0, uid: +r.uid || 398, is_buy: st.sevenDayChargeBought, banner: 'bg_word_7day_gift_0001.png', showing_id: 1460105, charge_id: 10701,
      gift_list: Array.from({ length: 7 }, (_, i) => {
        const idx = i + 1;
        return {
          index: idx, name: `Quà Ngày ${idx}`,
          status: st.sevenDayChargeDrawn.includes(idx) ? 2 : (st.sevenDayChargeBought ? 1 : 0),
          reward: toItems([[2, 1000 * idx], [10006, 3 + idx], [21300, 2000 * idx]]),
        };
      }),
    }),
    9851: (r, send) => {
      const idx = +r.index || 1;
      if (!st.sevenDayChargeBought || st.sevenDayChargeDrawn.includes(idx)) {
        return send(9851, { result: 1, uid: +r.uid || 398, index: idx, draw_item: { index: idx, status: 0, name: '', reward: [] } });
      }
      st.sevenDayChargeDrawn.push(idx);
      const rew = [[2, 1000 * idx], [10006, 3 + idx], [21300, 2000 * idx]];
      BAG.giveItems(rew, send);
      send(9851, { result: 0, uid: +r.uid || 398, index: idx, draw_item: { index: idx, status: 2, name: `Quà Ngày ${idx}`, reward: toItems(rew) } });
    },
    9670: (r, send) => send(9670, { result: 0, uid: +r.uid || 266, bg_card: '', optional_gift: [] }),
    9671: (r, send) => send(9671, { result: 0, uid: +r.uid || 266, charge_id: 10921, optional_gift: [] }),
    9672: (r, send) => { BAG.giveItems([[2, 2000], [10006, 10]], send); send(9672, { result: 0, uid: +r.uid || 266, optional_gift: [] }); },
    9673: (r, send) => send(9673, { result: 0, uid: +r.uid || 266, optional_gift: [] }),
    9681: (r, send) => send(9681, {
      result: 0, uid: +r.uid || 266,
      gift_list: [{
        index: 1, charge_id: 10931, event_desc: 'Gói Quà May Mắn Siêu Rẻ',
        reward: toChestItems([[1, 2, 1500], [1, 10006, 10]]), expire_time: now() + 86400 * 7,
        icon: '', discount: 10, status: st.luckyGiftDrawn.includes(1) ? 2 : (st.luckyGiftBought.includes(1) ? 1 : 0),
      }],
    }),
    9682: (r, send) => H[9681](r, (op, d) => send(9682, { result: 0, uid: d.uid, index: 1, gift_list: d.gift_list })),
    9683: (r, send) => {
      const idx = +r.index || 1;
      if (!st.luckyGiftDrawn.includes(idx)) { st.luckyGiftDrawn.push(idx); BAG.giveItems([[2, 1500], [10006, 10]], send); }
      send(9683, { result: 0, uid: +r.uid || 266, index: idx });
    },
    9711: (r, send) => send(9711, { result: 0, uid: +r.uid || 109, cur_theme_id: st.themeChargeCur, charge_money: st.totalCharge, theme_status: 1, theme_list: [] }),
    9712: (r, send) => { st.themeChargeCur = +r.cur_theme_id || 1; send(9712, { result: 0, uid: +r.uid || 109, cur_theme_id: st.themeChargeCur }); },
    9713: (r, send) => { BAG.giveItems([[2, 2000]], send); send(9713, { result: 0, uid: +r.uid || 109, cur_theme_id: st.themeChargeCur }); },
    9714: (r, send) => { BAG.giveItems([[10006, 5]], send); send(9714, { result: 0, uid: +r.uid || 109, cur_theme_id: st.themeChargeCur, shop_id: +r.shop_id || 1 }); },

    // ===== 17. 9 Ô Kho Báu (9591–9595) & Rương Thần Bí Mới (9846–9849) =====
    9591: (r, send) => {
      const showRewards = Array.from({ length: 9 }, (_, i) => ({
        show_index: i + 1,
        reward: toItems(i === 8 ? [[41001, 10], [2, 2000]] : [[2, 300 + i * 100], [10006, 2]]),
        is_opened: st.nineBoxOpened.includes(i + 1) ? 1 : 0,
      }));
      send(9591, {
        result: 0, uid: +r.uid || 241, cur_layer: st.nineBoxLayer, act_type: 41,
        can_show_next: st.nineBoxOpened.includes(9) ? 1 : 0,
        opened_list: st.nineBoxOpened.map(b => ({ box_id: b, dial_item: toItems([[2, 500]]) })),
        next_cost_item: toItems([[2, 200]]), once_cost_item: toItems([[2, 1500]]),
        dial_reward_list: [{ layer: st.nineBoxLayer, reward: showRewards }],
        rank_reward: [], reset_type: 1,
      });
    },
    9592: (r, send) => send(9592, { result: 0, uid: +r.uid || 241, index: +r.index || 1, rank_list: [], my_rank_role: { role_id: role.role_id || 1, simple_role: PVP ? PVP.mySimpleRole() : {}, rank: 1, rank_num: st.nineBoxLayer * 10 } }),
    9593: (r, send) => {
      const box = +r.box_id || 1;
      const pay = BAG.takeItems([[2, 200]], send);
      if (!pay.ok) return send(9593, { result: 1, uid: +r.uid || 241, box_id: box, show_index: 1, next_cost_item: [], once_cost_item: [], is_ultimate_prize: 0, gain_item: [] });
      if (!st.nineBoxOpened.includes(box)) st.nineBoxOpened.push(box);
      const isBig = box === 9 || st.nineBoxOpened.length >= 9 ? 1 : 0;
      const rew = isBig ? [[41001, 10], [2, 2000]] : [[2, 500], [10006, 2]];
      BAG.giveItems(rew, send);
      send(9593, { result: 0, uid: +r.uid || 241, box_id: box, show_index: box, next_cost_item: toItems([[2, 200]]), once_cost_item: toItems([[2, 1500]]), is_ultimate_prize: isBig, gain_item: toItems(rew) });
    },
    9594: (r, send) => { st.nineBoxLayer++; st.nineBoxOpened = []; send(9594, { result: 0, uid: +r.uid || 241 }); H[9591](r, send); },
    9595: (r, send) => {
      const pay = BAG.takeItems([[2, 1500]], send);
      if (!pay.ok) return send(9595, { result: 1, uid: +r.uid || 241, gain_item: [] });
      st.nineBoxOpened = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      const rew = [[41001, 10], [2, 4000], [10006, 10]];
      BAG.giveItems(rew, send);
      send(9595, { result: 0, uid: +r.uid || 241, gain_item: toItems(rew) });
      H[9591](r, send);
    },
    9846: (r, send) => send(9846, {
      result: 0, uid: +r.uid || 297, banner: '', floor: st.chestNewFloor,
      show_info_list: [{ type: 1, id: 41001 }, { type: 1, id: 41002 }],
      box_list: st.chestNewOpened.map(pos => ({ pos, items: toChestItems([[1, 2, 500]]), is_big: pos === 1 ? 1 : 0 })),
      big_reward_list: [
        { index: 1, items: { type: 1, id: 41001, num: 15 }, chest_num: 0, max_num: 10, unlock_floor: 1 },
        { index: 2, items: { type: 1, id: 41002, num: 15 }, chest_num: 0, max_num: 10, unlock_floor: 1 },
        { index: 3, items: { type: 1, id: 21501, num: 3 }, chest_num: 0, max_num: 10, unlock_floor: 1 },
      ],
      cost: toItems([[2, 200]]), big_reward_choose: st.chestNewBigChoice, is_all_end: 0,
    }),
    9847: (r, send) => { st.chestNewBigChoice = +r.index || 1; send(9847, { result: 0, uid: +r.uid || 297, index: st.chestNewBigChoice }); },
    9848: (r, send) => {
      const pos = +r.pos || 1;
      const pay = BAG.takeItems([[2, 200]], send);
      if (!pay.ok) return send(9848, { result: 1, uid: +r.uid || 297, pos, box: { pos, items: [], is_big: 0 } });
      if (!st.chestNewOpened.includes(pos)) st.chestNewOpened.push(pos);
      const isBig = st.chestNewOpened.length >= 4 ? 1 : 0;
      const rew = isBig ? [[41000 + st.chestNewBigChoice, 15]] : [[2, 500], [10006, 3]];
      BAG.giveItems(rew, send);
      send(9848, { result: 0, uid: +r.uid || 297, pos, box: { pos, items: toChestItems(rew.map(([id, n]) => [1, id, n])), is_big: isBig } });
    },
    9849: (r, send) => { st.chestNewFloor++; st.chestNewOpened = []; send(9849, { result: 0, uid: +r.uid || 297 }); H[9846](r, send); },

    // ===== 18. Đua Top / Cửa Hàng Sale / Hồi Quy / Mời Bạn / Các Sự Kiện Phụ (toàn bộ 9xxx còn lại) =====
    9130: (r, send) => send(9130, { result: 0, item_id: 2, time: now() + 86400 * 30 }),
    9230: (r, send) => send(9230, { uid: +r.uid || 116, result: 0, shop_type: 1, shop_end_time: now() + 86400 * 30, tag_image: '' }),
    9811: (r, send) => {
      const myP = getPowerNow();
      const myRow = {
        rank: 1, reward: toItems([[2, 10000], [41001, 20]]), min_value: 100000,
        role: { role_id: role.role_id || 1, lev: getRoleLev(), rank: 1, name: role.name || 'HLV', face_id: (role.role_icon && role.role_icon.face_id) || 1, frame_id: 0, value: Math.min(2000000000, myP) },
      };
      send(9811, { result: 0, uid: +r.uid || 288, banner: '', rank_type: 1, rank_title: 'Đua Top Lực Chiến', fashion_info: [], rank_list: [myRow], my_rank: myRow });
    },
    9521: (r, send) => send(9521, { result: 0, uid: +r.uid || 288, data_list: [] }),
    9626: (r, send) => send(9626, { result: 0, uid: +r.uid || 288, rank_list: [], my_cost: st.spentGold, rank_end_time: now() + 86400 * 7, desc: 'BXH Tiêu Phí Kim Cương Liên Server' }),
    9491: (r, send) => send(9491, { result: 0, uid: +r.uid || 236, banner: '', bg: '', card_id: 1460105, dun_type_list: [{ dun_type: 1, preview_items: toItems([[2, 500], [20601, 2000]]) }], desc: 'Nhân đôi rơi đồ Phó Bản!' }),
    9104: (r, send) => send(9104, {
      result: 0, uid: +r.uid || 236, banner: '', invite_code: 'TTG' + (role.role_id || 10001),
      can_input_invite_code: st.inviteCodeUsed ? 0 : 1, invite_num: 1,
      task_list: [{ id: 1, reward: toItems([[2, 1000], [10006, 5]]), event_desc: 'Mời 1 người bạn', num: 1, max_num: 1, draw_num: st.inviteDrawn.includes(1) ? 1 : 0, status: st.inviteDrawn.includes(1) ? 2 : 1 }],
      invitee_reward: toItems([[2, 500], [10006, 3]]),
    }),
    9105: (r, send) => {
      const idx = +r.index || 1;
      if (!st.inviteDrawn.includes(idx)) { st.inviteDrawn.push(idx); BAG.giveItems([[2, 1000], [10006, 5]], send); }
      send(9105, { result: 0, uid: +r.uid || 236, index: idx });
    },
    9106: (r, send) => { st.inviteCodeUsed = 1; BAG.giveItems([[2, 500], [10006, 3]], send); send(9106, { result: 0, uid: +r.uid || 236 }); },
    9107: (r, send) => send(9107, { result: 0, uid: +r.uid || 236, role_list: [] }),
    9541: (r, send) => send(9541, { result: 0, uid: +r.uid || 55, rule_list: [] }),
    9542: (r, send) => send(9542, { result: 0, uid: +r.uid || 55, hero_uid: +r.hero_uid || 0, item_list: [], card_id: 0, card_list: [] }),
    9543: (r, send) => send(9543, { result: 0, uid: +r.uid || 55, hero_uid: +r.hero_uid || 0, item_list: [], hero_item: [] }),
    9606: (r, send) => send(9606, { result: 0, uid: +r.uid || 55, data_list: [], day_max_num: 10, today_num: 0 }),
    9607: (r, send) => send(9607, { result: 0, uid: +r.uid || 55, card_uid: +r.card_uid || 0, reward_list: [] }),
    9608: (r, send) => send(9608, { result: 0, uid: +r.uid || 55, card_uid: +r.card_uid || 0, reward_list: [], today_num: 1 }),
    9581: (r, send) => send(9581, { result: 0, uid: +r.uid || 55, description: 'Hoán đổi 10 sao', star_exchange: [] }),
    9582: (r, send) => send(9582, { result: 0, uid: +r.uid || 55, card_id: 0 }),
    9621: (r, send) => send(9621, { result: 0, uid: +r.uid || 55, data_list: [], day_max_num: 10, today_num: 0 }),
    9622: (r, send) => send(9622, { result: 0, uid: +r.uid || 55, card_uid: +r.card_uid || 0, exchange_loss: [], reward_list: [] }),
    9623: (r, send) => send(9623, { result: 0, uid: +r.uid || 55, card_uid: +r.card_uid || 0, reward_list: [], today_num: 1 }),
    9821: (r, send) => send(9821, { result: 0, uid: +r.uid || 55, banner: '', cur_energy: 100, day_get_energy: 100, day_max_energy: 100, cost_energy: 50, source_hero_list: [], desc: 'Giao lưu hoán đổi Pokémon' }),
    9822: (r, send) => send(9822, { result: 0, uid: +r.uid || 55, hero_uid: +r.hero_uid || 0, target_hero_list: [] }),
    9823: (r, send) => send(9823, { result: 0, uid: +r.uid || 55, hero_uid: +r.hero_uid || 0, target_card_id: +r.target_card_id || 0 }),
    9872: (r, send) => send(9872, { result: 0, uid: +r.uid || 236, banner: '', item_id: 2, cur_money: st.totalCharge, each_money: 10, each_item_list: toItems([[2, 100]]), unrecive_num: 0, redirect_rank: '', redirect_2: '', show_reward: toItems([[2, 5000]]) }),
    9873: (r, send) => send(9873, { result: 0, uid: +r.uid || 236, log_list: [] }),
    9874: (r, send) => send(9874, { result: 0, uid: +r.uid || 236, num: 0 }),
    9875: (r, send) => { st.flowersSent += Math.max(1, +r.num || 1); send(9875, { result: 0, uid: +r.uid || 236, target_id: +r.target_id || 0 }); },
    9876: (r, send) => send(9876, { result: 0, uid: +r.uid || 236, log_id: +r.log_id || 0, num: 0 }),
    9882: (r, send) => send(9882, { result: 0, uid: +r.uid || 2103, is_key_theme: 1, pos: +r.pos || 1, theme_list: [{ theme_id: 1, item_list: [{ index: 1, item: toChestItems([[1, 2, 1000]]) }] }] }),
    9883: (r, send) => send(9883, { result: 0, uid: +r.uid || 2103, pos: +r.pos || 1, index: +r.index || 1 }),
    // Các gói xã hội / chia sẻ / sự kiện chủ đề phụ (đảm bảo 100% không thiếu opcode)
    9210: (r, send) => send(9210, { result: 0, uid: +r.uid || 0, num: 0, max_num: 1, status: 1, reward: toItems([[2, 500]]) }),
    9211: (r, send) => { BAG.giveItems([[2, 500]], send); send(9211, { result: 0, uid: +r.uid || 0 }); },
    9220: (r, send) => send(9220, { result: 0, uid: +r.uid || 0, status: 1, reward: toItems([[2, 500]]) }),
    9221: (r, send) => { BAG.giveItems([[2, 500]], send); send(9221, { result: 0, uid: +r.uid || 0 }); },
    9290: (r, send) => send(9290, { result: 0, uid: +r.uid || 0, gift_list: [] }),
    9292: (r, send) => send(9292, { result: 0, uid: +r.uid || 0 }),
    9300: (r, send) => send(9300, { result: 0, uid: +r.uid || 0, ach_list: [] }),
    9301: (r, send) => { BAG.giveItems([[2, 200]], send); send(9301, { result: 0, uid: +r.uid || 0 }); },
    9303: (r, send) => send(9303, { result: 0, uid: +r.uid || 0 }),
    9331: (r, send) => send(9331, { result: 0, uid: +r.uid || 0, rank_theme_list: [] }),
    9332: (r, send) => send(9332, { result: 0, uid: +r.uid || 0, rank_list: [], my_rank: 1, my_value: getPowerNow() }),
    9334: (r, send) => { BAG.giveItems([[2, 500]], send); send(9334, { result: 0, uid: +r.uid || 0 }); },
    9335: (r, send) => { BAG.giveItems([[10006, 5]], send); send(9335, { result: 0, uid: +r.uid || 0 }); },
    9336: (r, send) => { BAG.giveItems([[2, 1000]], send); send(9336, { result: 0, uid: +r.uid || 0 }); },
    9361: (r, send) => send(9361, { result: 0, uid: +r.uid || 0, share_num: 1, status: 1, reward: toItems([[2, 500]]) }),
    9362: (r, send) => send(9362, { result: 0, uid: +r.uid || 0 }),
    9363: (r, send) => { BAG.giveItems([[2, 500]], send); send(9363, { result: 0, uid: +r.uid || 0 }); },
    9371: (r, send) => send(9371, { result: 0, uid: +r.uid || 0, status: 1, reward: toItems([[2, 500]]) }),
    9372: (r, send) => send(9372, { result: 0, uid: +r.uid || 0 }),
    9373: (r, send) => { BAG.giveItems([[2, 500]], send); send(9373, { result: 0, uid: +r.uid || 0 }); },
    9376: (r, send) => send(9376, { result: 0, uid: +r.uid || 0, status: 1, reward: toItems([[2, 500]]) }),
    9377: (r, send) => send(9377, { result: 0, uid: +r.uid || 0 }),
    9378: (r, send) => { BAG.giveItems([[2, 500]], send); send(9378, { result: 0, uid: +r.uid || 0 }); },
    9381: (r, send) => send(9381, { result: 0, uid: +r.uid || 0, status: 1, reward: toItems([[2, 500]]) }),
    9382: (r, send) => send(9382, { result: 0, uid: +r.uid || 0 }),
    9383: (r, send) => { BAG.giveItems([[2, 500]], send); send(9383, { result: 0, uid: +r.uid || 0 }); },
    9441: (r, send) => send(9441, { result: 0, uid: +r.uid || 0, banner: '', desc: 'Rơi vật phẩm sự kiện', item_list: [] }),
    9442: (r, send) => send(9442, { result: 0, uid: +r.uid || 0, banner: '', shop_type: 1 }),
    9443: (r, send) => send(9443, { result: 0, uid: +r.uid || 0, banner: '', chest_type: 2 }),
    9481: (r, send) => send(9481, { result: 0, uid: +r.uid || 0, status: 1 }),
    9482: (r, send) => send(9482, { result: 0, uid: +r.uid || 0 }),
    9506: (r, send) => send(9506, { result: 0, uid: +r.uid || 0, banner: '', score: 0, task_list: [] }),
    9507: (r, send) => send(9507, { result: 0, uid: +r.uid || 0, rank_list: [], my_rank: 1 }),
    9508: (r, send) => { BAG.giveItems([[2, 500]], send); send(9508, { result: 0, uid: +r.uid || 0 }); },
    9561: (r, send) => send(9561, { result: 0, uid: +r.uid || 0, task_list: [], score: 0 }),
    9562: (r, send) => send(9562, { result: 0, uid: +r.uid || 0, rank_list: [], my_rank: 1 }),
    9563: (r, send) => { BAG.giveItems([[2, 500]], send); send(9563, { result: 0, uid: +r.uid || 0 }); },
    9571: (r, send) => send(9571, { result: 0, uid: +r.uid || 0, floor: 1, max_floor: 100, support_num: 0 }),
    9573: (r, send) => { BAG.giveItems([[1, 50000]], send); send(9573, { result: 0, uid: +r.uid || 0 }); },
    9574: (r, send) => {
      const atk = myTeam ? myTeam() : [];
      const def = B.makeEnemyTeam((live ? live() : []).slice(0, 6), 5);
      const sim = B.simulate(atk, def);
      const script = B.buildScript(sim, 'bg_101');
      if (sim.win) BAG.giveItems([[2, 300], [20601, 2000]], send);
      send(9574, { result: 0, uid: +r.uid || 0, battle_result: script.battle_result_1 });
    },
    9601: (r, send) => send(9601, { result: 0, uid: +r.uid || 0, banner: '', chest_type: 2 }),
    9616: (r, send) => send(9616, { result: 0, uid: +r.uid || 0, banner: '', cur_theme_id: 1, score: 0, theme_list: [], score_list: [] }),
    9617: (r, send) => { BAG.giveItems([[10006, 2]], send); send(9617, { result: 0, uid: +r.uid || 0, item_list: toChestItems([[1, 10006, 2]]) }); },
    9618: (r, send) => send(9618, { result: 0, uid: +r.uid || 0, cur_theme_id: +r.theme_id || 1 }),
    9619: (r, send) => { BAG.giveItems([[2, 1000]], send); send(9619, { result: 0, uid: +r.uid || 0 }); },
    9641: (r, send) => send(9641, { result: 0, uid: +r.uid || 0, status: 1, reward: toItems([[2, 500]]) }),
    9642: (r, send) => { BAG.giveItems([[2, 500]], send); send(9642, { result: 0, uid: +r.uid || 0 }); },
    9691: (r, send) => send(9691, { result: 0, uid: +r.uid || 0 }),
    9692: (r, send) => send(9692, { result: 0, uid: +r.uid || 0 }),
    9693: (r, send) => send(9693, { result: 0, uid: +r.uid || 0 }),
    9694: (r, send) => send(9694, { result: 0, uid: +r.uid || 0 }),
    9695: (r, send) => send(9695, { result: 0, uid: +r.uid || 0 }),
    9696: (r, send) => send(9696, { result: 0, uid: +r.uid || 0 }),
    9697: (r, send) => send(9697, { result: 0, uid: +r.uid || 0 }),
    9698: (r, send) => send(9698, { result: 0, uid: +r.uid || 0 }),
    9699: (r, send) => send(9699, { result: 0, uid: +r.uid || 0 }),
    9700: (r, send) => send(9700, { result: 0, uid: +r.uid || 0 }),
    9721: (r, send) => send(9721, { result: 0, uid: +r.uid || 0 }),
    9726: (r, send) => send(9726, { result: 0, uid: +r.uid || 0 }),
    9731: (r, send) => send(9731, { result: 0, uid: +r.uid || 0 }),
    9736: (r, send) => send(9736, { result: 0, uid: +r.uid || 0, status: 1, reward: toItems([[2, 1000]]) }),
    9737: (r, send) => send(9737, { result: 0, uid: +r.uid || 0 }),
    9738: (r, send) => { BAG.giveItems([[2, 1000]], send); send(9738, { result: 0, uid: +r.uid || 0 }); },
    9739: (r, send) => send(9739, { result: 0, uid: +r.uid || 0 }),
  };

  function pushInit(send) {
    checkDay();
    send(3019, { role_reg_timestamp: st.regTime });
    send(3020, { config_list: Object.entries(st.clientCfg).map(([k, v]) => ({ key: +k, value: +v })) });
    send(3010, { data_list: buildHomeIcons() });
    send(3012, { data_list: [] });
    send(4345, { charge_list: chargeListMsg() });
    send(9006, {
      entrance_icon: [
        { entrance_id: 1, icon: 'home_btn_xshd.png' },
        { entrance_id: 2, icon: 'home_btn_kfqd.png' },
        { entrance_id: 5, icon: 'home_btn_sztm.png' },
      ],
    });
    send(9000, { act_list: actList() });
    pushNoticeList(send);
  }

  return {
    handlers: H,
    pushInit,
    buildActHeaders,
    buildHomeIcons,
    link: x => { X = x; },
    addSpentGold: n => { st.spentGold += Math.max(0, +n || 0); },
    dump: () => ({ v: 1, st }),
    load: d => {
      if (d && d.st) Object.assign(st, d.st);
      checkDay();
    },
  };
}

module.exports = { make, buildActHeaders, buildHomeIcons, CHARGE_CATALOG };
