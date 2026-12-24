const IF=require('./iconfix');const W=process.argv[2];let ok=true;const t=(n,c)=>{console.log((c?'ĐẠT ':'LỖI ')+n);if(!c)ok=false;};
const a=IF.resolve('/resource/assets/icon/head/pet/17502_abc.png',W);t('17502 -> icon thay',a&&(a.file||a.buf));
t('pet có sẵn 10101 giữ nguyên(không cần thay)',IF.pick('10101',IF.load(W)));
t('pet 301 không icon -> mượn cùng hệ hoặc trong suốt',IF.resolve('/resource/assets/icon/head/pet/30101_x.png',W));
t('bg_hero_0116 -> ảnh trong suốt',IF.resolve('/resource/assets/icon/bg/bg_hero_0116_x.png',W)&&true);
console.log('thiếu:',IF.report(W,require('path').join(require('os').tmpdir(),'thieu.txt')));console.log(ok?'TẤT CẢ ĐẠT':'LỖI');process.exit(ok?0:1);
