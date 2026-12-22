import numpy as np, math, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageFont, ImageEnhance
A='/home/claude/presents/gift/art/tangerine.webp'
S=3; W,H=640*S,250*S
MINT=(191,230,207)
def smooth(pts,n=10):
    out=[];N=len(pts)
    for i in range(N):
        p0,p1,p2,p3=[np.array(pts[(i+k)%N],float) for k in(-1,0,1,2)]
        for t in np.linspace(0,1,n,endpoint=False):
            out.append(tuple(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t**3)))
    return out
def cutout(box,scale,poly,up,smoothed=True):
    im=Image.open(A).convert('RGBA').crop(box); w,h=im.size
    im=im.resize((int(w*up),int(h*up)),Image.LANCZOS)
    m=Image.new('L',(im.width*2,im.height*2),0); k=up/scale*2
    for one in (poly if isinstance(poly[0],list) else [poly]):
        P=[(x*k,y*k) for x,y in (smooth(one) if smoothed else one)]
        ImageDraw.Draw(m).polygon(P,fill=255)
    m=m.resize(im.size,Image.LANCZOS)
    # the source is only 512 px wide: round off its stepped edge and pull it in a little
    edge=im.getchannel('A').filter(ImageFilter.GaussianBlur(3.2)).point(lambda v:max(0,min(255,int((v-150)*3.2))))
    im.putalpha(ImageChops.multiply(edge,m)); return im.crop(im.getbbox())
seg1=[(62,640),(70,560),(95,470),(130,415),(175,382),(235,371),(290,378),(335,400),(375,432),(420,472),(470,507),(530,533),(600,546),(700,548),(760,561),(812,592),(845,632),(860,690),(855,745),(832,795),(787,845),(722,893),(648,932),(560,967),(480,979),(400,975),(320,957),(247,921),(182,866),(128,797),(88,718)]
seg2=[(454,440),(472,387),(512,337),(560,310),(620,298),(700,301),(790,301),(860,288),(930,253),(980,208),(1030,148),(1090,95),(1150,67),(1200,62),(1260,78),(1307,122),(1342,182),(1353,250),(1346,350),(1326,440),(1286,530),(1236,600),(1166,668),(1086,722),(1000,762),(930,772),(868,764),(868,690),(852,630),(815,588),(760,556),(700,543),(600,541),(530,528),(480,506),(455,470)]
peel=[(468,836),(430,880),(462,930),(428,985),(456,1040),(430,1090),(480,1130),(560,1125),(700,1080),(850,990),(960,880),(1020,700),(1010,520),(930,360),(800,200),(640,100),(500,70),(300,90),(190,170),(180,320),(300,430),(420,440),(540,400),(620,490),(730,520),(790,575),(735,620),(600,680),(530,745)]
def shadow(layer,dx,dy,blur,op,col=(24,52,74)):
    a=layer.getchannel('A'); s=Image.new('RGBA',layer.size,col+(0,)); b=Image.new('L',layer.size,0); b.paste(a,(dx,dy)); s.putalpha(b.filter(ImageFilter.GaussianBlur(blur)).point(lambda v:int(v*op))); return s
def put(canvas,sp,cx,cy,rot=0,sc=1,flip=False,bright=1,sat=1,sh=(6,12,10,.34)):
    if flip: sp=sp.transpose(Image.FLIP_LEFT_RIGHT)
    if sc!=1: sp=sp.resize((int(sp.width*sc),int(sp.height*sc)),Image.LANCZOS)
    a=sp.getchannel('A'); rgb=ImageEnhance.Color(ImageEnhance.Brightness(sp.convert('RGB')).enhance(bright)).enhance(sat); sp=rgb.convert('RGBA'); sp.putalpha(a)
    sp=sp.rotate(rot,Image.BICUBIC,expand=True)
    L=Image.new('RGBA',canvas.size,(0,0,0,0)); L.paste(sp,(int(cx-sp.width/2),int(cy-sp.height/2)))
    if sh:
        canvas.alpha_composite(shadow(L,sh[0],sh[1],sh[2],sh[3])); canvas.alpha_composite(shadow(L,2,4,4,.3))
    canvas.alpha_composite(L)
from functools import lru_cache
@lru_cache(64)
def noise(w,h,cell,seed):
    r=np.random.default_rng(seed); n=r.random((max(2,h//cell+2),max(2,w//cell+2)))
    return np.asarray(Image.fromarray((n*255).astype('uint8')).resize((w,h),Image.BICUBIC),float)/255-.5
def wobble(im,amp,cell,seed):
    a=np.asarray(im); h,w=a.shape[:2]; dx=noise(w,h,cell,seed)*2*amp; dy=noise(w,h,cell,seed+1)*2*amp
    y,x=np.mgrid[0:h,0:w]; return Image.fromarray(a[np.clip((y+dy).round().astype(int),0,h-1),np.clip((x+dx).round().astype(int),0,w-1)])

# ---- A: a painted close-up at the edge of a real desk; only a corner of the keyboard
def paint(out):
    C=Image.new('RGBA',(W,H),(0,0,0,0)); u=S*2; m=300
    K=Image.new('RGBA',((640+m)*u,(250+m)*u),(0,0,0,0)); d=ImageDraw.Draw(K)
    ox,oy=132*u,146*u
    d.rounded_rectangle((ox,oy,ox+1200*u,oy+900*u),20*u,fill=(196,203,203,255))
    d.rounded_rectangle((ox+1.5*u,oy+2.5*u,ox+1200*u,oy+900*u),19*u,fill=(229,232,228,255))
    f=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',int(10.5*u),index=2)
    rows=[('` 1 2 3 4 5 6 7 8 9 0 - ='.split(),0),(['tab']+list('QWERTYUIOP[]'),20),(['caps']+list('ASDFGHJKL;'),30),(['shift']+list('ZXCVBNM,.'),48),(['']*12,20)]
    for r,(ks,first) in enumerate(rows):
        x=ox+15*u; y=oy+(14+r*48)*u
        for i,k in enumerate(ks):
            w=(42+(first if i==0 else 0))*u; h=42*u
            d.rounded_rectangle((x-.5*u,y+2*u,x+w+.5*u,y+h+4.5*u),8*u,fill=(160,170,174,255))
            d.rounded_rectangle((x,y,x+w,y+h+1*u),8*u,fill=(224,226,221,255))
            d.rounded_rectangle((x+3*u,y+1.5*u,x+w-3*u,y+h-5*u),6*u,fill=(249,248,243,255))
            d.text((x+9*u,y+5*u),k,font=f,fill=(128,138,150,255)); x+=w+6*u
    K=K.rotate(7,Image.BICUBIC,center=(ox,oy)).crop((0,0,640*u,250*u)).resize((W,H),Image.LANCZOS)
    K=wobble(K,1.1,34,3)
    a=np.asarray(K).astype(float); a[...,:3]+=(noise(W,H,3,8)*8+noise(W,H,50,9)*12)[...,None]; K=Image.fromarray(np.clip(a,0,255).astype('uint8'))
    C.alpha_composite(shadow(K,6,14,18,.30)); C.alpha_composite(K)
    box=(190,270,430,450)
    s1=cutout(box,6,seg1,2.2); s2=cutout(box,6,[seg2,seg1],2.2); pl=cutout((250,100,440,300),6,peel,1.7)
    sh=lambda i:i.filter(ImageFilter.UnsharpMask(2.2,70,2))
    s1,s2,pl=map(sh,(s1,s2,pl)); q=S
    put(C,pl,364*q,31*q,-52,.52)
    put(C,s2,99*q,86*q,-3,.80)
    put(C,s1,205*q,89*q,-22,.76,True,.98)
    put(C,s1,268*q,83*q,19,.80,False,1.03)
    put(C,s1,332*q,80*q,-7,.72,True,1.0,1.05)
    a=np.asarray(C).astype(float); a[...,:3]+=(noise(W,H,2,21)*6)[...,None]; C=Image.fromarray(np.clip(a,0,255).astype('uint8'))
    C.save(out)

# ---- B: muted cut paper
def paper(canvas,pts,col,seed,sh=(5,8,7,.32),rim=True,grain=12,closed=True):
    m=Image.new('L',(W*2,H*2),0); ImageDraw.Draw(m).polygon([(x*S*2,y*S*2) for x,y in pts],fill=255); m=m.resize((W,H),Image.LANCZOS)
    k=seed%7; sx,sy=(seed*137)%W,(seed*61)%H
    n=np.roll(noise(W,H,2,k)*grain+noise(W,H,7,k+10)*grain*.8+noise(W,H,60,k+20)*grain,(sy,sx),(0,1))
    a=np.zeros((H,W,4)); a[...,:3]=np.array(col)+n[...,None]; L=Image.fromarray(np.clip(a,0,255).astype('uint8')); L.putalpha(m)
    if sh: canvas.alpha_composite(shadow(L,sh[0],sh[1],sh[2],sh[3])); canvas.alpha_composite(shadow(L,1,2,2,.28))
    canvas.alpha_composite(L)
    if rim:
        e=ImageChops.subtract(m,m.transform(m.size,Image.AFFINE,(1,0,-2,0,1,-3))); w=Image.new('RGBA',(W,H),(255,250,240,0)); w.putalpha(e.point(lambda v:int(v*.5))); canvas.alpha_composite(w)
def cut(pts,j,rng,step=9):
    # scissors: short straight snips, slightly off the line
    out=[];N=len(pts)
    for i in range(N):
        (x0,y0),(x1,y1)=pts[i],pts[(i+1)%N]; L=math.hypot(x1-x0,y1-y0); k=max(1,int(L/step))
        for t in range(k): out.append((x0+(x1-x0)*t/k+rng.uniform(-j,j),y0+(y1-y0)*t/k+rng.uniform(-j,j)))
    return out
def tf(p,cx,cy,rot,sx,sy=None):
    sy=sy or sx; r=math.radians(rot); return [(cx+(x*sx)*math.cos(r)-(y*sy)*math.sin(r),cy+(x*sx)*math.sin(r)+(y*sy)*math.cos(r)) for x,y in p]
def segment(C,cx,cy,rot,s,seed,pal):
    rng=random.Random(seed); R=34
    outer=[(R*1.12*math.cos(math.radians(t)),R*math.sin(math.radians(t))) for t in range(-14,195,11)]
    inner=[(-R*.62,-5),(-R*.25,1),(R*.2,2),(R*.62,-4)]
    paper(C,cut(tf(smooth(outer+inner,3),cx,cy,rot,s,s*.96),.45,rng,12),(240,226,198),seed)
    n=rng.choice([5,6]); a0,a1=8,172; stepa=(a1-a0)/n
    for i in range(n):
        t0,t1=a0+i*stepa+2.2,a0+(i+1)*stepa-2.2; mid=(t0+t1)/2
        r1=R*rng.uniform(.84,.9); base=(R*.42*math.cos(math.radians(mid)),6+3*math.sin(math.radians(mid)))
        arc=[(1.1*r1*math.cos(math.radians(t)),r1*math.sin(math.radians(t))) for t in np.linspace(t0,t1,8)]
        w=1.6; b=[(base[0]-w,base[1]),(base[0]+w,base[1])]
        paper(C,cut(tf([b[1]]+arc+[b[0]] ,cx,cy,rot,s,s*.96),.3,rng,14),pal[(i+seed)%len(pal)],seed*7+i,sh=(1,2,2,.2),rim=False,grain=16)
def collage(out):
    C=Image.new('RGBA',(W,H),(0,0,0,0)); rng=random.Random(5)
    o=lambda x,y:(300+(x-300)*math.cos(-.1)-(y-125)*math.sin(-.1),125+(x-300)*math.sin(-.1)+(y-125)*math.cos(-.1))
    paper(C,cut([o(*p) for p in [(124,156),(132,148),(940,146),(940,440),(126,440)]],.8,rng,30),(74,92,120),60,sh=(6,11,10,.35))
    for r in range(4):
        x=141
        for i in range(13):
            w=38+([0,16,26,42][r] if i==0 else 0); y=164+r*46
            q=[(x+rng.uniform(-1,1),y+rng.uniform(-1.4,1.4)),(x+w+rng.uniform(-1,1),y+rng.uniform(-1.4,1.4)),(x+w+rng.uniform(-1.4,1),y+38+rng.uniform(-1.4,1.4)),(x+rng.uniform(-1,1.4),y+38+rng.uniform(-1.4,1.4))]
            paper(C,cut([o(*p) for p in q],.35,rng,20),[(236,231,216),(229,226,214),(240,234,221)][(i+r)%3],100+r*20+i,sh=(2,4,3,.28)); x+=w+7
    pal=[(217,139,74),(205,122,62),(224,156,92),(212,131,78)]
    pe=[(0,0),(20,-16),(48,-22),(74,-12),(88,12),(80,36),(64,48),(54,38),(64,22),(60,6),(44,-2),(24,4),(10,16)]
    paper(C,cut(tf(smooth(pe,3),378,34,14,.86),.8,rng,8),(201,116,58),300)
    pi=[(8,3),(24,-9),(46,-14),(66,-7),(77,11),(71,30),(64,38),(66,20),(60,2),(44,-7),(24,-1)]
    paper(C,cut(tf(smooth(pi,3),378,34,14,.86),.5,rng,8),(238,222,192),310,sh=None,rim=False)
    segment(C,132,64,-24,1.02,12,pal); segment(C,62,80,6,1.2,11,pal); segment(C,196,78,17,1.08,13,pal); segment(C,262,58,-14,1.0,14,pal); segment(C,328,54,8,.94,15,pal)
    C.save(out)
if __name__=='__main__':
    paint('paint.png'); collage('collage.png')
    for n in('paint','collage'):
        im=Image.open(n+'.png'); im.resize((1600,625),Image.LANCZOS).save(n+'.webp',quality=80,method=6)
        bg=Image.new('RGBA',im.size,MINT+(255,)); bg.alpha_composite(im); bg.convert('RGB').save(n+'_v.png')
