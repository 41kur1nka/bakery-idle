# Проверка, что все надписи помещаются: npm run build && npm run preview, затем
# PLAYWRIGHT_BROWSERS_PATH=... python3 tools/text_audit.py (нужен python-playwright)
import asyncio, json, time, sys
LANG = sys.argv[1] if len(sys.argv) > 1 else 'ru'  # ru или en
from playwright.async_api import async_playwright
import os, tempfile
OUT=tempfile.gettempdir()+os.sep
S="window.__game.scene.getScene('game')"
CHECK="""(label)=>{const s=%s; const W=720; const bad=[];
 const walk=(list)=>{for(const o of list){ if(!o.visible) continue;
   if(o.type==='Container'){ walk(o.list); continue;}
   if(o.type!=='Text'||!o.text) continue;
   let p=o; let vis=true; while(p.parentContainer){p=p.parentContainer; if(!p.visible) vis=false;}
   if(!vis) continue;
   const b=o.getBounds(); const mw=o.getData&&o.getData('maxW');
   if(b.x< -2 || b.right> W+2) bad.push(label+': за краем экрана «'+o.text.replace(/\\n/g,' / ')+'» x='+Math.round(b.x)+'..'+Math.round(b.right));
   if(mw && o.width>mw+2) bad.push(label+': шире рамки «'+o.text+'» '+Math.round(o.width)+'>'+mw);
   const base=o.getData&&o.getData('base'); const fs=parseFloat(o.style.fontSize);
   if(base && fs < base*0.6) bad.push(label+': слишком мелко «'+o.text.split(String.fromCharCode(10)).join(' / ')+'» '+fs+'px из '+base);
 }};
 walk(s.children.list); if(s.modal){} return bad;}"""%S
def huge_save():
    owned={k:487 for k in ['apprentice','oven','baker','kiosk','cafe','bakery','factory','chain','export','space']}
    return {'v':1,'coins':1.23e33,'totalEarned':9e33,'tapLevel':60,'owned':owned,'lastTime':int(time.time()*1000)-7200_000,'boostUntil':int(time.time()*1000)+100000,'muted':True,'taps':10**7,'golden':999,'level':10,'questsDone':999,
            'quest':{'type':'buy','pid':'export','target':1234,'base':0,'reward':1.2e33,'n':999}}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        problems=[]
        for vw,vh,name in [(390,844,'iphone'),(360,640,'small'),(1366,768,'desktop')]:
            for scen in ['fresh','huge']:
                ctx=await b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=2,is_mobile=vw<500,has_touch=vw<500)
                if scen=='huge':
                    await ctx.add_init_script("localStorage.setItem('bakery_idle_save_v1',%s)"%json.dumps(json.dumps(huge_save())))
                pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
                await pg.goto('http://localhost:4173/?lang=' + LANG); await pg.wait_for_timeout(2500)
                L=f'{LANG}/{name}/{scen}'
                problems += await pg.evaluate(CHECK, L+'/старт')
                if scen=='huge' and name=='iphone': await pg.screenshot(path=OUT+LANG+'_offline.png')
                # закрыть офлайн-окно
                await pg.evaluate("()=>{const s=%s; if(s.modal){s.modal.destroy(); s.modal=null}}"%S)
                await pg.evaluate("()=>{const s=%s; s.state.frenzyUntil=Date.now()+10000; s.buyMode='max'; s.refreshAll(true)}"%S)
                await pg.wait_for_timeout(300)
                problems += await pg.evaluate(CHECK, L+'/игра')
                if name=='iphone': await pg.screenshot(path=OUT+f'{LANG}_{scen}_main.png')
                # прокрутка до конца списка
                await pg.evaluate("()=>{const s=%s; s.setScroll(99999)}"%S); await pg.wait_for_timeout(200)
                problems += await pg.evaluate(CHECK, L+'/список')
                if name=='iphone' and scen=='huge': await pg.screenshot(path=OUT+LANG+'_huge_list.png')
                # все виды заданий
                for q in [{'type':'taps','target':500,'base':0,'reward':1.2e33,'n':5},{'type':'earn','target':1.23e33,'base':0,'reward':1.2e33,'n':6},
                          {'type':'tapLevel','target':61,'base':0,'reward':1.2e33,'n':7},{'type':'golden','target':2,'base':0,'reward':1.2e33,'n':8},
                          {'type':'rate','target':1.23e33,'base':0,'reward':1.2e33,'n':9},{'type':'buy','pid':'space','target':1234,'base':0,'reward':1.2e33,'n':10}]:
                    await pg.evaluate("(q)=>{const s=%s; s.state.data.quest=q; s.refreshAll(true)}"%S, q)
                    problems += await pg.evaluate(CHECK, L+'/задание '+q['type'])
                # окна уровней
                for lvl in range(1,11):
                    await pg.evaluate("(l)=>{const s=%s; s.state.data.level=l-1; s.state.data.totalEarned=[0,2e3,2.5e4,3e5,4e6,6e7,1e9,2e10,5e11,1.5e13][l-1]*1.01+ (l==1?0:0); if(l==1){s.state.data.level=1} else s.checkLevelUp()}"%S, lvl)
                    await pg.wait_for_timeout(150)
                    problems += await pg.evaluate(CHECK, L+f'/окно уровня {lvl}')
                    if name=='iphone' and scen=='fresh' and lvl in (4,10): await pg.screenshot(path=OUT+f'{LANG}_lvl{lvl}.png')
                    await pg.evaluate("()=>{const s=%s; if(s.modal){s.modal.destroy(); s.modal=null}}"%S)
                    await pg.evaluate("()=>{const s=%s; s.showLevelInfo()}"%S); await pg.wait_for_timeout(150)
                    problems += await pg.evaluate(CHECK, L+f'/инфо уровня {lvl}')
                    if name=='iphone' and scen=='fresh' and lvl==9: await pg.screenshot(path=OUT+LANG+'_info9.png')
                    await pg.evaluate("()=>{const s=%s; if(s.modal){s.modal.destroy(); s.modal=null}}"%S)
                # золотое окно и тосты
                await pg.evaluate("()=>{%s.catchGolden(360,400,'coins')}"%S); await pg.wait_for_timeout(200)
                problems += await pg.evaluate(CHECK, L+'/золотое окно')
                await pg.evaluate("()=>{const s=%s; if(s.modal){s.modal.destroy(); s.modal=null}}"%S)
                for t in ['🚀 Космопекарня: доход ×2!','🚢 Экспорт булок в деле!','⚡ Тап-лихорадка! ×7 на 15 сек','Свадебный торт!','Королевский торт!']:
                    await pg.evaluate("(t)=>{%s.toast(t)}"%S, t); await pg.wait_for_timeout(120)
                    problems += await pg.evaluate(CHECK, L+'/тост')
                    await pg.wait_for_timeout(300)
                # настройки (звук включён и выключен)
                for m in (False, True):
                    await pg.evaluate("(m)=>{const s=%s; s.state.data.muted=m; s.showSettings()}"%S, m); await pg.wait_for_timeout(250)
                    problems += await pg.evaluate(CHECK, L+'/окно настроек')
                    await pg.evaluate("()=>{const s=%s; if(s.modal){s.modal.destroy(); s.modal=null}}"%S)
                # находка и коллекция
                await pg.evaluate("()=>{%s.catchGolden(360,400,'find')}"%S); await pg.wait_for_timeout(200)
                problems += await pg.evaluate(CHECK, L+'/окно находки')
                if name=='iphone': await pg.screenshot(path=OUT+f'{LANG}_{scen}_find.png')
                await pg.evaluate("()=>{const s=%s; if(s.modal){s.modal.destroy(); s.modal=null}}"%S)
                for fill in ([], 'all'):
                    await pg.evaluate("(f)=>{const s=%s; if(f==='all'){s.state.data.finds=['cookie','pancakes','waffle','toast','baguette','fortune','bagel','cheesecake','creme','mooncake','birthday','honey']} s.showCollection()}"%S, fill)
                    await pg.wait_for_timeout(250)
                    problems += await pg.evaluate(CHECK, L+'/коллекция '+str(fill))
                    if name=='iphone': await pg.screenshot(path=OUT+f'{LANG}_{scen}_coll{"_all" if fill else ""}.png')
                    # длинное описание карточки
                    await pg.evaluate("()=>{const s=%s; const z=s.modal.list.filter(o=>o.type==='Zone'); z[z.length-2].emit('pointerdown'); z[5].emit('pointerdown')}"%S)
                    problems += await pg.evaluate(CHECK, L+'/описание карточки')
                    await pg.evaluate("()=>{const s=%s; if(s.modal){s.modal.destroy(); s.modal=null}}"%S)
                await pg.evaluate("()=>{%s.floatText(700,600,'Не хватает 1,23 квдр','#fff',24)}"%S)
                problems += await pg.evaluate(CHECK, L+'/всплывашка')
                if errs: problems.append(L+' ОШИБКИ JS: '+'; '.join(errs))
                await ctx.close()
        await b.close()
        uniq=sorted(set(problems))
        print(len(uniq),'проблем'); print('\n'.join(uniq[:60]))
asyncio.run(main())
