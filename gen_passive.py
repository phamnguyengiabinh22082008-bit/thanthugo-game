# Sinh berry_passive.json từ config gốc: đặt thư mục config/ (giải nén config.zip) cạnh file này rồi chạy: python3 gen_passive.py
import json,glob,re
D={}
for f in glob.glob('config/*.json'):
    D.update(json.load(open(f)))
sp=D['skill_passivity_json']; bt=json.load(open('berry_tables.json')); bs=D['berry_basic_json']
num=lambda s,pat,i=1: float(re.search(pat,s).group(i))
out={'_ghi_chu':'Sinh từ skill_passivity_json (config) bằng gen_passive.py. Mỗi quả bị động: trigger + effect (dữ liệu cho D2b). Số lấy từ mô tả config; cơ chế chạy trong trận do D2b làm. Quả 70001-70003 là chỉ số cộng cố định trong trận.','berry':{}}
def parse(bid,desc,ttype,cd):
    d=desc
    if bid in (70001,70002,70003):
        v=num(d,r'增加自身(\d+)')
        return {'type':'always'},{'type':'stat','stat':{70001:1,70002:2,70003:35}[bid],'value':v}
    if bid==70004:
        return {'type':'round_from','round':int(num(d,r'第(\d+)回合起'))},{'type':'stat_stack','stat':[2,35],'pct':num(d,r'增加自身([\d.]+)%攻击'),'maxStack':int(num(d,r'最多(\d+)层'))}
    if bid==70005:
        return {'type':'hp_below','pct':num(d,r'低于(\d+)%')},{'type':'hot','pctHp':num(d,r'回复自身(\d+)%血量'),'rounds':int(num(d,r'持续(\d+)回合'))}
    if bid==70006:
        return {'type':'on_death'},{'type':'heal_allies','pctSpAtk':num(d,r'特攻的(\d+)%')}
    if bid==70007:
        return {'type':'round_every','from':int(num(d,r'第(\d+)回合起')),'every':int(num(d,r'每(\d+)回合'))},{'type':'dodge_buff','charges':int(num(d,r'最多闪避(\d)次')),'rounds':1}
    if bid==70008:
        e={'type':'lifesteal_open','lifesteal':num(d,r'造成伤害值的(\d+)%')}
        m=re.search(r'开场(\d+)回合内获得(\d+)%增伤',d)
        if m: e['openRounds']=int(m.group(1)); e['openDmgBoost']=float(m.group(2))
        return {'type':'always'},e
    if bid==70009:
        return {'type':'hp_below','pct':num(d,r'低于(\d+)%'),'once':False},{'type':'thorns','pctPAtk':num(d,r'物攻(\d+)%'),'rounds':int(num(d,r'持续(\d+)回合'))}
    if bid==70010:
        e={'type':'shield_allies','pctSpAtk':num(d,r'特攻(\d+)%'),'rounds':int(num(d,r'持续(\d+)回合')),'stack':False}
        m=re.search(r'每回合回复友军(\d+)%血量',d)
        if m: e['hotPctHp']=float(m.group(1))
        return {'type':'on_death'},e
    if bid==70011:
        return {'type':'hp_below','pct':num(d,r'低于(\d+)%'),'once':True},{'type':'heal_self','pctHp':num(d,r'恢复自身(\d+)%血量')}
    if bid==70012:
        return {'type':'hp_below','pct':num(d,r'低于(\d+)%')},{'type':'dispel_immune','dmgReduce':num(d,r'提升(\d+)%减伤'),'rounds':int(num(d,r'持续(\d+)回合'))}
    if bid==70013:
        n=2 if '2个' in d else 1
        return {'type':'on_death'},{'type':'dispel_atk_buff','targets':n,'atkPct':num(d,r'增加(\d+)%攻击'),'rounds':int(num(d,r'持续(\d+)回合')),'stack':False}
    if bid==70014:
        return {'type':'hp_below','pct':num(d,r'低于(\d+)%')},{'type':'crit_buff','crit':num(d,r'(\d+)%暴击'),'critInt':num(d,r'(\d+)%暴击强度'),'rounds':int(num(d,r'持续(\d+)回合'))}
    if bid==70015:
        return {'type':'hp_below','pct':num(d,r'低于(\d+)%')},{'type':'dodge_buff','charges':int(num(d,r'最多闪避(\d)次')),'rounds':1}
for b in sorted(bs,key=int):
    bid=int(b); info=bs[b]; init=info['init_star']
    levels={}
    star_skills={0:info['skill_id']}
    for s,v in bt['star'].get(b,{}).items():
        if v['skill']: star_skills[int(s)]=v['skill']
    # trạng thái sao s dùng skill của mốc sao lớn nhất <= s
    maxs=max(star_skills) if len(star_skills)>1 else 1
    for s in range(max(init,1) if init else 0, 6):
        key=max(k for k in star_skills if k<=s)
        sid=star_skills[key]; x=sp[str(sid)]
        trig,eff=parse(bid,x[7],x[5],x[2])
        levels[str(s)]={'skill_id':sid,'name':x[0],'desc':x[7],'ttype':x[5],'cd':x[2],'trigger':trig,'effect':eff}
    out['berry'][b]={'name':D['item_basic_json'][b][1],'init_star':init,'levels':levels}
json.dump(out,open('berry_passive.json','w'),ensure_ascii=False,indent=1)
print({k:list(v['levels']) for k,v in out['berry'].items()})
print(json.dumps(out['berry']['70012']['levels']['5'],ensure_ascii=False))
