// Thần Thú GO – Việt hóa 100% chỉ số, giao diện, kỹ năng trong bộ nhớ (KHÔNG sửa file gốc trong web/)
// Lưu ý thuật ngữ chuẩn: P.ATK = ST Vật Lý, S.ATK = ST Phép, P.DEF = Giáp Vật Lý, S.DEF = Giáp Phép.

const EXACT_KEY_VI = {
  '血量': 'Sinh Lực',
  '物攻': 'ST Vật Lý',
  '特攻': 'ST Phép',
  '物防': 'Giáp Vật Lý',
  '特防': 'Giáp Phép',
  '暴击': 'Bạo Kích',
  '暴击强度': 'ST Bạo Kích',
  '暴抗': 'Kháng Bạo',
  '格挡': 'Chống Đỡ',
  '格挡强度': 'Cường Độ Đỡ',
  '破防': 'Phá Giáp',
  '增伤': 'Tăng ST',
  '减伤': 'Miễn ST',
  '物攻增伤': 'Tăng ST Vật Lý',
  '物攻减伤': 'Giảm ST Vật Lý',
  '特攻增伤': 'Tăng ST Phép',
  '特攻减伤': 'Giảm ST Phép',
  'PVP增伤': 'Tăng ST PVP',
  'PVP减伤': 'Giảm ST PVP',
  'BOSS增伤': 'Tăng ST BOSS',
  'BOSS减伤': 'Giảm ST BOSS',
  '控制增强': 'Tăng Khống Chế',
  '控制抵抗': 'Kháng Khống Chế',
  '魂心物攻': 'Hồn Tâm ST VL',
  '魂心物防': 'Hồn Tâm Giáp VL',
  '魂心特攻': 'Hồn Tâm ST Phép',
  '魂心特防': 'Hồn Tâm Giáp Phép',
  '起源血量': 'Origin Sinh Lực',
  '起源物攻': 'Origin ST VL',
  '起源物防': 'Origin Giáp VL',
  '起源特攻': 'Origin ST Phép',
  '起源特防': 'Origin Giáp Phép',
  '防御': 'Phòng Thủ',
  '攻击': 'Tấn Công',
  '潜力开发': 'Khai Phá Tiềm Lực',
  '魂心': 'Hồn Tâm',
  '神佑': 'Chúc Phúc',
  '公会': 'Bang Hội',
  '公 会': 'Bang Hội',
  '起源宠物': 'Thú Origin',
  '服': 'Máy Chủ',
  '当前服务器': 'Máy Chủ Hiện Tại',
  '所在服：': 'Máy Chủ:',
  '待出发~': 'Chờ xuất phát~',
  '公园事件': 'Sự Kiện Công Viên',
  '打开后可获得2级橙色幸运宝珠1个': 'Mở nhận được 1 Ngọc May Mắn Lv.2 (Cam)',
  '起源宠物饮用后可以获得起源能力强化，提升属性！': 'Thú Origin dùng xong sẽ cường hóa năng lực Origin, tăng thuộc tính!',
  '一暴走绵羊一': '— Cừu Cuồng Bạo —',
  '10%控制抵抗': 'Kháng Khống Chế 10%',
  '兑换成功！': 'Đổi mã quà thành công! Vật phẩm đã vào túi đồ!',
  '礼包兑换码已经被使用': 'Mã quà này bạn đã nhập rồi!',
  '不存在该兑换码': 'Mã quà không tồn tại, vui lòng kiểm tra lại!',
  '已领过同类礼包兑换码': 'Bạn đã nhận loại mã quà này rồi!',
  '兑换码已过期': 'Mã quà đã hết hạn!',
  '兑换码已禁用': 'Mã quà đã bị khóa!',
  '礼包兑换': 'Đổi Mã Quà',
  '请输入兑换码': 'Nhập mã quà tặng...',
  '切磋': 'So tài',
  '下阶': 'Bậc sau',
};

// Danh sách thay thế cụm từ (từ dài -> ngắn để tránh cắt nhầm cụm dài)
const PHRASE_RULES = [
  [/Soul Heart P\.ATK/gi, 'Hồn Tâm ST Vật Lý'],
  [/Soul Heart P\.DEF/gi, 'Hồn Tâm Giáp Vật Lý'],
  [/Soul Heart S\.ATK/gi, 'Hồn Tâm ST Phép'],
  [/Soul Heart S\.DEF/gi, 'Hồn Tâm Giáp Phép'],
  [/Origin P\.ATK/gi, 'Origin ST Vật Lý'],
  [/Origin P\.DEF/gi, 'Origin Giáp Vật Lý'],
  [/Origin S\.ATK/gi, 'Origin ST Phép'],
  [/Origin S\.DEF/gi, 'Origin Giáp Phép'],
  [/P\.ATK DMG BST/gi, 'Tăng ST Vật Lý'],
  [/P\.ATK DMG Boost/gi, 'Tăng ST Vật Lý'],
  [/P\.ATK DMG RDCT/gi, 'Giảm ST Vật Lý'],
  [/S\.ATK DMG Boost/gi, 'Tăng ST Phép'],
  [/S\.ATK DMG BST/gi, 'Tăng ST Phép'],
  [/S\.ATK DMG RDCT/gi, 'Giảm ST Phép'],
  [/PVP DMG Boost/gi, 'Tăng ST PVP'],
  [/PVP DMG RDCT/gi, 'Giảm ST PVP'],
  [/BOSS DMG Boost/gi, 'Tăng ST BOSS'],
  [/BOSS DMG RDCT/gi, 'Giảm ST BOSS'],
  [/DMG Boost Crit/gi, 'Tăng ST Bạo Kích'],
  [/P\.ATK DMG/gi, 'ST Vật Lý'],
  [/S\.ATK DMG/gi, 'ST Phép'],
  [/DMG Boost/gi, 'Tăng Sát Thương'],
  [/DMG RDCT/gi, 'Miễn Sát Thương'],
  [/Crit Chance/gi, 'Tỷ Lệ Bạo Kích'],
  [/Crit Rate/gi, 'Tỷ Lệ Bạo Kích'],
  [/Crit INT/gi, 'ST Bạo Kích'],
  [/Crit Res/gi, 'Kháng Bạo'],
  [/Block Res/gi, 'Phá Chống Đỡ'],
  [/Control Boost/gi, 'Tăng Khống Chế'],
  [/Control Res/gi, 'Kháng Khống Chế'],
  [/Kiểm soát Res/gi, 'Kháng Khống Chế'],
  [/Gods Trials?/gi, 'Thí Luyện Thần'],
  [/Guard Break/gi, 'Phá Giáp'],
  [/Block INT/gi, 'Cường Độ Đỡ'],
  [/Potential Cultivation/gi, 'Khai Phá Tiềm Lực'],
  [/Soul Heart/gi, 'Hồn Tâm'],
  [/Skill Cơ Bản/g, 'Kỹ Năng Thường'],
  [/Skill Nộ/g, 'Tuyệt Kỹ'],
  [/ATK Thường/g, 'Đánh Thường'],
  [/Upgrade rear row/gi, 'Tăng hàng sau'],
  [/Fold Up/gi, 'Thu gọn'],
  [/Drop Down/gi, 'Mở rộng'],
  [/P\.ATK/g, 'ST Vật Lý'],
  [/S\.ATK/g, 'ST Phép'],
  [/P\.DEF/g, 'Giáp Vật Lý'],
  [/S\.DEF/g, 'Giáp Phép'],
  [/\bCrit\b/g, 'Bạo Kích'],
  [/\bBlock\b/g, 'Chống Đỡ'],
  [/\bDMG\b/g, 'Sát Thương'],
  [/Miễn Sát Thương\s+RDCT/gi, 'Miễn Sát Thương'],
  [/\bRDCT\b/gi, 'Giảm ST'],
  [/\bBoost\b/g, 'Tăng'],
  [/\bHP\b/g, 'Sinh Lực'],
  [/\[ATK\]/g, '[Công]'],
  [/\[DEF\]/g, '[Thủ]'],
  [/\[Skill\]/gi, '[Kỹ Năng]'],
  [/\bATK\b/g, 'Công'],
  [/\bDEF\b/g, 'Thủ'],
  [/\bCD\b/g, 'Hồi Chiêu'],
  [/\bSkills?\b/gi, 'Kỹ Năng'],
  [/\bGuild\b/g, 'Bang Hội'],
  [/\bBless\b/g, 'Chúc Phúc'],
  [/\bBerry\b/g, 'Trái Cây'],
  [/\bServer\b/g, 'Máy Chủ'],
  [/\bdebuff\b/gi, 'hiệu ứng xấu'],
  [/\bbuff\b/gi, 'hiệu ứng lợi'],
  [/\bReset\b/g, 'Làm mới'],
  [/\bSend\b/g, 'Gửi'],
  [/Guaranteed to summon/gi, 'Chắc chắn triệu hồi'],
  [/积分/g, ' điểm'],
  [/\bSkip\b/g, 'Bỏ qua'],
  [/待出发~/g, 'Chờ xuất phát~'],
  [/公园事件/g, 'Sự Kiện Công Viên'],
];

function translateText(str) {
  if (typeof str !== 'string' || !str) return str;
  // Bỏ qua chuỗi là đường dẫn ảnh/resource/mã kỹ thuật thuần không khoảng trắng
  if (/^[a-z0-9_./-]+$/i.test(str) && !/^(HP|Crit|Block|DMG|ATK|DEF|Guild|Bless|Send|Server|Berry|Skills?|Reset|P\.ATK|S\.ATK|P\.DEF|S\.DEF)$/i.test(str)) {
    return str;
  }
  // Bảo vệ thẻ HTML (<font color='...'>) và chuỗi định dạng (%s, %d)
  const slots = [];
  let s = str.replace(/<[^>]+>/g, m => {
    const idx = slots.push(m) - 1;
    return `\uE000${idx}\uE001`;
  });
  for (const [re, rep] of PHRASE_RULES) {
    s = s.replace(re, rep);
  }
  if (slots.length) {
    s = s.replace(/\uE000(\d+)\uE001/g, (_, i) => slots[+i]);
  }
  return s;
}

let cachedLangBuf = null;
// Câu dịch đúng nhưng dài hơn chỗ vẽ sẵn cho chữ Hán, đã thấy tràn hoặc đè trên màn: nói gọn lại
Object.assign(EXACT_KEY_VI, {
  '防守阵容': 'Đội thủ', '返回最新一层': 'Tầng mới nhất', '拍卖记录': 'Nhật ký', '免费刷新%s次': 'Miễn phí %s lần', '免费刷新': 'Miễn phí', '玩家称号 : ': 'Danh hiệu:',
  '剩余开发力:': 'Sức khai phá:', '本赛季锁定等级：': 'Khóa ở cấp:', '赛季天气主题:': 'Thời tiết:', '赛季天气：': 'Thời tiết:', '从下方列表添加宠物吧': 'Chọn Pet ở dưới', '活动结束：': 'Kết thúc:', '距离活动结束': 'Kết thúc sau',
  '提升<font color=0xeb6100>至尊等级</font>可增加点金的金币获取量': '<font color=0xeb6100>Cấp Chí Tôn</font> càng cao nhận càng nhiều Vàng', '，必定召唤': ', chắc ra', '再通%d关可得': 'Qua %d ải nữa', '再通100关可得': 'Qua 100 ải nữa',
  '天王积分：%d': 'Điểm: %d', '天王积分': 'Điểm', '竞技积分：': 'Điểm:', '竞技积分: 568900': 'Điểm: 568900', '拥有神器：': 'Đang có:', '拥有神器：%d': 'Đang có: %d', '默认排序': 'Mặc định', '切换展示': 'Đổi ảnh',
  '弱点-物攻': 'Yếu: Vật Lý', '弱点-特攻': 'Yếu: Phép', '弱点-控制': 'Yếu: Khống Chế', '可消耗': 'Tốn ', '打败馆长可以获得：': 'Hạ Hội Trưởng nhận:', '时装：': 'T.Trang:',
  '每日<font color=0x0a8c41>刷新3次</font>，每次刷新都会重置剩余次数': 'Mỗi ngày <font color=0x0a8c41>làm mới 3 lần</font>, lượt nhận đầy lại',
  '打包全买3天': 'Mua gọn 3 ngày', '购买3档投资后，额外获得投资目标奖励': 'Mua đủ 3 gói nhận thêm quà', '品质宠物': 'Pet', '活动剩余时间: <font color=0xFFFC00>%s</font>': 'Còn lại: <font color=0xFFFC00>%s</font>', '暂无称号': 'Chưa có', '或': ' hoặc ',
  '消耗掉它的同时会返回全部的培养材料！': 'Dùng nó sẽ được hoàn đủ nguyên liệu đã nuôi!', '所有受伤宠物重置后完全恢复（重置倒计时:99:99）': 'Làm mới thì Pet hồi đầy máu (còn 99:99)', '今天剩余砸金蛋次数：%d /%d': 'Lượt đập hôm nay: %d/%d',
  '从下方列表选取宠物上阵或下阵，至少上阵5只宠物': 'Chọn ít nhất 5 Pet ở danh sách dưới', '从下方列表选取宠物上阵，至少上阵5只宠物': 'Chọn ít nhất 5 Pet ở danh sách dưới', '上阵指定职业宠物收益更高，全部点亮有额外奖励': 'Đúng hệ thì lời hơn, sáng đủ có quà thêm',
  '探索森林深处的秘密总是路途满布荆棘，但都没有打击我们前进的决心': 'Đường rừng đầy chông gai nhưng ta không chùn bước', '欢迎光临，来自远方的客人，本店特售各种特价珍贵物品，机不可失，折不再来！': 'Chào khách phương xa! Hàng quý giá rẻ, hết là thôi!',
  '恭喜您战胜本次对手，获得以下BUFF：': 'Thắng rồi! Nhận hiệu ứng lợi sau:', '投喂或挑战后，宠物就会消失哦': 'Cho ăn hoặc đánh xong, Pet sẽ đi mất', '膜拜或挑战后事件就会消失哦': 'Xong thì sự kiện sẽ biến mất', '很遗憾，挑战失败，不过还是可以获得一半的奖励呢！': 'Thua rồi, nhưng vẫn nhận nửa phần quà!',
  '竞猜正确获得6倍赔率竞猜币，错误则扣除下注竞猜币': 'Đoán đúng nhận x6 Xu, sai thì mất Xu cược', '潜力开发': 'Tiềm Lực', '消耗提示': 'Nhắc', '成员战力排名': 'Hạng Lực Chiến', '挑战情况': 'Khiêu chiến', '周日结算后通过邮件发放': 'Gửi thư sau Chủ Nhật', '每周日结算后通过邮件发放': 'Gửi thư sau Chủ Nhật', '赠TA鲜花': 'Tặng hoa', '挑战BOSS可获得奖励：': 'Đánh BOSS nhận:',
  '个人排名：': 'Cá nhân:', '个人排行：': 'Cá nhân:', '当前公会排名：': 'Hạng Bang:', '公会排名：': 'Hạng Bang:', '恭喜您在战斗中获得胜利！': 'Bạn đã chiến thắng!', '下次主动挑战有效': 'Có hiệu lực từ lần đánh tới', '找到宝藏自动进入下一关': 'Tìm thấy kho báu thì sang ải sau', '石板阶数：': 'Bậc Phiến Đá:', '加点规则': 'Luật cộng điểm',
  '击败对手时，有机会获得以上物品之一，通关越多，掉落越多': 'Hạ đối thủ có thể nhận 1 món trên, qua càng nhiều ải rơi càng nhiều', '雇佣的宠物只能在究极之洞使用，且数值与其他玩法独立': 'Pet thuê chỉ dùng ở Hang Cực Điểm, chỉ số tính riêng', '只显示究极之洞会出现的宠物，且数值与其他玩法独立': 'Chỉ hiện Pet có ở Hang Cực Điểm, chỉ số tính riêng',
  '大招攻击敌方特定条件目标': 'Tuyệt Kỹ: đánh mục tiêu theo điều kiện', '天柱之证:': 'Thiên Trụ:', '排名前五的玩家将获得专属称号并组成联盟参与对抗赛': 'Top 5 nhận danh hiệu riêng và lập liên minh đấu đối kháng',
  '比赛天气': 'Thời tiết', '竞技模式：': 'Thể thức:', '当前分组：': 'Nhóm:', '竞技模式:': 'Thể thức:', '当前分组:': 'Nhóm:',
  '前往挑战': 'Khiêu chiến', '待出发~': 'Chờ đi~', '待出发': 'Chờ đi',
});
function patchLangVi(rawBuf) {
  if (cachedLangBuf) return cachedLangBuf;
  try {
    const obj = JSON.parse(String(rawBuf));
    for (const k of Object.keys(obj)) {
      if (EXACT_KEY_VI[k]) {
        obj[k] = EXACT_KEY_VI[k];
      } else if (typeof obj[k] === 'string') {
        obj[k] = translateText(obj[k]);
        if (/^完成%d|^完成\d+/.test(k)) obj[k] = obj[k].replace(/^Hoàn thành (%d|\d+) nhiệm vụ/, 'Xong $1 NV');
        obj[k] = obj[k].replace(/^Chế độ cạnh tranh/, 'Thể thức').replace(/^Nhóm hiện tại/, 'Nhóm');
        // chỗ ghi giờ còn lại chỉ vừa 4 chữ Hán: nói gọn để không đè lên số giờ đứng ngay sau
        if (/剩余时间|倒计时|长期有效/.test(k) && k.length < 24) obj[k] = obj[k].replace(/Thời gian còn lại|Thời gian còn(?! lại)/, 'Còn lại').replace(/Hiệu quả lâu dài/, 'Lâu dài');
      }
    }
    for (const k of ['待出发~', '待出发']) if (!obj[k]) obj[k] = EXACT_KEY_VI[k];
    return cachedLangBuf = Buffer.from(JSON.stringify(obj), 'utf8');
  } catch (e) {
    console.log('[ViPatch] Lỗi xử lý language_vi:', e.message);
    return rawBuf;
  }
}

const THM_TEXT_MAP = {
  'Fold Up': 'Thu gọn',
  'Drop Down': 'Mở rộng',
  'Send': 'Gửi',
  'Guild': 'Bang Hội',
  'Guild name': 'Tên Bang Hội',
  'Bless': 'Chúc Phúc',
  'Soul Heart': 'Hồn Tâm',
  'Potential Cultivation': 'Khai Phá Tiềm Lực',
  'Origin Pet': 'Thú Origin',
  'Pet Origin': 'Thú Origin',
  'skills': 'Kỹ năng',
  'Skills': 'Kỹ năng',
  'Skill': 'Kỹ năng',
  'HP': 'Sinh Lực',
  'P.ATK': 'ST Vật Lý',
  'S.ATK': 'ST Phép',
  'P.DEF': 'Giáp Vật Lý',
  'S.DEF': 'Giáp Phép',
  'Crit': 'Bạo Kích',
  'Crit INT': 'ST Bạo Kích',
  'Crit Res': 'Kháng Bạo',
  'Guard Break': 'Phá Giáp',
  'Block': 'Chống Đỡ',
  'Block INT': 'Cường Độ Đỡ',
  'DMG Boost': 'Tăng ST',
  'DMG RDCT': 'Miễn ST',
  'Cancel': 'Hủy',
  'Confirm': 'Xác nhận',
  'Agree': 'Đồng ý',
  'Decline': 'Từ chối',
  'Apply': 'Đăng ký',
  'Abandon': 'Từ bỏ',
  'Appoint': 'Bổ nhiệm',
  'Challenge': 'Khiêu chiến',
  'Combat': 'Chiến đấu',
  'Details': 'Chi tiết',
  'Delete': 'Xóa',
  'Depart': 'Xuất phát',
  'Event': 'Sự kiện',
  'Feed': 'Cho ăn',
  'Formation': 'Đội hình',
  'Hire': 'Thuê',
  'Home': 'Trang chủ',
  'Impeach': 'Bãi nhiệm',
  'Inspire': 'Cổ vũ',
  'Level Up': 'Tăng cấp',
  'Prediction': 'Dự đoán',
  'Rank Rewards': 'Quà Hạng',
  'Register': 'Đăng ký',
  'Resonance': 'Cộng hưởng',
  'Result': 'Kết quả',
  'Select Server': 'Chọn Máy Chủ',
  'Choose a Server': 'Chọn Máy Chủ',
  'Social': 'Cộng đồng',
  'Swap': 'Đổi',
  'Time': 'Thời gian',
  'Tips': 'Mẹo',
  'Tour': 'Du ngoạn',
  'Account': 'Tài khoản',
  'Credits': 'Tích điểm',
  'Language Settings': 'Cài đặt ngôn ngữ',
  'Player Level :': 'Cấp độ:',
  'Player Name :': 'Tên:',
  'My Ranking :': 'Hạng của tôi:',
  'My Credits :': 'Điểm của tôi:',
  'Total Sign-in :': 'Tổng điểm danh:',
  'On': 'Bật',
  'Off': 'Tắt',
  'Skip': 'Bỏ qua',
  '待出发~': 'Chờ xuất phát~',
  '公园事件': 'Sự Kiện Công Viên',
  'Get VIP 5 after loading': 'Đang vào Thần Thú GO...',
  'initializing': 'Đang khởi tạo...',
};

let cachedThmBuf = null;
let DICT = null;
function dict() {
  if (DICT) return DICT;
  const fs = require('fs'), path = require('path'), dir = path.join(__dirname, 'web', 'resource', 'i18n');
  try { DICT = JSON.parse(String(patchLangVi(fs.readFileSync(path.join(dir, fs.readdirSync(dir).find(f => /^language_vi_/.test(f))))))); } catch { DICT = {}; }
  return DICT;
}
function patchThemeJs(rawBuf) {
  if (cachedThmBuf) return cachedThmBuf;
  try {
    let s = String(rawBuf);
    // Thay an toàn thuộc tính văn bản hiển thị (t.text="...", t.label="...", new eui.SetProperty(...,"text","..."))
    s = s.replace(/(\.(?:text|label)\s*=\s*")([^"\\]{1,60})(")/g, (m, a, txt, b) => {
      return THM_TEXT_MAP[txt] ? (a + THM_TEXT_MAP[txt] + b) : m;
    });
    s = s.replace(/(SetProperty\([^,]+,"(?:text|label)",")([^"\\]{1,60})(")/g, (m, a, txt, b) => {
      return THM_TEXT_MAP[txt] ? (a + THM_TEXT_MAP[txt] + b) : m;
    });
    // Client 2024 có nhiều nhãn dùng eui.Label thường, không đi qua bộ dịch lúc chạy: dịch thẳng chữ trong file giao diện bằng language_vi
    const D = dict(), tr = t => { try { return D[JSON.parse('"' + t + '"')]; } catch { return undefined; } };
    s = s.replace(/((?:\.(?:text|label)\s*=\s*|SetProperty\([^,()]+,\s*"(?:text|label)",\s*)")((?:[^"\\]|\\.)*[\u4e00-\u9fff](?:[^"\\]|\\.)*)(")/g, (m, a, t, b) => { const v = tr(t); return v ? a + JSON.stringify(v).slice(1, -1) + b : m; });
    // Màn đời 2024 chừa chỗ cho chữ Hán (ngắn): dời số cấp và thu chữ để tiếng Việt không đè, không bị cắt
    const part = (exml, len, fn) => { const i = s.indexOf(exml); if (i >= 0) s = s.slice(0, i) + fn(s.slice(i, i + len)) + s.slice(i + len); };
    part('/commonTab16.exml', 9000, x => x.replace(/t\.size = 28;/g, 't.size = 22;'));
    part('/strategy/StrategyStarUpPage.exml', 22500, x => x.replace(/t\.x = 52\.5;/g, 't.x = 98;').replace(/t\.x = 52;/g, 't.x = 98;').replace(/t\.right = 161;/, 't.x = 14;').replace(/t\.horizontalCenter = -146\.5;\s*t\.left = 43;/, 't.left = 26;'));
    part('/HeroFusionPanel.exml', 21000, x => x.replace(/"Hiệu Quả Dị Giới"/g, '"Hiệu Quả"').replace(/"Kỹ Năng Dung Hợp"/g, '"Kỹ Năng"'));
    for (const q of ['/CommonTabButton14.exml', '/CommonTabButton3.exml']) part(q, 4500, x => x.replace(/t\.size = 22;/, 't.size = 20;').replace(/t\.width = 60;/, 't.width = 74;').replace(/t\.x = 18;/, 't.x = 11;'));
    // Thành: sự kiện xếp hàng ngang dưới ảnh đại diện, 7 hình một hàng, dùng khung hình của cột phải cũ (có chấm đỏ, nhãn Mới, giờ còn lại)
    part('/mainPanel/IconPanel.exml', 36000, x => x.replace(/(_scrollListChat = t;[\s\S]{0,120}?)t\.height = 72;([\s\S]{0,120}?)t\.y = 4;/, '$1t.height = 80;$2t.y = -1;').replace(/(_listArea1 = t;[\s\S]{0,60}?)t\.scaleX = 0\.86;(\s*)t\.scaleY = 0\.86;([\s\S]{0,80}?)\$Skin2120;/, '$1t.scaleX = 0.8;$2t.scaleY = 0.8;$3$Skin2122;').replace(/t\.requestedColumnCount = 6;/, 't.requestedColumnCount = 7;')
      .replace(/(_scroller1 = t;\s*)t\.left = 10;([\s\S]{0,90}?)t\.top = 130;/, '$1t.left = 50;$2t.top = 96;').replace(/(_btnFold1 = t;[\s\S]{0,40}?)t\.left = 27;(\s*)t\.top = 93;/, '$1t.left = 4;$2t.top = 112;$2t.scaleX = 0.8;$2t.scaleY = 0.8;'));
    // Đường Chiến Thắng: mô tả nhiệm vụ tiếng Việt dài, thu chữ để không bị nút che
    part('/championRoad/ChampionRoadMainPage.exml', 60000, x => x.replace(/(_labelDesc = t;[\s\S]{0,60}?)t\.lineSpacing = 10;(\s*)t\.size = 20;/, '$1t.lineSpacing = 3;$2t.size = 15;'));
    // Hồ sơ nhân vật: nhãn Máy chủ, Bang Hội, Tiểu Đội nằm trong ô nhỏ vẽ sẵn cho 2 chữ Hán
    part('/rolePanel/RoleDetailPage.exml', 60000, x => x.replace(/(t\.horizontalCenter = -74;\s*)t\.size = 18;/g, '$1t.size = 14;').replace(/(t\.horizontalCenter = -74;[\s\S]{0,80}?)t\.y = 9;/g, '$1t.y = 11;'));
    // tên vật phẩm dưới ô trong Túi: hai dòng vừa bề ngang ô, không đè sang ô bên
    part('/ItemGrid1.exml', 5600, x => x.replace(/(_labelName = t;[\s\S]{0,160}?)t\.size = 18;([\s\S]{0,200}?)t\.y = 116;/, (m, h, k) => h + 't.size = 14;' + k + 't.width = 114; t.height = 30; t.maxDisplayedLines = 2; t.y = 110;'));
    // thẻ Chiến Thuật đầu trận: tên tiếng Việt dài hơn, thu chữ để không đè biểu tượng và không sót lại khi thẻ trượt đi
    part('/fight/playerPanel/playerSkin.exml', 93000, x => x.replace(/(_labelStrategyName(?:Atk|Def) = t;[\s\S]{0,500}?t\.size = )\d+;/g, (m, h) => h + '16;'));
    part('/strategy/StrategyLevUpPage.exml', 21000, x => x.replace(/t\.horizontalCenter = -32\.5;/, 't.x = 0;').replace(/(_bmlabelstrategyCurLev = t;[\s\S]{0,300}?t\.x = )57;/, (m, h) => h + '100;').replace(/(_bmlabelstrategyNextLev = t;[\s\S]{0,300}?t\.x = )57;/, (m, h) => h + '86;'));
    s = s.replace(/"(?:Microsoft (?:YaHei|JhengHei)|SimHei)"/g, '"Arial"'); // phông Trung thiếu chữ có dấu, máy tính hiện ra chữ có chân
    return cachedThmBuf = Buffer.from(s, 'utf8');
  } catch (e) {
    console.log('[ViPatch] Lỗi xử lý default.thm:', e.message);
    return rawBuf;
  }
}

let cachedLoadingBuf = null;
function patchLoadingJs(rawBuf) {
  if (cachedLoadingBuf) return cachedLoadingBuf;
  try {
    let s = String(rawBuf)
      .replace(/"正在初始化"/g, '"Đang khởi tạo..."').replace(/"正在加载"/g, '"Đang tải "').replace(/"正在进入游戏"/g, '"Đang vào game..."') // màn tải của bản 2024
      .replace(/setLabelTips\("initializing"\)/g, 'setLabelTips("Đang khởi tạo...")')
      .replace(/setLabelTips\("enter the game"\)/g, 'setLabelTips("Đang vào game...")')
      .replace(/setLabelTips\("loading "\+/g, 'setLabelTips("Đang tải "+');
    return cachedLoadingBuf = Buffer.from(s, 'utf8');
  } catch {
    return rawBuf;
  }
}

function patchIndexText(html) {
  return String(html)
    .replace('If you couldn\'t enter the game', 'Nếu không vào được game, ')
    .replace('please click here to reload', 'bấm vào đây để tải lại')
    .replace('It will take a long time for the first time,please be patient^_^', 'Lần đầu tải tài nguyên hơi lâu một chút, vui lòng chờ nhé ^_^');
}

module.exports = { patchLangVi, patchThemeJs, patchLoadingJs, patchIndexText, translateText, EXACT_KEY_VI };
