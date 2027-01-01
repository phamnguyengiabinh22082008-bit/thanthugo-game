// Chạy lại sau khi sửa client, bảng hoặc chữ:  node nen_br.js   (1–3 phút, chỉ nén phần đổi). Xem br_cache.js
process.env.TTG_BR_BUILD = '1'; process.env.TTG_NOAUTH = process.env.TTG_NOAUTH || '';
require('./server.js');
