// Vá file client main.min.js (chỉ trong bộ nhớ, không sửa file gốc): bỏ các hiệu ứng xương (bones) bị thiếu file trong APK,
// vì thiếu thì hoạt ảnh không bao giờ kết thúc => màn rút gacha đứng đơ. Trả về chuỗi mới + số chỗ vá được.
const R=[
 // hiện pet ngay, không chờ hiệu ứng m0007
 [/i\.prototype\.playGetHero=function\(e\)\{var t=this;this\._bonesGetHero\.loadRes\("m0007"\)[\s\S]*?"eventshow"==i\.frameLabel&&\(t\._hero\.visible=!0,e&&e\(\)\)\}\)\}/,'i.prototype.playGetHero=function(e){this._hero.visible=!0,e&&e()}'],
 // hiệu ứng nổ: gọi tiếp ngay
 [/i\.prototype\.playBrust=function\(e\)\{var t=this;this\._bonesBrust\.loadRes\("m0003"\)[\s\S]*?t\._bonesBrust\.clean\(\)\}\)\}/,'i.prototype.playBrust=function(e){e&&e()}'],
 [/i\.prototype\.playBrust2=function\(e\)\{var t=this;this\._bonesBrust\.loadRes\("m0088"\)[\s\S]*?t\._bonesBrust\.clean\(\)\}\)\}/,'i.prototype.playBrust2=function(e){e&&e()}'],
 // rút 5 (hộp 5)
 [/i\.prototype\._startPlayAni=function\(\)\{var e=this;this\._skeMain\.loadRes\("m0023"\)[\s\S]*?_openEffect\.play\("animation",0\)\)\}\)\}/,'i.prototype._startPlayAni=function(){this._playAniForItemList()}'],
 // rút 10
 [/i\.prototype\._startPlayAni=function\(\)\{var t=this,i=e\.ChestModel\.getPassAnimationStatus\(\);i\?this\._playNoAniForItemList\(\):\([\s\S]*?_openEffect\.play\("animation",0\)\)\}\)\)\}/,'i.prototype._startPlayAni=function(){this._playNoAniForItemList()}'],
 // rút 1
 [/i\.prototype\._startPlayAni=function\(\)\{var t=this;this\._btnRecruit\.touchEnabled=!1,this\._uIItemGrid\.visible=!1,this\._skeMain\.visible=!0;[\s\S]*?t\._playAniForItemList\(\)\)\}\)\)\}/,'i.prototype._startPlayAni=function(){this._btnRecruit.touchEnabled=!1,this._uIItemGrid.visible=!1,this._playNoAniForItemList()}'],
 // hoạt ảnh quả cầu ở màn Gacha: luôn bỏ qua
 [/o\.prototype\.getSkipAnimation=function\(\)\{return this\._skipAnimation\}/,'o.prototype.getSkipAnimation=function(){return !0}'],
 // hộp 5: dùng luôn màn rút 10 (màn rút 5 gốc vẫn đứng ở dấu ?)
 [/5==(\w)\.chest_type\?e\.ViewMgr\.open\(e\.Panel\.ChestRecruitFivePanel,\1\):/g,''],
 // L1: thanh trên hiển thị Lực Chiến đội (getPowerShow) nếu cộng hưởng (system 72) chưa có pet nào
 [/e\.SystemOpenModel\.isSystemOpened\(72\)\?\(t=e\.HeroModel\.getTotalShareLevPower\(\),/,'e.SystemOpenModel.isSystemOpened(72)&&e.HeroModel.getTotalShareLevPower()>0?(t=e.HeroModel.getTotalShareLevPower(),'],
];
module.exports=function(d){let n=0;R.forEach(([re,to])=>{if(re.test(d)){re.lastIndex=0;d=d.replace(re,()=>to);n++;}});return {d,n,total:R.length};};
