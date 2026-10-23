# Проверка связи с GamePush на имитации SDK (tools/gamepush_mock.js).
# Запуск: npm run build && npm run preview, затем python3 tools/platform_test.py
import asyncio, json, time
from playwright.async_api import async_playwright
import os, tempfile
HERE=os.path.dirname(os.path.abspath(__file__))
SP=tempfile.gettempdir()+os.sep
MOCK=open(os.path.join(HERE,'gamepush_mock.js')).read()
S="window.__game.scene.getScene('game')"
save_old={'v':1,'coins':100,'totalEarned':5000,'tapLevel':2,'owned':{'apprentice':5},'lastTime':int(time.time()*1000)-60_000_000,'muted':True,'taps':50}
save_new={'v':1,'coins':77777,'totalEarned':90000,'tapLevel':5,'owned':{'apprentice':41,'oven':18,'baker':1},'lastTime':int(time.time()*1000),'muted':True,'taps':100,'level':3,'questsDone':20}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        # --- 1. SDK недоступен ---
        ctx=await b.new_context(viewport={'width':390,'height':844})
        pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        t0=time.time(); await pg.goto('http://localhost:4173/')
        await pg.wait_for_function("()=>window.__game && window.__game.scene.getScene('game') && window.__game.scene.getScene('game').started", timeout=30000)
        print('1. без SDK: игра запустилась за', round(time.time()-t0,1),'сек, ошибки:', errs)
        await ctx.close()
        # --- 2. Имитация GamePush ---
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
        # облако новее локального сохранения
        await ctx.add_init_script("localStorage.setItem('bakery_idle_save_v1',%s); window.__cloudSave=%s;"%(json.dumps(json.dumps(save_old)),json.dumps(json.dumps(save_new))))
        await ctx.route('**/game-score.js*', lambda r: r.fulfill(status=200, content_type='application/javascript', body=MOCK))
        pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console', lambda m: print('     console:', m.text) if 'platform' in m.text else None)
        t0=time.time(); await pg.goto('http://localhost:4173/')
        await pg.wait_for_function("()=>window.__game && window.__game.scene.getScene('game') && window.__game.scene.getScene('game').started", timeout=30000)
        print('2. с GamePush: запуск за', round(time.time()-t0,1),'сек')
        st=await pg.evaluate("()=>({coins:Math.round(%s.state.data.coins), lang:document.documentElement.lang})"%S)
        print('   облачное сохранение загружено (77777 монет):', st['coins']>=77777, '| язык от площадки en:', st['lang']=='en')
        log=lambda: pg.evaluate("()=>window.__gpLog.slice()")
        L=await log(); print('   gameStart один раз:', L.count('gameStart')==1, '| gameplayStart:', 'gameplayStart' in L)
        # реклама за награду: досмотрел
        c0=await pg.evaluate("()=>%s.state.data.boostUntil"%S)
        await pg.evaluate("()=>%s.onBoostTap()"%S); await pg.wait_for_timeout(200)
        mid=await pg.evaluate("()=>({ad:%s.adPlaying})"%S)
        await pg.wait_for_timeout(900)
        c1=await pg.evaluate("()=>%s.state.data.boostUntil"%S)
        L=await log()
        print('   награда: во время рекламы пауза:', mid['ad'], '| буст выдан:', c1>c0, '| после рекламы пауза снята:', not await pg.evaluate("()=>%s.adPlaying"%S))
        print('   разметка: стоп перед рекламой и старт после:', L[-3:] )
        # закрыл раньше
        await pg.evaluate("()=>{window.__adCfg.watchToEnd=false; const s=%s; s.state.data.boostUntil=0}"%S)
        await pg.evaluate("()=>%s.onBoostTap()"%S); await pg.wait_for_timeout(1100)
        print('   закрыл рекламу раньше — награды нет:', await pg.evaluate("()=>%s.state.data.boostUntil"%S)==0, '| игра не на паузе:', not await pg.evaluate("()=>%s.adPlaying"%S))
        # рекламы нет
        await pg.evaluate("()=>{window.__adCfg.rewardedAvailable=false}")
        await pg.evaluate("()=>%s.onBoostTap()"%S); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SP+'gp_noad.png')
        txt=await pg.evaluate("()=>%s.children.list.filter(o=>o.type==='Text'&&o.depth===60).map(o=>o.text)"%S)
        print('   рекламы нет — сообщение:', txt)
        # полноэкранная
        await pg.evaluate("()=>{const s=%s; s.lastAdAt=0; s.maybeInterstitial()}"%S)
        await pg.wait_for_function("()=>window.__gpLog.includes('fullscreen')", timeout=30000)
        mid=await pg.evaluate("()=>%s.adPlaying"%S)
        await pg.wait_for_timeout(1500)
        print('   полноэкранная: пауза во время показа:', mid, '| снята после:', not await pg.evaluate("()=>%s.adPlaying"%S))
        # пауза от площадки
        await pg.evaluate("()=>window.__gpEmit('pause')"); p1=await pg.evaluate("()=>%s.platformPaused"%S)
        await pg.evaluate("()=>window.__gpEmit('resume')"); p2=await pg.evaluate("()=>%s.platformPaused"%S)
        print('   пауза площадки:', p1, '→ снята:', not p2)
        # облачное сохранение
        await pg.evaluate("()=>{const s=%s; s.state.data.coins=123456; window.__test_save=1}"%S)
        await pg.evaluate("()=>document.dispatchEvent(new Event('visibilitychange'))")
        await pg.evaluate("()=>{ %s.cloudSaveTimer=99999 }"%S); await pg.wait_for_timeout(300)
        cloud=await pg.evaluate("()=>window.__cloudNow ? JSON.parse(window.__cloudNow).coins : null")
        print('   облачное сохранение отправлено:', cloud is not None and cloud>=123456, '| вызовов sync:', (await log()).count('sync'))
        print('   ошибки JS:', errs)
        await b.close()
asyncio.run(main())
