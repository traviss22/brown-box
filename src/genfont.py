from PIL import Image, ImageDraw, ImageFont
import json, sys
def gen(path,size,name):
    f=ImageFont.truetype(path,size)
    asc,desc=f.getmetrics()
    H=asc+desc
    out={'h':H,'base':asc,'g':{}}
    for c in range(32,127):
        ch=chr(c)
        adv=int(round(f.getlength(ch)))
        W=max(adv+4,1)
        im=Image.new('1',(W+8,H),0)
        d=ImageDraw.Draw(im); d.fontmode='1'
        d.text((2,0),ch,font=f,fill=1)
        px=im.load()
        cols=[x for x in range(im.width) if any(px[x,y] for y in range(H))]
        if cols:
            x0=min(cols); x1=max(cols)
        else: x0=2;x1=1
        w=x1-x0+1 if cols else 0
        rows=[]
        for y in range(H):
            v=0
            for x in range(w):
                if px[x0+x,y]: v|=1<<x
            rows.append(v)
        xo=x0-2
        if w and adv-(xo+w)>2: adv=xo+w+1
        out['g'][c]=[w, xo, adv, rows]
    return out
F={}
F['s']=gen('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',10,'s')
F['m']=gen('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',13,'m')
F['b']=gen('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',13,'b')
F['l']=gen('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20,'l')
json.dump(F,open('fonts.json','w'),separators=(',',':'))
# preview
def render(F,txt,key,scale=3):
    fo=F[key]; W=sum(fo['g'][ord(c)][2]+1 for c in txt)+4
    im=Image.new('L',(W,fo['h']),255); px=im.load(); x=2
    for c in txt:
        w,xo,adv,rows=fo['g'][ord(c)]
        for y,r in enumerate(rows):
            for i in range(w):
                if r>>i&1: px[x+xo+i,y]=0
        x+=adv
    return im.resize((W*scale,fo['h']*scale),Image.NEAREST)
ims=[render(F,"Track No. 3-w  Error (ft) 0.0  Recording is: OFF",k) for k in 'smbl']
ims.append(render(F,"ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789 abcdefghijklmnopqrstuvwxyz",'s'))
W=max(i.width for i in ims); H=sum(i.height+6 for i in ims)
s=Image.new('L',(W,H),200); y=0
for i in ims: s.paste(i,(0,y)); y+=i.height+6
s.save('fontprev.png'); print(W,H)
