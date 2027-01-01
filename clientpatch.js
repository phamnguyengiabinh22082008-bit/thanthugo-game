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
 // hoạt ảnh quả cầu ở màn Gacha: mặc định bật bỏ qua, cho phép bật/tắt bằng nút Skip (_btnSkipAnimation) để kiểm soát việc bỏ qua popup Pet đã sở hữu (#5)
 [/o\.prototype\.getSkipAnimation=function\(\)\{return this\._skipAnimation\}/,'o.prototype.getSkipAnimation=function(){return void 0===this._skipAnimation?!0:!!this._skipAnimation}'],
 // hộp 5: dùng luôn màn rút 10 (màn rút 5 gốc vẫn đứng ở dấu ?)
 [/5==(\w)\.chest_type\?e\.ViewMgr\.open\(e\.Panel\.ChestRecruitFivePanel,\1\):/g,''],
 // L1: thanh trên hiển thị Lực Chiến đội (getPowerShow) nếu cộng hưởng (system 72) chưa có pet nào
 // (L1, #2c, #1, #18, bỏ qua hướng dẫn, h30000: client 2024 đã tự sửa hoặc không còn đoạn đó nên bỏ vá)
 // #5a: HeroUpgradePage – thêm nút Tăng nhanh (→ mốc đột phá 20/40/60/80/100...) ngay cạnh nút Tăng cấp
 // #5b: HeroUpgradePage._updateHeroCost – hiện nhãn Đột phá ở mốc đột phá & cập nhật nhãn nút Tăng nhanh (→ Lv.XX)
 [/this\._btnHeroUpgrade\.multiTap=!0,this\._sclCost\.setItemRenderer\(e\.UICostOwnItem\),this\._sclSkill\.setItemRenderer\(e\.UISkillItemRenderer\);var (\w)\}/,
  'this._btnHeroUpgrade.multiTap=!0,this._sclCost.setItemRenderer(e.UICostOwnItem),this._sclSkill.setItemRenderer(e.UISkillItemRenderer);var qb=new e.UIButton;qb.skinName="kdyg_skins.common.button.GreenButton",qb.width=176,qb.height=62,qb.horizontalCenter=102,qb.y=666,qb.label="Tăng nhanh",this.addChild(qb),this._btnQuickUpgrade=qb,this.addUIEvents([{ui:qb,callback:this._onTouchedBtnQuickUpgrade}]);var o}'],
 // Đời 2024: Pet từ Lv.340 trở lên thì lên cấp bằng Pha Lê Cộng Hưởng, nên nút Tăng nhanh chỉ hiện khi còn tăng cấp trực tiếp được
 [/this\._btnHeroUpgrade\.enabled=2!=this\._heroInfo\.share_type,this\._labelTips\.text=/,
  'this._btnQuickUpgrade&&(function(s,mx,ev){var L=s._heroInfo.lev,b=[20,40,60,80,100,140,180,220,260,300,340,380,420,460],q=mx,k=0;for(;k<b.length;k++)if(b[k]>L){q=Math.min(b[k],mx);break}var ok=2!=s._heroInfo.share_type&&L<mx&&L<ev;s._btnQuickUpgrade.visible=ok,s._btnQuickUpgrade.label="→ Lv."+q,s._btnHeroUpgrade.horizontalCenter=ok?-98:5,s._btnGetItem&&(s._btnGetItem.alpha=ok?0:1,s._btnGetItem.touchEnabled=!ok)})(this,i.max_lev,(e.HeroCfg.getShareBasicCfgs()||{}).evolution_lev||340),this._btnHeroUpgrade.enabled=2!=this._heroInfo.share_type,this._labelTips.text='],
 // #5c: HeroUpgradePage._onNotifyLevUp – bỏ qua hoạt ảnh mở khóa skill khi đang đè giữ / tăng nhanh + thêm hàm _onTouchedBtnQuickUpgrade
 [/o\.prototype\._onNotifyLevUp=function\(\)\{if\(this\._heroInfo=this._getCurHeroInfo\(\),this\._heroInfo\)\{var t=e\.HeroModel\.getUnlockSkillId\(\);if\(t\)\{var i=new e\.AttrInfo;i\.addProtocolAttr\(this\._heroInfo\.attr\),e\.ViewMgr\.open\(e\.Panel\.HeroCommonSuccessPanel,\{type:5,skillId:t,attr:e\.HeroModel\.getHeroTempAttr\(\),attrNext:i,gain2Attr:!0\}\),e\.HeroModel\.setUnlockSkillId\(null\)\}this\._updateView\(\)\}\}/,
  'o.prototype._onNotifyLevUp=function(){if(this._heroInfo=this._getCurHeroInfo(),this._heroInfo){var t=e.HeroModel.getUnlockSkillId();if(t){if(this._skipLevAnim)e.HeroModel.setUnlockSkillId(null);else{var i=new e.AttrInfo;i.addProtocolAttr(this._heroInfo.attr),e.ViewMgr.open(e.Panel.HeroCommonSuccessPanel,{type:5,skillId:t,attr:e.HeroModel.getHeroTempAttr(),attrNext:i,gain2Attr:!0}),e.HeroModel.setUnlockSkillId(null)}}this._skipLevAnim=!1,this._updateView()}},o.prototype._onTouchedBtnQuickUpgrade=function(){var t=this;if(this._heroInfo&&!this._quickBusy){this._quickBusy=!0,this._skipLevAnim=!0,fetch("/api/quick_level",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({hero_uid:this._heroInfo.uid,token:window.__TTG_TOKEN||(window.localStorage&&localStorage.getItem("ttg_token"))||""})}).then(function(e){return e.json()}).then(function(i){t._quickBusy=!1,i&&!i.ok&&(2==i.code?e.UIHelper.floatText("Không đủ tài nguyên!"):1==i.code&&e.UIHelper.floatText("Đã đạt cấp tối đa!"))}).catch(function(){t._quickBusy=!1})}}'],
 // #5d: Đè giữ nút Tăng cấp – tự bỏ qua hoạt ảnh và tự DỪNG ngay khi chạm mốc đột phá (20/40/60/80/100...)
 [/o\.prototype\._onTouchedBtnHeroUpgrade=function\(\)\{if\(this\._heroInfo\)\{/,
  'o.prototype._onTouchedBtnHeroUpgrade=function(_ev){if(this._heroInfo){var _isHold=_ev&&!(_ev instanceof egret.TouchEvent),_bm2=[20,40,60,80,100,140,180,220,260,300,340,380,420,460];if(_isHold&&_bm2.indexOf(this._heroInfo.lev)>=0){egret.Tween.removeTweens(this._btnHeroUpgrade);return;}if(_isHold)this._skipLevAnim=!0;'],
 [/else if\(e\.HeroCfg\.getUpstageAttrCfg\(this\._heroInfo\.hero_id,this\._heroInfo\.lev\+1\)\)e\.ViewMgr\.open\(e\.Panel\.HeroUnLockSkillTipPanel\);/,
  'else if(e.HeroCfg.getUpstageAttrCfg(this._heroInfo.hero_id,this._heroInfo.lev+1)){this._skipLevAnim=!0,e.HeroProxy.reqHeroLevUp(this._heroInfo.uid)}'],
 // #2b: HeroEvolutionSuccessPanel – bỏ qua xương m0041 thiếu file trong APK để màn đột phá sao hiện ngay không đơ
 [/this\._bonesEffect1\.loadRes\("m0041"\),this\._bonesEffect1\.play\("animation",1,function\(\)\{n\._setVisible\(\)\}\)/,
  'this._setVisible()'],
 // #2c: HeroEvolutionPage._onTouchedBtnEvolution – tránh lỗi TypeError khi getMaxHero() trả undefined làm bấm "Tiến Hóa !" trên pet type=7 bị đơ
 // #4b: Gacha tab – sắp xếp Gacha Thường (1) trước -> Gacha Cao Cấp (2) -> Gacha VIP (5), và trỏ ảnh banner chuẩn cho từng tab
 [/tabsource:"bg_word_chest_0022_png"/,
  'tabsource:"resource/assets_vi/gameui/22_chest/22.5.25/bg_word_chest_0022.png"'],
 [/i\.sort\(function\(e,t\)\{return e\.getSort\(\)-t\.getSort\(\)\}\)/,
  'i.sort(function(e,t){var m={1:1,2:2,5:3};return (m[e.getChestType()]||9)-(m[t.getChestType()]||9)})'],
 // #3a: Lúc tung Nộ (LEVEL_CHANGE P[1]==1, không áp dụng ẩn nền với đòn đánh thường skill_type==1 như 101301:20048): ẨN sạch mọi PKM không liên quan (ẩn lớp DOWN_STAND/DOWN_ATTACK), CHỈ giữ tướng đang nộ (TOP_ATTACK) + mục tiêu bị đánh/ảnh hưởng (TOP_STAND)
 [/case t\.ActionEvent\.LEVEL_CHANGE:l\.push\(t\.ActionMgr\.callFunc\(function\(\)\{var e=\[1==E\[1\][\s\S]{0,700}?2!=E\[3\]&&w\.changeLevel\(i,n\)\}\}\)\);break;/,
  'case t.ActionEvent.LEVEL_CHANGE:l.push(t.ActionMgr.callFunc(function(){var _on=1==E[1],e=[_on?t.FightLayer.TOP_ATTACK:t.FightLayer.DOWN_ATTACK],n=[_on?t.FightLayer.TOP_STAND:t.FightLayer.DOWN_STAND],_hd=w.getHeroDict(),_ll=w._layerList,_cf=w._frames&&w._frames[w._frameIndex-1],_isNorm=_cf&&_cf.skillCfg&&1==_cf.skillCfg.skill_type,_k,_q;if(_on){for(_k in _hd)Number(_k)>0&&_hd[_k].dispatch(t.SignalType.SET_ZINDEX,[t.FightLayer.DOWN_STAND]);var _at=i||[],_tg=(r&&r.length)?r:[];for(_q=0;_q<_at.length;_q++)_at[_q].dispatch(t.SignalType.SET_ZINDEX,e);for(_q=0;_q<_tg.length;_q++)_tg[_q].dispatch(t.SignalType.SET_ZINDEX,n);if(_ll&&!_isNorm){_ll[t.FightLayer.DOWN_STAND]&&(_ll[t.FightLayer.DOWN_STAND].visible=!1);_ll[t.FightLayer.DOWN_ATTACK]&&(_ll[t.FightLayer.DOWN_ATTACK].visible=!1)}}else{if(_ll){_ll[t.FightLayer.DOWN_STAND]&&(_ll[t.FightLayer.DOWN_STAND].visible=!0);_ll[t.FightLayer.DOWN_ATTACK]&&(_ll[t.FightLayer.DOWN_ATTACK].visible=!0)}for(_k in _hd)Number(_k)>0&&_hd[_k].dispatch(t.SignalType.SET_ZINDEX,[t.FightLayer.DOWN_STAND])}}));break;'],
 // #3c: 40012 thiếu LEVEL_CHANGE thì tự ẩn nền; còn 6 đại chiêu Origin (40094..40101): GIỮ NGUYÊN tầng chuẩn (40094 Rayquaza & 40095 Lugia KHÔNG đẩy mục tiêu lên TOP_STAND đè video và KHÔNG ẩn Lugia trước khi diễn hoạt ảnh mở đầu!), đồng thời CHỜ tải xong 4 file DragonBones cutscene vào BonesPool rồi mới chạy để tuyệt đối không giật/thiếu khung hình (nhất là Necrozma 40097)!
 [/n\.skillCfg&&3==n\.skillCfg\.skill_type\?t\.FloatMgr\.popFloat\(a\[0\],t\.FloatFlag\.Skill,n\.skillCfg\.name,function\(\)\{t\.BehaviorMgr\.runBehaviorById\(a,n\.behavior,s,l\)\}\):t\.BehaviorMgr\.runBehaviorById\(a,n\.behavior,s,l\)/,
  'n.skillCfg&&3==n.skillCfg.skill_type?t.FloatMgr.popFloat(a[0],t.FloatFlag.Skill,n.skillCfg.name,function(){t.BehaviorMgr.runBehaviorById(a,n.behavior,s,l)}):function(_p,_a,_n,_s,_l){var _bh=_n.behavior,_ob={40094:["bg012","ds30101","de30101","dhh30101"],40095:["bg003","bg013","ds30201","de30201","dhh30201"],40096:["bg014","ds30301","de30301","dhh30301"],40097:["bg015","ds30401","de30401","dhh30401"],40098:["bg016","ds30501","de30501","dhh30501"],40101:["bg017","bg018","ds30601","de30601","dhh30601"]}[_bh];if(_n.skillCfg&&2==_n.skillCfg.skill_type&&40012==_bh){var _hd=_p.getHeroDict(),_ll=_p._layerList;for(var _k in _hd)Number(_k)>0&&_hd[_k].dispatch(t.SignalType.SET_ZINDEX,[t.FightLayer.DOWN_STAND]);for(var _i=0;_i<(_a?_a.length:0);_i++)_a[_i].dispatch(t.SignalType.SET_ZINDEX,[t.FightLayer.TOP_ATTACK]);for(var _j=0;_j<(_s?_s.length:0);_j++)_s[_j].dispatch(t.SignalType.SET_ZINDEX,[t.FightLayer.TOP_STAND]);_ll&&(_ll[t.FightLayer.DOWN_STAND]&&(_ll[t.FightLayer.DOWN_STAND].visible=!1),_ll[t.FightLayer.DOWN_ATTACK]&&(_ll[t.FightLayer.DOWN_ATTACK].visible=!1))}if(_ob){var _miss=_ob.filter(function(c){return !t.Bones.BonesPool[c]});if(_miss.length){_miss.forEach(function(c){t.Bones.PreLoadRes(c)});var _t0=Date.now(),_go=function(){if(_p._closeFlag)return;var _ok=_ob.every(function(c){return !!t.Bones.BonesPool[c]});if(_ok||Date.now()-_t0>3500){_p._pauseFlag=!1,t.BehaviorMgr.runBehaviorById(_a,_bh,_s,_l)}else setTimeout(_go,40)};_p._pauseFlag=!0,setTimeout(_go,40);return}}t.BehaviorMgr.runBehaviorById(_a,_bh,_s,_l)}(this,a,n,s,l)'],
 // #3b: Kết thúc mỗi frame / đầu frame tiếp theo: luôn trả lại toàn bộ PKM về DOWN_STAND và bật hiện lớp nền (diệt sạch 15 skill thiếu LEVEL_CHANGE OFF khiến PKM kẹt trên TOP_STAND cả trận)
 [/o\.prototype\._frameReset=function\(\)\{if\(this\._frameHeros\.length\)\{for\(var e=0,i=this\._frameHeros;e<i\.length;e\+\+\)\{var o=i\[e\];o\.dispatch\(t\.SignalType\.FRAME_FINISH\)\}this\._frameHeros=\[\]\}this\._frameAttack=!1;for\(var n in this\._heroDict\)\{var r=this\._heroDict\[n\];1!=r\.alpha&&\(r\.alpha=1\),1!=r\.scaleX&&\(r\.scaleX=1\),1!=r\.scaleY&&\(r\.scaleY=1\),r\.srcX!=r\.x&&\(r\.x=r\.srcX\),r\.srcY!=r\.y&&\(r\.y=r\.srcY\),0!=r\.rotation&&\(r\.rotation=0\)\}/,
  'o.prototype._frameReset=function(){if(this._frameHeros.length){for(var e=0,i=this._frameHeros;e<i.length;e++){var o=i[e];o.dispatch(t.SignalType.FRAME_FINISH)}this._frameHeros=[]}this._frameAttack=!1;if(this._layerList){this._layerList[t.FightLayer.DOWN_STAND]&&(this._layerList[t.FightLayer.DOWN_STAND].visible=!0);this._layerList[t.FightLayer.DOWN_ATTACK]&&(this._layerList[t.FightLayer.DOWN_ATTACK].visible=!0)}for(var n in this._heroDict){var r=this._heroDict[n];Number(n)>0&&r.dispatch(t.SignalType.SET_ZINDEX,[t.FightLayer.DOWN_STAND]),1!=r.alpha&&(r.alpha=1),1!=r.scaleX&&(r.scaleX=1),1!=r.scaleY&&(r.scaleY=1),r.srcX!=r.x&&(r.x=r.srcX),r.srcY!=r.y&&(r.y=r.srcY),0!=r.rotation&&(r.rotation=0)}'],
 [/o\.prototype\._getFinishFunc=function\(e,i\)\{var o=this;return function\(\)\{o\.sendFrameAttack\(\);for\(var n=0,r=i;n<r\.length;n\+\+\)\{var a=r\[n\];a\.dispatch\(t\.SignalType\.FRAME_STOP\)\}for\(var s=0,l=e;s<l\.length;s\+\+\)\{var _=l\[s\];o\.campSameLayer\?o\.notifyCampHeros\(_,t\.SignalType\.SET_ZINDEX,\[t\.FightLayer\.DOWN_STAND\]\):_\.dispatch\(t\.SignalType\.SET_ZINDEX,\[t\.FightLayer\.DOWN_STAND\]\),o\._atkReverse&&_\.dispatch\(t\.SignalType\.ACTOR_MOVERE,!1\)\}\}\}/,
  'o.prototype._getFinishFunc=function(e,i){var o=this;return function(){o.sendFrameAttack();for(var n=0,r=i;n<r.length;n++){var a=r[n];a.dispatch(t.SignalType.FRAME_STOP)}if(o._layerList){o._layerList[t.FightLayer.DOWN_STAND]&&(o._layerList[t.FightLayer.DOWN_STAND].visible=!0);o._layerList[t.FightLayer.DOWN_ATTACK]&&(o._layerList[t.FightLayer.DOWN_ATTACK].visible=!0)}for(var _k in o._heroDict)Number(_k)>0&&o._heroDict[_k].dispatch(t.SignalType.SET_ZINDEX,[t.FightLayer.DOWN_STAND]);for(var s=0,l=e;s<l.length;s++){var _=l[s];o._atkReverse&&_.dispatch(t.SignalType.ACTOR_MOVERE,!1)}}}'],
 // bóng đen h30000 (dự phòng tương thích ngược test_origin4) không có trong fight_resource_json -> mượn cấu hình h00501
 // Hướng dẫn tân thủ: luôn cho phép bỏ qua ngay từ bước 1 (kết hợp nút "⏭ Bỏ qua hướng dẫn")
 // Chống lệch cache trình duyệt giữa .dbbin và _tex.json/_tex.png sau mỗi đợt cập nhật tài nguyên (vd Origin Rayquaza/Lugia & 13 Flash)
 [/(?=\}return t\},t\.prototype\.replaceLabel=function)/,
  '}if(window.__ttgAssetVer&&t&&0!==t.indexOf("http")&&t.indexOf("av=")<0){t+=(t.indexOf("?")>=0?"&":"?")+"av="+(window.__ttgAv?window.__ttgAv(t):window.__ttgAssetVer)'],
 // PK So Tài Bạn Bè (切磋) chuẩn bản gốc:
 // 1) Chặn ArenaPanel bắt nhầm gói 12003 mang roleID âm (dành riêng cho So Tài giao hữu không trừ lượt/hạng Đấu Trường)
 [/var t=e\.ArenaModel\.getChallengerRole\(\);t&&t\.roleID&&e\.Notify\.dispatch\(e\.NotifyType\.DUN_START_SPECIAL_CHALLENGE/,
  'var t=e.ArenaModel.getChallengerRole();t&&t.roleID>0&&e.Notify.dispatch(e.NotifyType.DUN_START_SPECIAL_CHALLENGE'],
 // 2) Bật lại nút gốc _btnCompare ("So tài" / 切磋 đã có sẵn trong OtherRoleDetailPanel.exml) và gắn sự kiện PK giao hữu
 [/_onTouchedBtnCompare=function\(t\)\{this\._info&&\(e\.RoleModel\.setCompareBattleRoleId\(this\._info\.t_role\.role_id\),e\.ViewMgr\.open\(e\.Panel\.RoleCompareBattleModePanel\)\)\}/,
  '_onTouchedBtnCompare=function(t){this._info&&(e.FriendModel.checkRoleIdIsInBalckList(this._info.t_role.role_id)?e.UIHelper.floatText("Không thể so tài với người trong Danh Sách Đen!"):e._startFriendCompare(this._info.t_role.role_id,this))}'],
 // 3) Thêm nút "So tài" ngay trên từng dòng trong Danh sách Bạn Bè (FriendCommomItem) + hàm dùng chung e._startFriendCompare
 [/\{ui:this\._btnRemoveBlackList,callback:this\._onTouchedBtnRemoveBlackList,type:egret\.TouchEvent\.TOUCH_TAP\}\]\)\}/,
  '{ui:this._btnRemoveBlackList,callback:this._onTouchedBtnRemoveBlackList,type:egret.TouchEvent.TOUCH_TAP}]);if(this._groupMyList&&!this._btnCompare){var cb=new e.UIButton;cb.skinName="kdyg_skins.common.button.OrangeButton",cb.label="So tài",cb.width=182,cb.scaleX=.72,cb.scaleY=.72,cb.x=0,cb.y=68,this._btnDel&&(this._btnDel.scaleX=.72,this._btnDel.scaleY=.72,this._btnDel.y=-24),this._btnPM&&(this._btnPM.scaleX=.72,this._btnPM.scaleY=.72,this._btnPM.y=22),this._groupMyList.addChild(cb),this._btnCompare=cb,this.addUIEvents([{ui:cb,callback:this._onTouchedBtnCompare,type:egret.TouchEvent.TOUCH_TAP}])}}'],
 [/i\.prototype\._onTouchedBtnDel=function\(\)\{var t=this\.data;e\.UIHelper\.confirm\(e\.Util\.formatString\(e\.Lang\.NEW_EXTRACT_228,t\.name\),function\(\)\{e\.FriendProxy\.reqFriendDel\(t\.f_role_id\)\}\)\}/,
  'i.prototype._onTouchedBtnDel=function(){var t=this.data;e.UIHelper.confirm(e.Util.formatString(e.Lang.NEW_EXTRACT_228,t.name),function(){e.FriendProxy.reqFriendDel(t.f_role_id)})},i.prototype._onTouchedBtnCompare=function(){var t=this.data;t&&t.f_role_id&&e._startFriendCompare(t.f_role_id)},e._startFriendCompare=function(_rid,_panel){var _neg=-Math.abs(Number(_rid)||0);if(!_neg)return;if(e.FriendModel.checkRoleIdIsInBalckList(-_neg))return e.UIHelper.floatText("Không thể so tài với người trong Danh Sách Đen!");if(e._friendCompareWait)return;e._friendCompareWait=!0;var _tm=egret.setTimeout(function(){e._friendCompareWait=!1,e.NetCenter.removeEventListener(e.MsgType.CHALLENGE_ROLE,_onRes,e)},e,5000);function _onRes(ev){var d=ev&&ev.data,cr=d&&d.challengeRole;if(!cr||!(Number(cr.roleID)<0))return;egret.clearTimeout(_tm),e._friendCompareWait=!1,e.NetCenter.removeEventListener(e.MsgType.CHALLENGE_ROLE,_onRes,e),_panel&&_panel.close&&_panel.close(),e.Notify.dispatch(e.NotifyType.DUN_START_SPECIAL_CHALLENGE,{msgType:e.MsgType.MY_BATTLE,args:[Number(cr.roleID)],dunType:101,dunParam:1,lineupParam:{enemyInfos:cr.hero_list||[],enemyCamps:cr.camp_list||[],enemyClawLev:cr.claw_lev||1}})}e.NetCenter.addEventListener(e.MsgType.CHALLENGE_ROLE,_onRes,e,!1,9999999),e.NetCenter.send(e.MsgType.CHALLENGE_ROLE,_neg)}'],
 // Âm thanh gốc (BGM + SFX): tự mở khóa WebAudio/Autoplay ngay chạm đầu tiên của người chơi trên Chrome/Safari/Mobile
 [/if\(t==i\._longMusicName\)try\{i\._longChannel=o\.play\(0,9999\),i\._longChannel\.volume=i\._volume\}catch\(n\)\{e\.Logger\.warn\("音乐播放异常",t,n\)\}/,
  'if(t==i._longMusicName){var _play=function(){try{if(egret.web&&egret.web.WebAudioDecode&&egret.web.WebAudioDecode.ctx&&"suspended"===egret.web.WebAudioDecode.ctx.state)egret.web.WebAudioDecode.ctx.resume();i._longChannel&&i._longChannel.stop(),i._longChannel=o.play(0,9999),i._longChannel.volume=i._volume}catch(n){i._longChannel=null}};if(!window.__ttgAudioUnlocked){var _u=function(){window.__ttgAudioUnlocked=!0,window.removeEventListener("pointerdown",_u,!0),window.removeEventListener("touchstart",_u,!0),window.removeEventListener("click",_u,!0);if(egret.web&&egret.web.WebAudioDecode&&egret.web.WebAudioDecode.ctx&&"suspended"===egret.web.WebAudioDecode.ctx.state)egret.web.WebAudioDecode.ctx.resume();if("down"===i._longStatus&&i._longMusicName&&!i._longChannel){i._isPause=!0,i.playLongSound(i._longMusicName)}};window.addEventListener("pointerdown",_u,!0),window.addEventListener("touchstart",_u,!0),window.addEventListener("click",_u,!0)}_play()}'],
 // Lỗi #3: Nhận Quà VIP hiện ngay bảng phần thưởng vừa nhận + cập nhật trạng thái Đã nhận
 [/i\.prototype\._onNotifyVipGiftDraw=function\(\)\{this\._updateView\(\)\}/,
  'i.prototype._onNotifyVipGiftDraw=function(){var _p=e.VipCfg.getPriv(this._vipLev),_g=_p&&_p.vipgift;_g&&_g.length&&e.redirect.openDrawRewardPanel(_g.map(function(x){return{type:1,id:x[0],num:x[1]}}),e.enums.PopUpRewardType.Chest),this._updateView()}'],
 // Lỗi #4/#5/#6: Thông báo rõ ràng ngay sau khi Tiến hóa Thần Khí (5151), Cường hóa Thần Khí (5152) và lý do Tiến hóa Pet (5005)
 [/i\.prototype\._onNotifyAdvGodCompose=function\(\)\{e\.ViewMgr\.close\(e\.Panel\.HeroGodEqmEvolutionPanel\),e\.ViewMgr\.close\(e\.Panel\.HeroGodEqmPreviewPanel\)\}/,
  'i.prototype._onNotifyAdvGodCompose=function(){e.UIHelper.floatText("Tiến hóa Thần Khí thành công!"),e.ViewMgr.close(e.Panel.HeroGodEqmEvolutionPanel),e.ViewMgr.close(e.Panel.HeroGodEqmPreviewPanel)}'],
 [/i\.prototype\._onNotifyAdvGodStren=function\(\)\{this\._updateView\(\)\}/,
  'i.prototype._onNotifyAdvGodStren=function(){e.UIHelper.floatText("Cường hóa Thần Khí thành công!"),this._updateView()}'],
 [/_resHeroQuaUp=function\(t\)\{var i=t\.data;/,
  '_resHeroQuaUp=function(t){var i=t.data;if(i.result){var _m={1:"Pet đã đạt sao tối đa!",2:"Thiếu Pet nguyên liệu tiến hóa!",3:"Không tìm thấy Pet!",4:"Chưa đủ cấp Pet để tiến hóa!",5:"Chưa đủ cấp Tài Khoản để tiến hóa!"}[i.result];_m&&e.UIHelper.floatText(_m)}'],
 // #5: Khi đã bật Skip trong Gacha -> chỉ bật popup ChestHeroPanel cho Pet MỚI chưa sở hữu; Pet đã có bỏ qua popup để quay nhanh mượt!
 [/i\.prototype\.reqBuy=function\(t,i,o\)\{e\.NetCenter\.send\(e\.MsgType\.CHEST_BUY,t,i,o\)\}/,
  'i.prototype.reqBuy=function(t,i,o){var _ow={};try{var _hl=e.HeroModel.getHeroList()||{};for(var _k in _hl){var _h=_hl[_k];_h&&_h.hero_id&&(_ow[_h.hero_id]=1)}}catch(_e){}window.__ttgPrePullHeroIds=_ow,e.NetCenter.send(e.MsgType.CHEST_BUY,t,i,o)}'],
 [/if\(i&&2==i\.type&&o>=14&&e\.ViewMgr\.open\(e\.Panel\.ChestHeroPanel,\{cardId:i\.id\}\),t\._btnRecruit\.touchEnabled=!0/,
  'var _sk1=e.ChestModel.getPassAnimationStatus()||e.ChestModel.getSkipAnimation(),_hid1=n&&n.hero_id,_dup1=_sk1&&_hid1&&window.__ttgPrePullHeroIds&&window.__ttgPrePullHeroIds[_hid1];if(i&&2==i.type&&o>=14&&!_dup1&&(_hid1&&window.__ttgPrePullHeroIds&&(window.__ttgPrePullHeroIds[_hid1]=1),e.ViewMgr.open(e.Panel.ChestHeroPanel,{cardId:i.id})),t._btnRecruit.touchEnabled=!0'],
 [/var d=s>=14;d&&i\.push\(a\.id\),r\.playFlip\(/,
  'var _sk10=e.ChestModel.getPassAnimationStatus()||e.ChestModel.getSkipAnimation(),_hid10=l&&l.hero_id,_dup10=_sk10&&_hid10&&window.__ttgPrePullHeroIds&&window.__ttgPrePullHeroIds[_hid10],d=s>=14&&!_dup10;d&&(_hid10&&window.__ttgPrePullHeroIds&&(window.__ttgPrePullHeroIds[_hid10]=1),i.push(a.id)),r.playFlip('],
 // #1: An toàn chống lỗi TypeError trong HeroOrbPage._onTouchedListType khi ô bộ ngọc có uid chưa tồn tại + thông báo lỗi rõ khi Khảm Ngọc thất bại
 [/_resOrbDressOn=function\(t\)\{var i=t\.data;/,
  '_resOrbDressOn=function(t){var i=t.data;if(i.result){var _m={1:"Ô Ngọc hoặc loại Ngọc không phù hợp!",2:"Pet chưa đủ cấp để mở ô Ngọc này!",3:"Không tìm thấy Pet hoặc Ngọc!"}[i.result];_m&&e.UIHelper.floatText(_m)}'],
 [/_resOrbSuitChoose=function\(t\)\{var i=t\.data;/,
  '_resOrbSuitChoose=function(t){var i=t.data;if(i.result){var _m={1:"Ô Ngọc không hợp lệ!",2:"Pet chưa đủ cấp để mở ô Ngọc!",3:"Không tìm thấy Ngọc!"}[i.result];_m&&e.UIHelper.floatText(_m)}'],
 // #9 & #10: Thông báo tiếng Việt rõ khi Đột phá / Tăng sao Trái Cây không đủ điều kiện (thay vì hiện "Chưa biết")
 [/i\.prototype\._resBerryStageUp=function\(t\)\{var i=t\.data;0===i\.result&&e\.Notify\.dispatch\(e\.NotifyType\.BERRY_STAGE_UP,i\)\}/,
  'i.prototype._resBerryStageUp=function(t){var i=t.data;if(0===i.result)e.Notify.dispatch(e.NotifyType.BERRY_STAGE_UP,i);else{var _m={1:"Trái Cây đã đạt bậc tối đa!",2:"Không đủ phân bón để đột phá!",3:"Không tìm thấy Trái Cây!",5:"Chưa đủ cấp Trainer để đột phá Trái Cây!"}[i.result];_m&&e.UIHelper.floatText(_m)}}'],
 [/i\.prototype\._resBerryStarUp=function\(t\)\{var i=t\.data;0===i\.result&&e\.Notify\.dispatch\(e\.NotifyType\.BERRY_STAR_UP,i\)\}/,
  'i.prototype._resBerryStarUp=function(t){var i=t.data;if(0===i.result)e.Notify.dispatch(e.NotifyType.BERRY_STAR_UP,i);else{var _m={1:"Trái Cây đã đạt sao tối đa!",2:"Không đủ Trái Cây nguyên liệu hoặc Xu!",3:"Không tìm thấy Trái Cây!"}[i.result];_m&&e.UIHelper.floatText(_m)}}'],
 // #15: Thông báo rõ khi Tăng sao Hồn Tâm thiếu nguyên liệu
 [/i\.prototype\._resHeroHeartSoulStarUp=function\(t\)\{var i=t\.data;0===i\.result&&e\.Notify\.dispatch\(e\.NotifyType\.HERO_HEART_SOUL_STAR_UP,i\)\}/,
  'i.prototype._resHeroHeartSoulStarUp=function(t){var i=t.data;if(0===i.result)e.Notify.dispatch(e.NotifyType.HERO_HEART_SOUL_STAR_UP,i);else{var _m={1:"Hồn Tâm đã đạt sao tối đa!",2:"Không đủ nguyên liệu tăng sao Hồn Tâm!",3:"Không tìm thấy Hồn Tâm!"}[i.result];_m&&e.UIHelper.floatText(_m)}}'],
 // #11 & #12: Thông báo rõ khi nâng kỹ năng / cộng hưởng / cường hóa / đột phá Pet Origin thiếu tài nguyên hoặc sai điều kiện
 [/i\.prototype\._resOriginChooseCoop=function\(t\)\{var i=t\.data;0===i\.result&&e\.Notify\.dispatch\(e\.NotifyType\.ORIGIN_CHOOSE_COOP,i\)\}/,
  'i.prototype._resOriginChooseCoop=function(t){var i=t.data;if(0===i.result)e.Notify.dispatch(e.NotifyType.ORIGIN_CHOOSE_COOP,i);else{var _m={2:"Cần chọn đúng 3 Pet Chí Tôn hoặc Thần Thoại!",3:"Không tìm thấy Pet Origin!",4:"Pet đã được chọn cộng hưởng cho Pet Origin khác!"}[i.result];_m&&e.UIHelper.floatText(_m)}}'],
 [/i\.prototype\._resOriginUplevelSkill=function\(t\)\{var i=t\.data;0===i\.result&&e\.Notify\.dispatch\(e\.NotifyType\.ORIGIN_UPLEVEL_SKILL,i\)\}/,
  'i.prototype._resOriginUplevelSkill=function(t){var i=t.data;if(0===i.result)e.Notify.dispatch(e.NotifyType.ORIGIN_UPLEVEL_SKILL,i);else{var _m={1:"Kỹ năng đã đạt cấp tối đa!",2:"Không đủ mảnh/nguyên liệu nâng kỹ năng!",3:"Không tìm thấy Pet Origin!"}[i.result];_m&&e.UIHelper.floatText(_m)}}'],
 [/i\.prototype\._resOriginStrengthUplevel=function\(t\)\{var i=t\.data;0===i\.result&&e\.Notify\.dispatch\(e\.NotifyType\.ORIGIN_STRENGTH_UPLEVEL,i\)\}/,
  'i.prototype._resOriginStrengthUplevel=function(t){var i=t.data;if(0===i.result)e.Notify.dispatch(e.NotifyType.ORIGIN_STRENGTH_UPLEVEL,i);else{var _m={1:"Đã đạt cấp cường hóa tối đa!",2:"Không đủ nguyên liệu cường hóa Origin!",3:"Không tìm thấy Pet Origin!"}[i.result];_m&&e.UIHelper.floatText(_m)}}'],
 [/i\.prototype\._resOriginBreakUplevel=function\(t\)\{var i=t\.data;0===i\.result&&e\.Notify\.dispatch\(e\.NotifyType\.ORIGIN_BREAK_UPLEVEL,i\)\}/,
  'i.prototype._resOriginBreakUplevel=function(t){var i=t.data;if(0===i.result)e.Notify.dispatch(e.NotifyType.ORIGIN_BREAK_UPLEVEL,i);else{var _m={1:"Đã đạt cấp đột phá tối đa!",2:"Không đủ nguyên liệu đột phá Origin!",3:"Không tìm thấy Pet Origin!",4:"Chưa đạt cấp cường hóa yêu cầu!"}[i.result];_m&&e.UIHelper.floatText(_m)}}'],
 // #17: Thông báo rõ khi mua đồ trong Tiệm thiếu tiền tệ hoặc hết lượt
 [/_resShopBuyItem=function\(t\)\{var i=t\.data;/,
  '_resShopBuyItem=function(t){var i=t.data;if(i.result){var _m={1:"Vật phẩm không tồn tại!",2:"Đã hết lượt mua hôm nay!",3:"Không đủ tiền tệ để mua vật phẩm này!"}[i.result];_m&&e.UIHelper.floatText(_m)}'],
 // #18: Bảo vệ UIIconItemRender.setActive không bao giờ crash khi skin icon không có _bmlNum + bảo vệ window.onerror trên PC
 [/console\.error\.apply\(console,e\)/,
  'console.error(e)'],
 // #19: Bảo vệ HeroModel.isBlessGroupRed không bao giờ đơ game khi bấm tab Chúc Phúc (Bless)
 [/isBlessGroupRed=function\(e,t\)\{var i=this\._blessDict,o=i\[e\],n=o\[t\]/,
  'isBlessGroupRed=function(e,t){var i=this._blessDict;if(!i||!i[e]||!i[e][t])return!1;var o=i[e],n=o[t]'],
 // ===== Đời 2024 =====
 // Khung 401, 402 trong bảng 2024 không ghi nhóm: xếp vào nhóm 5 (khung sự kiện), nhóm nào không có thì bỏ qua
 [/e\[a\.group-1\]\.cfg\.push\(a\)(?=\}\}return t\._headFrameCfgGroup)/,
  '(e[(a.group||5)-1]||{cfg:[]}).cfg.push(a)'],
 // Màn đổi Khung Đại Diện: người chưa đeo khung có mã 0, client 2024 không có mục số 0 nên báo lỗi; dùng khung mặc định
 [/_updateFrameInfo=function\(t,i\)\{if\(this\._cfg=t,/,
  '_updateFrameInfo=function(t,i){if(t=t||e.RoleCfg.getHeadFrameCfg(1),this._cfg=t,'],
 // Luôn xuống dòng theo từ (đi cùng bản vá egret trong server.js); từ dài hơn khung thì egret tự cắt từng chữ
 [/this\.\$setWordWrap\(this\.explicitWidth&&i\._wraps\[h\],!0\)\}else this\.\$setWordWrap\(!1,!0\)/,
  'this.$setWordWrap(!0,!0)}else this.$setWordWrap(!(!a||"cn"==a||"tw"==a),!0)'],
 // Chữ game ghép lúc chạy (nhãn + số, nhãn + tên) không có nguyên câu trong từ điển: dịch từng đoạn chữ Trung
 [/t\.getTranslateStr=function\(e\)\{return window\.defaultLanguage\?this\._languageTranslateStr\[e\]\|\|e:e\}/,
  't.getTranslateStr=function(e){if(!window.defaultLanguage)return e;var D=this._languageTranslateStr,r=D[e];if(r)return r;if("string"!=typeof e||!/[\\u4e00-\\u9fff]/.test(e))return e;this.__pd!==D&&(this.__pd=D,this.__pc={},this.__pn=0);r=this.__pc[e];if(void 0!==r)return r;' +
  'var V=/[A-Za-z\\u00c0-\\u1ef9]/,put=function(v,b,a){if(/^[0-9]/.test(v))return v;b&&(V.test(b)||/[0-9%]/.test(b)&&V.test(v))&&V.test(v[0])&&(v=" "+v);a&&(V.test(a)||/[0-9]/.test(a))&&/[A-Za-z\\u00c0-\\u1ef9:]$/.test(v)&&(v+=" ");return v};' +
  'r=e.replace(/<[^>]*>|[^<>\\n0-9]*[\\u4e00-\\u9fff][^<>\\n0-9]*/g,function(m,p,s){if("<"===m[0])return m;var b=s[p-1],a=s[p+m.length],v=D[m];if(v)return put(v,b,a);var k=m.trim();if(v=D[k]){var i=m.indexOf(k);return m.slice(0,i)+put(v,i?"":b,i+k.length<m.length?"":a)+m.slice(i+k.length)}' +
  'return m.replace(/[\\u4e00-\\u9fff]{2,}[\\uff1a\\uff01]?/g,function(q,j){var w=D[q]||D[q.replace(/[\\uff1a\\uff01]$/,"")];if(!w)return q;D[q]||(w+="\\uff01"===q.slice(-1)?"!":/[\\uff1a]$/.test(q)?":":"");return put(w,j?m[j-1]:b,m[j+q.length]||a)})});' +
  'r=r.replace(/【(\\d+)星】\\s*/g,"[$1 sao] ").replace(/(\\d+)星/g,"$1 sao").replace(/(\\d+)级/g,"cấp $1").replace(/(\\d+)阶/g,"bậc $1").replace(/(\\d+)层/g,"$1 tầng").replace(/(\\d+)次/g,"$1 lần").replace(/(\\d+)天/g,"$1 ngày");' +
  '++this.__pn>4000&&(this.__pc={},this.__pn=0);return this.__pc[e]=r}'],
 // Số lớn: bản Trung ghi 万/亿, đổi về K/M như bản Việt
 [/function N\(t,i,o,n\)\{void 0===i&&\(i=1\)[\s\S]{0,1100}?return"0"\}(?=function k\(e\)\{return 1e9>e\?N)/,
  'function N(t,i,o,n){void 0===i&&(i=1);if(!t)return"0";if(t<1e5)return t.toString();var u=t<1e7?1e3:1e6,p=Math.pow(10,i||0),v=Math.floor(t/u*p)/p;v>=1e3&&(v=Math.floor(v));return v+(u===1e3?"K":"M")}'],
 // Số kiểu ảnh (UIBitmapLabel): font tiếng Việt vẽ hình K, M vào hai chữ 万, 亿, client 2024 bỏ mất đoạn đổi này
 [/t\.prototype\.refreshFont=function\(\)\{var e=this\.font;e&&\(this\.font=null,this\.font=e\)\},t\}\(eui\.BitmapLabel\)/,
  't.prototype.$setText=function(x){return x=x&&x.replace&&x.replace("K","万").replace("M","亿")||x,e.prototype.$setText.call(this,x)},t.prototype.refreshFont=function(){var e=this.font;e&&(this.font=null,this.font=e)},t}(eui.BitmapLabel)'],
 // Báo rõ lý do khi nâng cấp các hệ thống mới không được
 [/_resFusionUpLv=function\(t\)\{var i=t\.data;/,
  '_resFusionUpLv=function(t){var i=t.data;if(i.result){var _m={1:"Đã đạt bậc tối đa!",2:"Không đủ mảnh dung hợp!"}[i.result];_m&&e.UIHelper.floatText(_m)}'],
 [/_resAncientGodUplev=function\(t\)\{var i=t\.data;/,
  '_resAncientGodUplev=function(t){var i=t.data;if(i.result){var _m={1:"Đã đạt cấp tối đa!",2:"Không đủ nguyên liệu cường hóa!"}[i.result];_m&&e.UIHelper.floatText(_m)}'],
 [/_resHeroArmorUpStar=function\(t\)\{var i=t\.data;/,
  '_resHeroArmorUpStar=function(t){var i=t.data;if(i.result){var _m={1:"Chiến Giáp chưa đủ cấp hoặc đã tối đa!",2:"Không đủ nguyên liệu Chiến Giáp!",3:"Pet chưa đủ sao hoặc Phiến Đá!"}[i.result];_m&&e.UIHelper.floatText(_m)}'],
 [/_resHeroArmorUpLev=function\(t\)\{var i=t\.data;/,
  '_resHeroArmorUpLev=function(t){var i=t.data;if(i.result){var _m={1:"Chiến Giáp đã tối đa cấp!",2:"Không đủ Chip Năng Lượng!"}[i.result];_m&&e.UIHelper.floatText(_m)}'],
 [/_resEcologyDonateAddExp=function\(t\)\{var i=t\.data;/,
  '_resEcologyDonateAddExp=function(t){var i=t.data;if(i.result){var _m={1:"Pet này không quyên tặng được!"}[i.result];_m&&e.UIHelper.floatText(_m)}'],
 // Số đếm chữ Hán dùng chung chữ với thứ trong tuần nên bị dịch thành "Tầng Thứ tư": đổi hẳn sang số
 [/COMMON_CHINESE_NUM:\["零","一","二","三","四","五","六","七","八","九","十"\]/,'COMMON_CHINESE_NUM:["0","1","2","3","4","5","6","7","8","9","10"]'],
 [/var n=\["一","二","三","四","五","六","七"\]/,'var n=["1","2","3","4","5","6","7"]'],
 // 9 Ô Kho Báu chỉ hiện khi máy gắn được Alipay: bỏ điều kiện đó
 [/41!=t\.act_type\|\|e\.GameSDK\.canBindAlipay\(\)/,'!0'],
 // Biểu tượng Vượt Ải: hình chữ word__008/009 không còn hợp khung mới, dùng hình thường
 [/case 1:n\.pic="word__009\.png";break;case 2:n\.pic="word__008\.png"/,'case 1:case 2:n.pic="home_btn_jxcc.png"'],
];
module.exports=function(d){let n=0;R.forEach(([re,to])=>{if(re.test(d)){re.lastIndex=0;d=d.replace(re,()=>to);n++;}});return {d,n,total:R.length};};
