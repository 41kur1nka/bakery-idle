# Кадры игры для скриншотов каталога (1080×1920).
# Запуск: npm run build && npm run preview, затем python3 tools/store_shots.py ru (и en)
# Можно снять отдельные кадры: python3 tools/store_shots.py ru golden find
import asyncio, json, time, sys
from playwright.async_api import async_playwright
import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=os.path.join(ROOT,'marketing','frames')+os.sep
os.makedirs(OUT, exist_ok=True)
S="window.__game.scene.getScene('game')"
NOW=int(time.time()*1000)
ALLP=['apprentice','oven','baker','kiosk','cafe','bakery','factory','chain','export','space']
def sv(level, total, coins, owned, **kw):
    d={'v':1,'coins':coins,'totalEarned':total,'tapLevel':kw.pop('tap',6),'owned':owned,'lastAgo':kw.pop('ago',0),
       'boostUntil':0,'muted':True,'taps':kw.pop('taps',400),'golden':kw.pop('golden',6),'level':level,'questsDone':kw.pop('qd',30),
       'finds':kw.pop('finds',[]),'seenFinds':99,'lang':''}
    d.update(kw); return d
SHOTS={
 'tap':     (sv(2, 6000, 1450, {'apprentice':14,'oven':4}, tap=3, qd=8), "s.state.data.quest={type:'buy',pid:'oven',target:5,base:0,reward:400,n:8}; s.refreshAll(true)", 'tap'),
 'shop':    (sv(8, 3e10, 2.4e9, {'apprentice':120,'oven':100,'baker':75,'kiosk':60,'cafe':50,'bakery':40,'factory':26,'chain':12,'export':4}, finds=['cookie','bagel','waffle']),
             "s.state.data.boostUntil=Date.now()+95000; s.setScroll(330); s.refreshAll(true)", None),
 'questdone':(sv(3, 60000, 8200, {'apprentice':30,'oven':12,'baker':3}, qd=12, taps=320), "s.state.data.quest={type:'taps',target:300,base:0,reward:12000,n:12}; s.refreshAll(true)", None),
 'levelup': (sv(3, 320000, 41000, {'apprentice':45,'oven':25,'baker':10,'kiosk':3}), "", None),
 'royal':   (sv(10, 2.2e13, 3.1e12, {p:(150 if i<8 else 40) for i,p in enumerate(ALLP)}, finds=['cookie','pancakes','waffle','toast','baguette','bagel','cheesecake','birthday']),
             "s.state.data.quest={type:'buy',pid:'space',target:50,base:0,reward:4e12,n:80}; s.refreshAll(true)", None),
 'info':    (sv(9, 9e11, 7e10, {p:(110 if i<8 else 6) for i,p in enumerate(ALLP)}), "s.showLevelInfo()", None),
 'golden':  (sv(5, 6e6, 480000, {'apprentice':60,'oven':40,'baker':25,'kiosk':12,'cafe':6}, finds=['cookie']), 'golden', None),
 'find':    (sv(7, 1.5e9, 9e7, {p:(80 if i<6 else 5) for i,p in enumerate(ALLP[:8])}, finds=['cookie','pancakes','bagel']), "const f=s.state.pickFind(0.99,0.9); s.state.data.finds.push(f.id); s.showFindPopup(f)", None),
 'offline': (sv(6, 9e7, 2.1e6, {p:60 for p in ALLP[:6]}, ago=95*60*1000), "", None),
 'collection':(sv(6, 9e7, 2.1e6, {p:60 for p in ALLP[:6]}, finds=['cookie','pancakes','waffle','baguette','bagel','cheesecake','honey']), "s.showCollection()", None),
 'donut':   (sv(5, 6e6, 650000, {'apprentice':62,'oven':41,'baker':25,'kiosk':14,'cafe':8}, finds=['cookie','waffle']), "s.state.data.boostUntil=Date.now()+70000; s.refreshAll(true)", 'tap'),
 'start':   (sv(1, 40, 40, {}, tap=0, taps=40, qd=0, golden=0), "s.state.data.quest={type:'taps',target:20,base:20,reward:30,n:0}; s.refreshAll(true)", 'tap'),
}
async def main(lang, only=None):
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for name,(save,js,extra) in SHOTS.items():
            if only and name not in only: continue
            ctx=await b.new_context(viewport={'width':405,'height':720},device_scale_factor=1080/405,is_mobile=True,has_touch=True)
            await ctx.add_init_script("{const d=%s; d.lastTime=Date.now()-d.lastAgo; localStorage.setItem('bakery_idle_save_v1', JSON.stringify(d))}"%json.dumps(save))
            pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('http://localhost:4173/?lang='+lang)
            await pg.wait_for_function("()=>window.__game && window.__game.scene.getScene('game') && window.__game.scene.getScene('game').started", timeout=30000)
            await pg.wait_for_timeout(1500)
            if name=='levelup':
                await pg.wait_for_function("()=>!!%s.modal"%S, timeout=20000)
            if js=='golden':
                await pg.evaluate("()=>{const s=%s; s.state.frenzyUntil=Date.now()+12000; s.state.data.boostUntil=Date.now()+80000; s.nextGoldenAt=0; s.refreshAll(true)}"%S)
                await pg.wait_for_function("()=>!!%s.golden"%S, timeout=20000)
                # ждём, пока булочка пролетит правее выпечки, и замораживаем анимации
                await pg.wait_for_function("()=>{const g=%s.golden; return g && g.x>200 && g.x<620}"%S, timeout=60000, polling=50)
                await pg.evaluate("()=>{const s=%s; s.tweens.pauseAll(); s.golden.setPosition(615, s.bun.y-95)}"%S)
                box=await pg.evaluate("()=>{const c=document.querySelector('canvas').getBoundingClientRect();return [c.x,c.y,c.width,c.height]}")
                by=await pg.evaluate("()=>%s.bun.y"%S)
                H=box[3]/box[2]*720
                for i,(dx,dy) in enumerate([(-90,40),(60,90)]):
                    await pg.mouse.click(box[0]+(330+dx)/720*box[2], box[1]+(by+dy)/H*box[3]); await pg.wait_for_timeout(120)
                await pg.evaluate("()=>{const s=%s; const pos=[[215,s.bun.y-120],[250,s.bun.y+105]]; s.floatPool.filter(t=>t.active).forEach((t,i)=>{ if(pos[i]){ t.setPosition(pos[i][0],pos[i][1]); t.setAlpha(1);} })}"%S)
            elif js:
                await pg.evaluate("()=>{const s=%s; %s}"%(S,js))
                await pg.wait_for_timeout(1500)
            if extra=='tap':
                box=await pg.evaluate("()=>{const c=document.querySelector('canvas').getBoundingClientRect();return [c.x,c.y,c.width,c.height]}")
                by=await pg.evaluate("()=>%s.bun.y"%S)
                H=box[3]/box[2]*720
                for i in range(7):
                    await pg.mouse.click(box[0]+(250+i*35)/720*box[2], box[1]+(by-20+(i%3)*25)/H*box[3]); await pg.wait_for_timeout(60)
                await pg.wait_for_timeout(150)
            await pg.screenshot(path=f'{OUT}{lang}_{name}.png')
            if errs: print(name, errs)
            await ctx.close()
        await b.close()
asyncio.run(main(sys.argv[1], sys.argv[2:] or None))
