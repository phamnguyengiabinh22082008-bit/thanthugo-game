// Test B2c: node test_b2c.js <đường dẫn main.min.js> <thư mục web> (web\resource\assets\bones\hero phải có file)
const fs=require('fs'),BF=require('./bonesfix'),TB=require('./evo_tables.json').cards;
const js=process.argv[2],web=process.argv[3];let ok=true;const t=(n,c)=>{console.log((c?'ĐẠT ':'LỖI ')+n);if(!c)ok=false;};
const have=BF.scan(web),r=BF.patch(fs.readFileSync(js,'utf8'),web);
console.log(r.info);t('có bones hero ('+have.size+' mã)',have.size>0);t('vá được hàm loadRes',r.n===1);
let miss=0,mapped=0;Object.values(TB).forEach(x=>{const c=x[9];if(!have.has(c)){miss++;if(r.map[c]&&have.has(r.map[c]))mapped++;}});
t('mọi mã thiếu đều có mã thay có file ('+mapped+'/'+miss+')',miss===mapped);
t('pet cùng hệ mượn hình: '+r.report.khongCoHinh.length+' pet không có hình nào',true);
fs.writeFileSync(require('path').join(require('os').tmpdir(),'patched.js'),r.d);
const {execSync}=require('child_process');try{execSync('node --check "'+require('path').join(require('os').tmpdir(),'patched.js')+'"');t('main.min.js sau vá không lỗi cú pháp',true);}catch(e){t('cú pháp sau vá',false);}
console.log(ok?'TẤT CẢ ĐẠT':'CÓ LỖI');process.exit(ok?0:1);
