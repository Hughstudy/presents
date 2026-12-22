# The home picture: a corner of a desk, segments cut from gift/art/tangerine.webp, a painted keyboard.
import sys; sys.path.insert(0, 'docs/prototypes')
from ill import *
back1=[(600,214),(650,206),(681,232),(690,300),(697,420),(702,560),(700,650),(690,715),(650,752),(585,772),(515,785),(455,800),(415,800),(392,770),(381,700),(379,640),(388,560),(410,470),(440,390),(475,320),(520,262),(560,232)]
back2=[(146,610),(160,520),(200,420),(250,330),(310,265),(390,215),(465,190),(505,194),(505,235),(475,300),(446,370),(425,440),(385,510),(371,590),(371,690),(374,770),(366,820),(330,850),(270,858),(215,835),(172,770),(148,690)]
def back(poly,up=2.4):
    im=Image.open(A).convert('RGBA').crop((80,140,340,320)); base=Image.new('RGBA',im.size,(255,236,206,255)); base.alpha_composite(im)
    im=base.resize((int(260*up*S/3*1.0),int(180*up*S/3)),Image.LANCZOS) if 0 else base.resize((int(260*up),int(180*up)),Image.LANCZOS)
    k=up/5*4; m=Image.new('L',(im.width*4,im.height*4),0); ImageDraw.Draw(m).polygon([(x*k,y*k) for x,y in smooth(poly)],fill=255); m=m.resize(im.size,Image.LANCZOS)
    # round the cut-off end: darker and redder towards the rim
    inn=m.filter(ImageFilter.GaussianBlur(9)).point(lambda v:max(0,min(255,int((v-118)*2.0))))
    rim=ImageEnhance.Brightness(im.convert('RGB')).enhance(.86).convert('RGBA'); im=Image.composite(im,rim,inn); im.putalpha(m)
    return im.crop(im.getbbox()).filter(ImageFilter.UnsharpMask(2.2,70,2))
def contact(C,L,far=(7,13,13,.20),near=(1,4,3,.42)):
    for dx,dy,b,o in (far,near): C.alpha_composite(shadow(L,dx,dy,b,o,(70,44,30)))
def lay(C,sp,cx,cy,rot=0,sc=1,flip=False,bright=1,sat=1):
    L=Image.new('RGBA',C.size,(0,0,0,0)); put(L,sp,cx*S,cy*S,rot,sc,flip,bright,sat,None); contact(C,L); C.alpha_composite(L)
def keyboard(ox,oy,ang,s=1.0):
    u=S*2; m=300; K=Image.new('RGBA',((640+m)*u,(250+m)*u),(0,0,0,0)); d=ImageDraw.Draw(K); ox*=u; oy*=u; v=u*s
    d.rounded_rectangle((ox,oy,ox+1200*v,oy+900*v),20*v,fill=(196,203,203,255)); d.rounded_rectangle((ox+1.5*v,oy+2.5*v,ox+1200*v,oy+900*v),19*v,fill=(229,232,228,255))
    f=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',int(10.5*v),index=2)
    rows=[('` 1 2 3 4 5 6 7 8 9 0 - ='.split(),0),(['tab']+list('QWERTYUIOP[]'),20),(['caps']+list('ASDFGHJKL;'),30),(['shift']+list('ZXCVBNM,.'),48)]
    for r,(ks,first) in enumerate(rows):
        x=ox+15*v; y=oy+(14+r*48)*v
        for i,k in enumerate(ks):
            w=(42+(first if i==0 else 0))*v; h=42*v
            d.rounded_rectangle((x-.5*v,y+2*v,x+w+.5*v,y+h+4.5*v),8*v,fill=(160,170,174,255)); d.rounded_rectangle((x,y,x+w,y+h+1*v),8*v,fill=(224,226,221,255))
            d.rounded_rectangle((x+3*v,y+1.5*v,x+w-3*v,y+h-5*v),6*v,fill=(249,248,243,255)); d.text((x+9*v,y+5*v),k,font=f,fill=(128,138,150,255)); x+=w+6*v
    K=K.rotate(ang,Image.BICUBIC,center=(ox,oy)).crop((0,0,640*u,250*u)).resize((W,H),Image.LANCZOS); K=wobble(K,1.1,34,3)
    a=np.asarray(K).astype(float); a[...,:3]+=(noise(W,H,3,8)*8+noise(W,H,50,9)*12)[...,None]; return Image.fromarray(np.clip(a,0,255).astype('uint8'))
def table(corner,ang,col,edge):
    # the top of the desk: far edge rises to the right, near corner on the left
    cx,cy=corner; r=math.radians(ang); X=(math.cos(r),-math.sin(r)); Y=(math.sin(r),math.cos(r))
    p=lambda a,b:((cx+a*X[0]+b*Y[0])*S*2,(cy+a*X[1]+b*Y[1])*S*2)
    def poly(o,fill):
        m=Image.new('L',(W*2,H*2),0); q=[p(o+14,o),p(1400,o),p(1400,900),p(o,900),p(o,o+14)]; ImageDraw.Draw(m).polygon(q,fill=255); 
        x,y=p(o+14,o+14); ImageDraw.Draw(m).ellipse((x-14*S*2,y-14*S*2,x+14*S*2,y+14*S*2),fill=255); return wobble(m.resize((W,H),Image.LANCZOS),1.0,40,4)
    m0,m1=poly(0,0),poly(3.2,0)
    yy,xx=np.mgrid[0:H,0:W]; along=(xx*X[0]+yy*X[1])/S; across=(xx*Y[0]+yy*Y[1])/S
    # long, faint grain that follows the far edge
    rng=np.random.default_rng(4); g=np.interp(across.ravel()+4*np.sin(along.ravel()/95)+2*np.sin(along.ravel()/37+1),np.arange(-400,900,2.6),rng.normal(0,1,500)).reshape(H,W)
    tex=g*2.6+noise(W,H,60,31)*10+noise(W,H,3,32)*7
    T=np.zeros((H,W,4)); T[...,:3]=np.array(col)+tex[...,None]*np.array([1,1.05,1.2]); T[...,3]=np.asarray(m1); T=Image.fromarray(np.clip(T,0,255).astype('uint8'))
    E=Image.new('RGBA',(W,H),edge+(0,)); E.putalpha(m0); O=Image.new('RGBA',(W,H),(0,0,0,0)); O.alpha_composite(shadow(E,-5,10,14,.20)); O.alpha_composite(E); O.alpha_composite(T); return O
def scene(out,col,edge,five=False):
    box=(190,270,430,450); us=lambda i:i.filter(ImageFilter.UnsharpMask(2.2,70,2))
    s1,s2,pl=us(cutout(box,6,seg1,2.2)),us(cutout(box,6,[seg2,seg1],2.2)),us(cutout((250,100,440,300),6,peel,1.7)); b1,b2=back(back1),back(back2)
    C=table((5,47),4,col,edge) if col else Image.new('RGBA',(W,H),(0,0,0,0))
    K=keyboard(146,146,4); C.alpha_composite(shadow(K,3,10,12,.24,(70,44,30))); C.alpha_composite(K)
    lay(C,pl,340,58,-38,.38)
    lay(C,s2,84,101,0,.72)
    lay(C,b2,171,103,-60,.66)
    lay(C,s1,247,109,0,.74,True,.99)
    a=np.asarray(C).astype(float); a[...,:3]+=(noise(W,H,2,21)*6)[...,None]; C=Image.fromarray(np.clip(a,0,255).astype('uint8')); C.save(out+'.png')
    bg=Image.new('RGBA',C.size,MINT+(255,)); bg.alpha_composite(C); return bg.convert('RGB')
if __name__=='__main__':
    a=scene('desk',(243,228,203),(205,176,138)); im=Image.open('desk.png'); im.resize((1440,562),Image.LANCZOS).save('desk.webp',quality=80,method=6)
    a.resize((1280,500),Image.LANCZOS).save('desk_v.png')
