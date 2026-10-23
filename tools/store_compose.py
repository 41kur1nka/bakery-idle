# Альбомные скриншоты каталога 1920×1080: по три кадра игры на фоне.
# Сначала tools/store_shots.py ru и en, затем: python3 tools/store_compose.py
from PIL import Image, ImageDraw, ImageFilter
import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FR=os.path.join(ROOT,'marketing','frames')
DST=os.path.join(ROOT,'marketing','screenshots')
os.makedirs(DST, exist_ok=True)
W,H=1920,1080
SETS=[['donut','golden','royal'],['levelup','info','questdone'],['tap','shop','find'],['collection','offline','start']]
BG=[('#ffe3ef','#f7b9d2'),('#fff0d6','#f2c27d'),('#e3fbf6','#9fdccf'),('#f6f0ff','#cdb8ee')]

def grad(top,bot):
    t=tuple(int(top[i:i+2],16) for i in (1,3,5)); b=tuple(int(bot[i:i+2],16) for i in (1,3,5))
    im=Image.new('RGB',(W,H))
    d=ImageDraw.Draw(im)
    for y in range(H):
        k=y/(H-1); d.line([(0,y),(W,y)],fill=tuple(int(t[j]+(b[j]-t[j])*k) for j in range(3)))
    # мягкий узор из точек, как в игре
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); od=ImageDraw.Draw(ov)
    for y in range(40,H,80):
        for x in range((40 if (y//80)%2 else 80),W,80):
            od.ellipse([x-7,y-7,x+7,y+7],fill=(255,255,255,60))
    im=Image.alpha_composite(im.convert('RGBA'),ov)
    return im

def frame(shot,h):
    w=round(h*9/16)
    im=Image.open(shot).convert('RGB').resize((w,h),Image.LANCZOS)
    r=44
    mask=Image.new('L',(w,h),0); ImageDraw.Draw(mask).rounded_rectangle([0,0,w-1,h-1],r,fill=255)
    out=Image.new('RGBA',(w,h)); out.paste(im,(0,0),mask)
    return out,mask

def compose(lang,i):
    bg=grad(*BG[i])
    h=1000; w=round(h*9/16); gap=(W-3*w)//4
    for j,name in enumerate(SETS[i]):
        fr,mask=frame(os.path.join(FR,f'{lang}_{name}.png'),h)
        x=gap+j*(w+gap); y=(H-h)//2
        # тень
        sh=Image.new('RGBA',(W,H),(0,0,0,0))
        sm=Image.new('L',(w+40,h+40),0); ImageDraw.Draw(sm).rounded_rectangle([20,28,w+20,h+28],48,fill=110)
        sm=sm.filter(ImageFilter.GaussianBlur(16))
        sh.paste((90,45,15,255),(x-20,y-20),sm)
        bg=Image.alpha_composite(bg,sh)
        # белая рамка
        bd=Image.new('RGBA',(W,H),(0,0,0,0)); ImageDraw.Draw(bd).rounded_rectangle([x-7,y-7,x+w+6,y+h+6],50,fill=(255,255,255,255))
        bg=Image.alpha_composite(bg,bd)
        bg.alpha_composite(fr,(x,y))
    bg.convert('RGB').save(os.path.join(DST,f'{lang}_screenshot_{i+1}.png'),optimize=True)
    # доля геймплея на картинке
    return 3*w*h/(W*H)

for lang in ('ru','en'):
    for i in range(4):
        share=compose(lang,i)
print('доля геймплея: %.0f%%'%(share*100))
