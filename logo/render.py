from PIL import Image, ImageDraw
import numpy as np, cv2, math, random
SRC='/root/.claude/uploads/a8593bde-b8c5-5be1-a009-6fee6fac87d4/de797968-image.jpg'
W=1000; rng=np.random.default_rng(7); random.seed(7)
im=np.array(Image.open(SRC).convert('L'))
blur=cv2.GaussianBlur(im,(5,5),0)
dark=(blur<120).astype(np.uint8)
n,lab,st,cen=cv2.connectedComponentsWithStats(dark)
order=np.argsort(-st[:,4])
comps=[i for i in order if i!=0]
circ_id=comps[0]; letter_ids=comps[1:5]; arc_id=comps[5]
ring=lab==circ_id
letters=np.isin(lab,letter_ids)
arc=lab==arc_id
yy,xx=np.mgrid[0:W,0:W]
cx,cy,R=499.5,499.5,321.5
disk=(xx-cx)**2+(yy-cy)**2<=(R+1.5)**2
dove=disk&~ring&~letters

# palette from reference
PLUM=np.array([44,36,52]); BLUE=np.array([72,90,176]); RED=np.array([232,64,58]); CREAM=np.array([229,222,198]); INK=np.array([33,27,40])

def motion_grain(scale=1.0, angle=-28, length=9, seed=0):
    r=np.random.default_rng(seed)
    nz=r.random((W,W)).astype(np.float32)
    k=np.zeros((length*2+1,length*2+1),np.float32)
    a=math.radians(angle)
    for t in np.linspace(-length,length,length*4):
        k[int(round(length+t*math.sin(a))),int(round(length+t*math.cos(a)))]=1
    k/=k.sum()
    g=cv2.filter2D(nz,-1,k)
    g=(g-g.mean())/g.std()
    return g*scale

def lerp(a,b,t): return a*(1-t[...,None])+b*t[...,None]

canvas=np.zeros((W,W,3),np.float32); canvas[:]=PLUM
# --- background colour blocks (like the reference panels) ---
blk=np.zeros((W,W),np.uint8)
blue_blk=np.zeros((W,W),np.uint8); cv2.rectangle(blue_blk,(560,0),(1000,330),1,-1)
red_blk=np.zeros((W,W),np.uint8); cv2.rectangle(red_blk,(0,700),(470,1000),1,-1)
red_tri=np.zeros((W,W),np.uint8)
cv2.fillPoly(red_tri,[np.array([[0,250],[70,235],[120,330],[95,420],[150,470],[60,560],[0,600]])],1)
# photo-like grainy tone inside blocks
g1=motion_grain(1,-28,10,1); g2=motion_grain(1,35,8,2)
tone_blue=np.clip(0.55+0.35*(1-yy/330)+0.10*g1,0,1)
canvas=np.where(blue_blk[...,None]==1, lerp(PLUM,BLUE,tone_blue), canvas)
tone_red=np.clip(0.5+0.4*((xx)/470)+0.12*g2,0,1)
canvas=np.where(red_blk[...,None]==1, lerp(PLUM,RED,tone_red), canvas)
canvas=np.where(red_tri[...,None]==1, RED.astype(np.float32), canvas)
# subtle grain over plum
canvas+= (motion_grain(1,-20,6,3)*3)[...,None]

# --- the logo: circle = blue screenprint, dove = cream with grainy shading ---
gc=motion_grain(1,-30,12,4)
radial=np.sqrt((xx-cx)**2+(yy-cy)**2)/R
circ_tone=np.clip(0.95-0.45*radial**3+0.14*gc,0,1)
circle_col=lerp(INK,BLUE,circ_tone)
canvas=np.where(ring[...,None], circle_col, canvas)
# dove shading: distance from dove edge -> brighter in the middle, scratchy falloff at edges
dist=cv2.distanceTransform(dove.astype(np.uint8),cv2.DIST_L2,5)
gd=motion_grain(1,-30,10,5)
shade=np.clip(dist/16.0,0,1)
light=np.clip(0.2+0.95*shade+0.28*gd-0.55*np.clip((xx-cx)/R,0,1)**1.5*np.clip((cy-yy)/R+0.2,0,1),0,1)
light=(light>rng.random((W,W))*0.6+0.2).astype(np.float32)*0.8+light*0.2   # dithered riso look
dove_col=lerp(PLUM,CREAM,light)
canvas=np.where(dove[...,None], dove_col, canvas)
# letters RUAH: solid red, slightly rough
canvas=np.where(letters[...,None], lerp(INK,RED,np.clip(0.95+0.15*motion_grain(1,0,3,6),0,1)), canvas)
# arc in cream
arc_d=cv2.dilate(arc.astype(np.uint8),np.ones((3,3),np.uint8))>0
canvas=np.where(arc_d[...,None], CREAM.astype(np.float32), canvas)

img=Image.fromarray(np.clip(canvas,0,255).astype(np.uint8))
d=ImageDraw.Draw(img)

# --- hand-drawn doodle engine ---
def wob(pts,amp=1.6):
    out=[]
    for i in range(len(pts)-1):
        (x0,y0),(x1,y1)=pts[i],pts[i+1]
        L=max(2,int(math.hypot(x1-x0,y1-y0)/6))
        for t in np.linspace(0,1,L,endpoint=False):
            out.append((x0+(x1-x0)*t+random.gauss(0,amp*.5),y0+(y1-y0)*t+random.gauss(0,amp*.5)))
    out.append(pts[-1]); return out
def stroke(pts,col,w=4,amp=1.6):
    p=wob(pts,amp); d.line(p,fill=tuple(int(c) for c in col),width=w,joint='curve')
    for q in (p[0],p[-1]): d.ellipse([q[0]-w/2,q[1]-w/2,q[0]+w/2,q[1]+w/2],fill=tuple(int(c) for c in col))
def arcpts(x,y,rx,ry,a0,a1,n=40): return [(x+rx*math.cos(math.radians(a)),y+ry*math.sin(math.radians(a))) for a in np.linspace(a0,a1,n)]

# single-stroke capitals on a 0..1 box (x right, y down)
G={'A':[[(0,1),(.5,0),(1,1)],[(.2,.6),(.8,.6)]],'B':[[(0,1),(0,0),(.7,0),(.85,.2),(.7,.45),(0,.48)],[(.7,.45),(.95,.7),(.75,1),(0,1)]],
'C':[[(1,.15),(.6,0),(.15,.15),(0,.5),(.15,.85),(.6,1),(1,.85)]],'D':[[(0,0),(0,1),(.6,1),(.95,.7),(.95,.3),(.6,0),(0,0)]],
'E':[[(1,0),(0,0),(0,1),(1,1)],[(0,.5),(.7,.5)]],'I':[[(.5,0),(.5,1)]],'L':[[(0,0),(0,1),(.9,1)]],'M':[[(0,1),(0,0),(.5,.6),(1,0),(1,1)]],
'N':[[(0,1),(0,0),(1,1),(1,0)]],'O':[arcpts(.5,.5,.5,.5,0,365)],'P':[[(0,1),(0,0),(.75,0),(.95,.25),(.75,.5),(0,.5)]],
'R':[[(0,1),(0,0),(.75,0),(.95,.25),(.75,.5),(0,.5),(1,1)]],'S':[[(1,.1),(.6,0),(.1,.1),(.05,.35),(.5,.5),(.95,.65),(.9,.9),(.4,1),(0,.9)]],
'T':[[(0,0),(1,0)],[(.5,0),(.5,1)]],'U':[[(0,0),(0,.75),(.25,1),(.75,1),(1,.75),(1,0)]],'V':[[(0,0),(.5,1),(1,0)]],
'H':[[(0,0),(0,1)],[(1,0),(1,1)],[(0,.5),(1,.5)]],'Ç':[[(1,.15),(.6,0),(.15,.15),(0,.5),(.15,.85),(.6,1),(1,.85)],[(.5,1),(.55,1.15),(.35,1.25)]],
'Ã':[[(0,1),(.5,0),(1,1)],[(.2,.6),(.8,.6)],[(.2,-.25),(.4,-.35),(.6,-.2),(.8,-.3)]],'?':[[(.05,.2),(.3,0),(.8,0),(1,.25),(.5,.5),(.5,.75)]],
'.':[[(.45,.95),(.55,1),(.45,1.03),(.45,.95)]],',':[[(.5,.9),(.4,1.15)]],'!':[[(.5,0),(.5,.7)],[(.5,.95),(.52,1)]],'-':[[(0,.5),(1,.5)]]}
def write(text,x,y,h,col,ang=0,w=3,spacing=.32,step=None):
    a=math.radians(ang); ca,sa=math.cos(a),math.sin(a); cur=0
    for ch in text:
        jitter_y=random.uniform(-.06,.06)*h; sc=h*random.uniform(.92,1.08); cw=.62*sc
        if ch==' ': cur+=cw*.9; continue
        for s in G.get(ch,[]):
            pts=[]
            for px,py in s:
                lx=cur+px*cw; ly=py*sc+jitter_y
                pts.append((x+lx*ca-ly*sa, y+lx*sa+ly*ca))
            stroke(pts,col,w,amp=h*.04)
        cur+=cw*(1+spacing) if ch not in '.,!' else cw*.6
    return cur

# 1) breath/eyelash rays around the circle (spirit radiating)
for ang in range(-150,-25,11):
    a=math.radians(ang+random.uniform(-3,3)); r0=R+28; r1=R+60+random.uniform(-6,10)
    stroke([(cx+r0*math.cos(a),cy+r0*math.sin(a)),(cx+r1*math.cos(a),cy+r1*math.sin(a))],CREAM,4)
# 2) dashed orbit around lower circle
for a0 in range(10,170,9):
    stroke(arcpts(cx,cy,R+38,R+38,a0,a0+5,6),CREAM,3)
# 3) wind spirals (ruah = wind)
def spiral(x,y,s,turns=2.2,rev=False,col=CREAM,w=4):
    pts=[(x+(s*t/turns)*math.cos((-1 if rev else 1)*t*2*math.pi), y+(s*t/turns)*math.sin((-1 if rev else 1)*t*2*math.pi)) for t in np.linspace(0,turns,90)]
    tail=pts[-1]; pts.append((tail[0]+s*1.8*(-1 if rev else 1),tail[1]+s*.1)); stroke(pts,col,w)
spiral(880,470,30); spiral(118,170,26,rev=True)
stroke([(850,525),(895,512),(935,520),(975,507)],CREAM,4)
stroke([(862,560),(915,550),(965,560)],CREAM,4)
# 4) hand stars
def star(x,y,s,col,w=3):
    pts=[(x+s*math.cos(math.radians(-90+i*144)),y+s*math.sin(math.radians(-90+i*144))) for i in range(6)]; stroke(pts,col,w,amp=1)
star(300,330,16,PLUM,3); star(870,90,22,CREAM,4); star(120,880,18,CREAM,3)
# 5) checker zigzag (bottom-right)
for i in range(6):
    x=820+i*28; y=905+(i%2)*14
    d.rounded_rectangle([x,y,x+22,y+22],6,fill=tuple(CREAM))
# 6) red sound-wave pill (top-left)
d.rounded_rectangle([40,40,230,110],30,fill=tuple(CREAM))
for i,hgt in enumerate([18,30,22,34,16,28,20]):
    xm=70+i*22; d.rounded_rectangle([xm,75-hgt,xm+9,75+hgt],4,fill=tuple(RED))
# 7) new hand lettering (original phrases about breath/spirit)
write('SOPRO.',640,60,36,CREAM,ang=8,w=4)
write('RESPIRA',35,300,30,CREAM,ang=-12,w=3) if False else None
write('RESPIRA.',22,640,26,CREAM,ang=-62,w=3)
write('VENTO',600,880,34,BLUE*1.15,ang=-6,w=4)
write('DE VIDA!',620,930,26,CREAM,ang=-6,w=3)
write('RUAH',40,760,46,CREAM,ang=-8,w=5)
write('-SIM.',60,900,24,PLUM,ang=-4,w=3)

# paper grain over everything
arr=np.array(img).astype(np.float32)
arr+=rng.normal(0,5,(W,W,1)); arr+= (motion_grain(1,-30,4,9)*5)[...,None]
Image.fromarray(np.clip(arr,0,255).astype(np.uint8)).save('ruah_estilo.png')
print('ok')
