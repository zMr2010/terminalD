"""Tailored, two-layer shoulder mantle, travelling coat, gaiters and field kit."""
from math import sin, cos, tau, pi
from atelier import V, mix, tint, smooth, suffix, weights, spline

GOLD = 'e0b369'
GILT = 'f3d693'
BRONZE = '92704a'
BONE = 'f5eadf'
INK = '1a1924'


def boots(a, side):
    s, k = side, suffix(side)
    x = s*.097
    thigh, shin, foot = 'Thigh'+k, 'Shin'+k, 'Foot'+k
    colors = a.colors
    leg = a.part('Trousers'+k)
    width = 1.04 if a.masculine else 1.
    leg.loft([
        (.357,.053,.053,x,-.005),(.445,.056,.054,x,-.002),
        (.47,.054,.056,x,.003),(.495,.055,.058,x,.005),
        (.514,.056,.059,x,.005),(.535,.058,.059,x,.003),
        (.56,.062,.064,x,0),(.61,.067,.072,x,-.001),(.708,.075,.084,x,-.004),
        (.806,.078,.089,x,-.006),(.874,.074,.084,x*.95,-.007),(.932,.07,.08,x*.91,-.007),(.964,.056,.06,x*.85,-.004),
    ], lambda p,t,i:tint(colors['trousers'],[.6,.76,.78,.98,1,.99,.82,.94,.95,.78,.73,.62,.6][i]),
       lambda p,t,i:weights(thigh,'Hip',smooth((p.y-.832)/.12)) if p.y>.8 else weights(shin,thigh,smooth((p.y-.465)/.098)),16,
       point_fn=lambda p,t,i: V((x+(p.x-x)*width,p.y,p.z)))
    leather = a.part('Balmoral'+k, 'Leather')
    boot = colors['boot']
    section = [
        (.032,.043,.113,.049),(.045,.046,.114,.049),(.062,.046,.11,.046),
        (.075,.044,.099,.037),(.085,.044,.088,.029),(.097,.042,.073,.018),
        (.121,.041,.06,.007),(.145,.042,.053,0),(.171,.041,.047,-.003),
        (.19,.043,.048,-.005),(.202,.044,.048,-.005),(.21,.043,.046,-.005),
        (.235,.046,.049,-.006),(.293,.054,.057,-.009),(.346,.061,.065,-.01),
        (.396,.063,.066,-.009),(.433,.062,.065,-.007),(.446,.061,.064,-.006),
    ]
    def ankle(p, t, i):
        return weights(foot,shin,smooth((p.y-.068)/.087))
    def last(p,t,i):
        front=max(0,cos(t))
        if i < 6:
            p.x = x + (p.x-x)*(1+.09*sin(2*t)*s)*(.94+.09*front)
            p.y -= .009*abs(sin(t))**2*front
        if i>14: p.y += .009*sin(s*t)*((i-14)/3)
        return p
    leather.loft([(y,w,d,x,z) for y,w,d,z in section],
                 lambda p,t,i:tint(boot, (.79+.19*max(0,cos(t))+.22*max(0,sin(t)*s))*(.74 if i in [0,8,11] else 1)),
                 ankle,18,.86,last)
    # Low stacked heel, inset waist under the arch, brass welt and a rising toe.
    sole=a.part('Sole'+k,'Leather')
    sole.loft([(.0,.04,.034,x,-.028),(.009,.042,.035,x,-.028),
                  (.031,.042,.036,x,-.028)],'211b24',foot,12,.55)
    sole.loft([(.0,.046,.112,x,.049),(.012,.048,.115,x,.049),(.024,.048,.115,x,.049),
                  (.029,.048,.116,x,.049),(.034,.047,.114,x,.049)],
        lambda p,t,i:[INK,'23202a','241f29','705043','362a31'][i],foot,20,.84,
        lambda p,t,i:V((x+(p.x-x)*(.94+.09*max(0,cos(t))),p.y+(.021*smooth((.037-p.z)/.055)
                      +.01*smooth((p.z-.118)/.045))*(1-i/4),p.z)))
    metal=a.part('Boot hardware'+k,'Metal')
    for h,r,d,z in [(.12,.045,.062,.009),(.412,.065,.067,-.008)]:
        leather.loft([(h+j,r+pad,d+pad,x,z) for j,pad in [(-.015,-.002),(-.012,0),(.013,0),(.016,-.002)]],
                     '594043', ankle,16,.86)
        metal.ball((x+s*r,h,z+.015),(.005,.012,.013),GOLD,shin if h>.2 else {shin:.6,foot:.4},8,4)
    leather.loft([(.428,.062,.065,x,-.006),(.431,.065,.068,x,-.006),
                  (.444,.065,.067,x,-.006),(.45,.063,.066,x,-.006)],
                  lambda p,t,i:[INK,boot,boot,BRONZE][i],shin,16,.86,
                  lambda p,t,i: V((p.x,p.y+.009*s*sin(t),p.z)))
    leather.pipe([(x+.007,.123,.069),(x+.006,.173,.045),(x+.007,.205,.043),
                  (x+.006,.29,.049),(x+.005,.35,.057),(x+.005,.42,.061)],
                 .0024,'61535a',lambda p,i:ankle(p,0,i),5)


def sleeve(a, side):
    s,k=side,suffix(side)
    arm, fore, hand='Arm'+k,'Fore'+k,'Hand'+k
    shoulder,elbow,wrist=a.sh,a.elbow,a.wrist
    shirt = a.part('Sleeve'+k)
    color=a.colors['coat']
    def joint(p,t,i):
        if p.y>1.29: return weights(arm,'Chest',.84*smooth((p.y-1.29)/.084))
        return weights(fore,arm,smooth((p.y-1.016)/.123))
    rows = [
        (.855,.032,.035,wrist,.046),(.894,.036,.04,wrist-.006,.034),
        (.938,.04,.044,wrist-.012,.02),(.995,.049,.052,wrist-.021,0),
        (1.021,.052,.054,wrist-.027,-.01),(1.035,.049,.052,wrist-.028,-.011),
        (1.047,.052,.058,wrist-.031,-.014),(1.061,.048,.057,wrist-.033,-.021),
        (1.077,.049,.059,elbow,-.024),(1.090,.053,.057,elbow-.002,-.023),
        (1.101,.048,.055,elbow-.004,-.021),(1.123,.049,.056,elbow-.008,-.018),
        (1.199,.053,.059,elbow-.021,-.014),(1.29,.059,.062,shoulder+.008,-.006),
        (1.335,.054,.059,shoulder,0),(1.354,.046,.047,shoulder-.006,0),
        (1.369,.026,.03,shoulder-.017,0),
    ]
    def crease(p,t,i):
        if 3<=i<=11:
            p.y += .008*sin(t*s+.35*i)
        return p
    shirt.loft([(h,w,d,x*s,z) for h,w,d,x,z in rows],
               lambda p,t,i:tint(color,(.89+.11*sin(t*s))*(.65 if i in (5,7,10) else .78 if i>12 else 1.)),
               joint,16,.94,crease)
    # Leave the thenar edge free when the hand rolls into the inspection pose.
    shirt.loft([(.836,.035,.0395,s*wrist,.052),(.842,.0345,.0375,s*wrist,.05),
                (.865,.034,.038,s*(wrist-.003),.042)],
               BONE,fore,16)
    shirt.loft([(.847,.036,.04,s*wrist,.048),(.854,.038,.041,s*wrist,.046),
                (.898,.041,.044,s*(wrist-.006),.033),(.905,.04,.043,s*(wrist-.007),.031)],
               lambda p,t,i:[color,a.colors['edge'],a.colors['edge'],color][i],fore,16)
    metal = a.part('Sleeve buttons'+k,'Metal')
    metal.pipe([(s*wrist+.038*sin(tau*i/16),.854,.046+.041*cos(tau*i/16)) for i in range(16)],
               .0012,BRONZE,fore,5,axis=(0,1,0),loop=True)
    for j in range(2):
        x,y,z=(wrist+.038-j*.002)*s,.863+j*.023,.045-j*.006
        metal.ball((x,y,z),(.003,.005,.005),GOLD,fore,12,5)
        metal.ball((x+.0028*s,y,z),(.0006,.0027,.0027),BRONZE,fore,8,4)
    # Dorsal pin-tucks follow the curvature of the glove and stay below the cuff.
    piping = a.part('Glove piping'+k,'Leather')
    # Dorsal surface samples in mm after one subdivision level. The radial
    # pin-tuck rides slightly higher above the thumb saddle than its neighbour.
    distances=[(16.05,15.36,14.90,14.51,12.98),(17.24,16.92,16.81,16.70,15.52),
               (16.16,15.52,15.03,14.63,13.75)]
    for j,row in enumerate(distances,-1):
        line=[]
        for i,(x,y) in enumerate(zip(row,[.827,.817,.806,.79,.771])):
            if a.masculine: x+=.74 if i<4 else .96
            line.append(((wrist+x*.001)*s,y,.049+j*(.011+.007*i/4)))
        piping.pipe(line,[.00054,.00112,.00108,.00092,.00032],'594d53',hand,5,axis=(0,0,1))


def coat(a):
    c = a.colors
    broad = 1.09 if a.masculine else 1.
    cut = a.part('Waistcoat')
    metal = a.part('Lapel and buttons','Metal')
    # A fitted waist, two darts opening towards the bust and a cut-away front.
    def torso(p,t=0,i=0):
        return weights('Hip','Chest',smooth((p.y-1.022)/.172))
    def texture(p,t,i):
        return tint(c['coat'],(.86+.13*cos(3*t)+.08*cos(6*t))*(.74 if i in (0,4,11,12) else 1))
    chart = [
        (.899,.153,.103,-.006),(.948,.155,.106,-.006),(.997,.142,.099,-.004),
        (1.041,.133,.096,-.002),(1.066,.127,.091,0),(1.089,.124,.089,.001),
        (1.118,.125,.09,.002),(1.17,.139,.097,.006),(1.211,.15,.108,.01),
        (1.253,.158,.112,.013),(1.291,.16,.108,.009),(1.33,.167,.094,.004),
        (1.361,.173,.08,0),(1.387,.123,.068,0),(1.401,.067,.055,0),
    ]
    def breadth(y,w):
        return w*broad
    cut.loft([(h,breadth(h,w),d,0,z) for h,w,d,z in chart],texture,torso,32,.92)
    def surface(y,x):
        i=next((j for j,row in enumerate(chart) if row[0]>=y),len(chart)-1)
        u,v=chart[max(0,i-1)],chart[i]
        f=0 if i==0 else (y-u[0])/(v[0]-u[0])
        w,d,z=[mix(u[j],v[j],f) for j in (1,2,3)]
        return z+d*max(0.,1-(abs(x)/breadth(y,w))**(2/.92))**(.92/2)
    front = a.part('Button placket')
    for s in (-1,1):
        points=[]
        for i in range(10):
            y=mix(1.372,1.202,i/9)
            x=s*mix(.075,0,i/9)*broad
            points.append((x,y,surface(y,x)+.006))
        if s<0:
            rows=[]
            for i,(x,y,z) in enumerate(points):
                w=abs(x)+.003
                row=[]
                for j in range(13):
                    x2=w*(j/6-1)
                    row.append(front.point((x2,y,surface(y,x2)+.004+.001*(j%2)),
                                           BONE if j%2==0 else 'cbbdbd',torso(V((x2,y,z)))))
                rows.append(row)
            front.rings(rows,closed=False)
        border=[]
        panels=[]
        for i,(h,inner,outer) in enumerate([
            (1.398,.058,.107),(1.373,.069,.146),(1.339,.057,.11),
            (1.331,.053,.136),(1.278,.034,.095),(1.221,.002,.05),(1.178,-.015,-.011),
        ]):
            row=[]
            for j in range(6):
                u=j/5
                x=mix(inner,outer,u)*s*broad
                p=V((x,h,surface(h,x)+.009+.0015*sin(pi*u)))
                row.append(front.point(p,tint(c['edge'],(.83+.18*u)*(.84 if i==2 else 1)),torso(p)))
                if j==5: border.append(p)
            panels.append(row)
        front.rings(panels,closed=False)
        metal.pipe(border,.00195,GOLD,lambda p,i:torso(p),5)
        line=[]
        for i in range(8):
            y=mix(1.067,1.241,i/7)
            x=s*mix(.08,.085,i/7)*broad
            line.append(V((x,y,surface(y,x)+.001)))
        front.pipe(line,.002,c['edge'],lambda p,i:torso(p),5)
        for h in (1.116,1.17,1.223):
            x=.057*s*broad
            p=V((x,h,surface(h,x)+.005))
            metal.ball(p,(.008,.008,.0045),GOLD,torso(p),8,5)
    # Standing pleated collar and wine cravat.
    front.loft([(1.358,.072,.07),(1.389,.063,.067),(1.421,.061,.064),(1.448,.072,.071)],
               lambda p,t,i:tint(BONE,.87+.13*cos(24*t)), 'Chest',48,
               point_fn=lambda p,t,i:V((p.x*(1+.039*cos(24*t)),p.y-.025*max(0,cos(t))**4,p.z*(1+.042*cos(24*t)))),caps=False)
    front.loft([(1.361,.076,.078),(1.37,.078,.079),(1.394,.069,.076)],c['red'],'Chest',28)
    for s in (-1,1):
        for layer in (0,1):
            if a.masculine and not layer: continue
            pts = [(s*x*(1+layer*.16),y,z+.008*layer) for x,y,z in (
                [(.008,1.372,.086),(.034,1.35,.106),(.061,1.328,.115),(.085,1.294,.112),(.112,1.283,.119)]
                if layer==0 else [(.008,1.37,.091),(.016,1.338,.106),(.027,1.31,.127),(.039,1.284,.135),(.036,1.254,.137)]
            )]
            front.ribbon(pts,[.009,.017,.024,.022,.028],
                         lambda p,i,t:tint(c['red'],.8+.24*cos(t*5.2+i)), 'Chest',
                         dome=.28,count=7)
    if a.code=='noel':
        front.ball((0,1.364,.101),(.034,.032,.023),c['red'],'Chest',12,7)
    elif a.code=='iris':
        # Scalloped cameo with a relief profile. All parts follow the cravat knot.
        metal.ball((0,1.364,.108),(.023,.028,.009),BRONZE,'Chest',22,8)
        bezel=[]
        for i in range(24):
            t=tau*i/24
            x=.0225*cos(t)-.005*sin(t)
            y=1.364+.027*sin(t)
            metal.ball((x,y,.11),.0026,GOLD,'Chest',6,4)
            bezel.append((x*.847,1.364+.0224*sin(t),.115))
        metal.pipe(bezel,.0017,GILT,'Chest',6,loop=True)
        ivory=a.part('Ivory cameo','Ink')
        ivory.ball((0,1.364,.114),(.0188,.022,.004),'c2a285','Chest',18,8)
        relief=[]
        for x,y,w in [(-.001,-.013,.01),(.000,-.01,.007),(.002,-.007,.003),
                                  (.002,-.004,.0035),(-.001,-.003,.008),(-.0005,.001,.008),
                                  (-.002,.002,.01),(.0005,.004,.007),(.001,.008,.007),
                                  (.001,.011,.005),(.001,.012,.002)]:
            z=.119-.0013*(y/.012)**2
            relief.append([ivory.point((x+w*t,1.364+y,z-.0006*t*t),BONE,'Chest') for t in (-1,0,1)])
        ivory.rings(relief,closed=False)
    else:
        metal.ball((0,1.364,.105),(.027,.028,.009),GOLD,'Chest',18,7)
        metal.ball((0,1.364,.111),(.021,.022,.006),BONE if a.code=='iris' else GILT,'Chest',16,6)
        metal.pipe([(-.008,1.374,.117),(0,1.364,.117),(.012,1.364,.117)],.0016,BRONZE,'Chest',5)


def tails(a):
    c=a.colors
    garment=a.part('Split riding coat')
    edge=a.part('Hem braid','Metal')
    # The front of the coat opens above the knees. The longer panels swing independently.
    for side in (-1,1):
        k=suffix(side)
        cut=[]
        for j in range(11):
            v=j/10
            row=[]
            for i in range(25):
                u=i/24
                t = mix(.03+.21*v+.91*v**2,pi-.016-.15*v**3,u)
                inner=max(0,cos(t))
                back=max(0,-cos(t))
                h = mix(1.044,.707-.268*back+.077*inner,v) + .011*sin(4*t)*v**2
                if i==0: h-=.018*v**4
                r = mix(.136,.228,1-(1-v)**1.47)+.012*v*v*cos(12*t+.14)
                if a.masculine: r+=.008*(1-v)
                x=side*r*sin(t)
                z=mix(.096,.199+.038*back,1-(1-v)**1.63)*cos(t)-.005-.015*v
                z += .016*v**2*cos(t*12+.14)*cos(t)
                weight=weights('Hip','Coat'+k,smooth((.96-h)/.16)) if h>.8 else weights('Coat'+k,'Tail'+k,smooth((.815-h)/.228))
                if cos(t)>0:
                    weight=weights('Hip','Thigh'+k,smooth((.948-h)/.16)*smooth(cos(t)/.58))
                shade=(.95+.18*cos(12*t+.14)-.14*back)*(.78 if i in (1,23) else 1.)
                color=tint(c['coat'] if i or a.masculine else c['red'],shade)
                row.append(garment.point((x,h,z),color,weight))
            cut.append(row)
        garment.rings(cut,closed=False)
        # Narrow inset braid and velvet facing on the travelling hem.
        seam=[]
        for i in range(len(cut[-1])):
            start,end=cut[-2][i],cut[-1][i]
            v=garment.verts[end].lerp(garment.verts[start],.27)
            seam.append(v+V((.00125*side,0,-.001)))
        edge.pipe(seam,.00135,BRONZE,lambda p,i:garment.bones[cut[-1][i]],5)
        for indices in ([row[0] for row in cut],cut[-1],[row[-1] for row in cut]):
            edge.pipe([garment.verts[j] for j in indices],.0022,GOLD,lambda p,i:garment.bones[indices[i]],5)
    # Short pleated underlayer, mostly visible through the open fronts.
    if not a.masculine:
        rows=[]
        for j in range(7):
            v=j/6
            ring=[]
            for i in range(48):
                t=i*tau/48
                rr=1.+.035*v*cos(t*16)
                x=sin(t)*mix(.148,.208,v)*rr
                y=mix(1.012,.752,v)+.009*cos(4*t)*v
                z=cos(t)*mix(.106,.135,v)*rr-.005
                k=suffix(x)
                w=weights('Hip','Thigh'+k,smooth((.94-y)/.16)*(.65+.35*abs(cos(t))))
                ring.append(garment.point((x,y,z),tint(c['edge'],.68+.17*cos(16*t)), w))
            rows.append(ring)
        garment.rings(rows)


def mantle(a):
    c=a.colors
    cape=a.part('Coach mantle')
    lining=a.part('Burgundy lining')
    trim=a.part('Couching','Metal')
    for layer in range(1 if a.masculine else 2):
        rows=[]
        for j in range(11):
            v=j/10
            row=[]
            for i in range(61):
                t=mix(.526,2*pi-.526,i/60)
                front=cos(t)
                back=max(0,-front)
                side=abs(sin(t))
                k=suffix(sin(t))
                fold=cos(9*t+.32+.37*v)+.28*cos(15*t-.15)
                # Both tiers originate from a common shoulder line. The upper
                # tier remains outside the lower one at equal elevations.
                q=v*(.77 if layer else 1.)
                if a.masculine: q*=.49
                if a.code=='ember': q*=.92
                w=a.sh+.107
                r=mix(.066,w,1-(1-q)**2.28)+.008*layer+.008*fold*q*q
                d=mix(.06,.176+.042*back,q**.81)+.011*layer
                y=mix(1.407,1.166-.076*back+.088*max(0,front),q**1.79)
                y+=.0036*layer+.016*q*q*fold
                x=sin(t)*r
                z=front*(d+.012*fold*q*q)-.006*q
                joint=weights('Chest','Arm'+k,.83*smooth(q)*smooth((side-.36)/.47))
                color=c['coat'] if layer==0 else c['edge']
                if a.code=='ember' and layer==0: color='8e3446'
                shade=.96+.172*fold*q+.11*(1-q)
                shade*=.89+.11*cos(18*t+.46*v)
                if not layer: shade*=.72+.28*smooth((q-.74)/.178)
                row.append(cape.point((x,y,z),tint(color,shade),joint))
            rows.append(row)
        cape.rings(rows,closed=False)
        for indices in [rows[-1],[row[0] for row in rows],[row[-1] for row in rows]]:
            trim.pipe([cape.verts[j] for j in indices],.00213,GOLD,lambda p,i:cape.bones[indices[i]],5)
        if not layer:
            braid=[]
            for i,idx in enumerate(rows[-1]):
                v=cape.verts[idx].lerp(cape.verts[rows[-2][i]],.29)
                braid.append(v+V((v.x,0,v.z)).normalized()*.001)
            trim.pipe(braid,.00106,BRONZE,lambda p,i:cape.bones[rows[-1][i]],5)
        if layer==0 and not a.masculine:
            inside=[]
            for row in rows[-4:]:
                inner=[]
                for j in row:
                    p=cape.verts[j]
                    inner.append(lining.point((p.x*.988,p.y-.002,p.z*.979),c['red'],cape.bones[j]))
                inside.append(inner)
            lining.rings(inside,closed=False)


def accessories(a):
    bag=a.part('Dispatch satchel','Leather')
    metal=a.part('Watch and fittings','Metal')
    brown=a.colors['bag']
    bag.loft([(1.023,.157,.119),(1.029,.16,.123),(1.071,.151,.115),(1.08,.144,.108)],
             lambda p,t,i:brown if i in (1,2) else '3b2830','Hip',28,.90)
    metal.pipe([(-.028,1.073,.119),(.028,1.073,.119),(.028,1.033,.126),(-.028,1.033,.126)],.0036,GOLD,'Hip',6,loop=True)
    # Shoulder strap descends under the fitted belt.
    p=[(-.093,1.372,.084),(-.082,1.318,.124),(-.064,1.272,.134),(-.047,1.22,.126),
       (-.014,1.158,.11),(.022,1.111,.102),(.057,1.047,.086)]
    def strap_bone(p,i):
        return weights('Hip','Chest',smooth((p.y-1.022)/.172))
    bag.ribbon(p,.014,lambda p,i,t:tint(brown,.85+.25*(1-abs(t))),strap_bone,
               normal=(0,0,1),dome=.18,count=4)
    metal.pipe([(-.087,1.28,.137),(-.05,1.292,.138),(-.036,1.256,.139),(-.071,1.244,.138)],.0024,GOLD,'Chest',6,loop=True)
    # Satchel rides above the coat vent, leaving the wrists free.
    x=.092
    bag.loft([(.827,.079,.029,x,-.189),(.836,.088,.036,x,-.188),(.933,.088,.038,x,-.181),
              (.95,.079,.036,x,-.179)],brown,'Hip',16,.35)
    bag.loft([(.873,.077,.012,x,-.22),(.887,.087,.017,x,-.22),(.942,.088,.017,x,-.212),
              (.95,.082,.017,x,-.202)],tint(brown,1.3),'Hip',16,.33)
    metal.ball((x,.878,-.237),(.013,.014,.004),GOLD,'Hip',10,4)
    for s in (-1,1):
        metal.ball((x+s*.071,.924,-.231),(.0045,.0045,.003),GOLD,'Hip',8,4)
    chain=[]
    for i in range(17):
        t=i/16
        chain.append((-.026-.114*t,1.053-.029*t-.037*sin(pi*t),.131-.049*t*t*t))
    metal.pipe(chain,.002,GILT,'Hip',5)
    metal.ball((-.14,1.021,.084),(.004,.006,.004),BRONZE,'Hip',8,4)
    metal.ball((-.14,.994,.086),(.023,.025,.009),GOLD,'Hip',14,6)
    metal.ball((-.14,.994,.092),(.017,.018,.005),'efe4cc','Hip',12,5)
    metal.pipe([(-.146,1.004,.097),(-.14,.994,.097),(-.132,.994,.097)],.0014,BRONZE,'Hip',5)
    # Embossed flap, contrasting piping and a two-part lock, all on the same
    # pelvis-driven mount as the bag. The bracket follows the swinging tail.
    satchel='Case'
    a.bone(satchel,'Hip',(x,.956,-.16),(x,.823,-.2))
    for i,p in enumerate(bag.verts):
        if p.z<-.128 and p.y<=.951: bag.bones[i]={satchel:1.}
    for i,p in enumerate(metal.verts):
        if p.z<-.128 and p.y<=.951: metal.bones[i]={satchel:1.}
    bag.pipe([(x-.077,.933,-.228),(x-.076,.897,-.238),(x-.066,.887,-.238),
              (x+.066,.887,-.238),(x+.076,.897,-.238),(x+.077,.933,-.228)],
             .00145,'ba8a68',satchel,5,axis=(0,0,1))
    for sign in (-1,1):
        sx=x+sign*.052
        depth=.084 if sign>0 else .12
        strap=[(sx,1.064,-depth+.015),(sx,1.058,-depth-.006),
               (sx,1.016,-depth-.026),(sx,.96,-.172),(sx,.947,-.224),
               (sx,.91,-.239),(sx,.873,-.239),(sx,.838,-.226)]
        bag.ribbon(strap,.009,'553334',
                   lambda p,i:weights('Hip',satchel,smooth((1.044-p.y)/.084)),
                   normal=(0,0,-1),dome=.12)
        metal.pipe([(x+sign*.054+j,.885+h,-.239) for j,h in
                    [(-.011,-.012),(.011,-.012),(.011,.012),(-.011,.012)]],
                   .002,GOLD,satchel,5,loop=True)
    if not a.masculine:
        # Compass pin and two folded, unequal swallowtails.
        tails = a.part('Ribbon tails')
        for s in (-1,1):
            run=.025 if s<0 else -.014
            pts = spline([(.004*s,1.345,-.158),(.018*s,1.308,-.179),
                          (.033*s,1.255,-.201),(.025*s+.016,1.194+run,-.221),
                          (.031*s+.035,1.101+run,-.235)],4)
            def ribbon_point(p,i):
                return weights('Chest','Ribbon',smooth((1.33-p.y)/.126))
            rows=tails.ribbon(pts,[.01+.008*sin(i*pi/22) for i in range(len(pts))],
                         lambda p,i,t:tint(a.colors['red'],.83+.25*cos(4*t+i*.23)),
                         ribbon_point,normal=(0,0,-1),dome=.28,count=7)
            for i,idx in enumerate(rows[-1]):
                tails.verts[idx].y+=.013*(1.-abs(i/3-1.))
        metal.ball((0,1.344,-.15),(.023,.022,.015),GOLD,'Chest',16,7)
        metal.ball((0,1.344,-.163),(.017,.017,.005),BRONZE,'Chest',12,6)
        for i in range(4):
            t=i*pi/2
            dx,dy=cos(t),sin(t)
            metal.ribbon([(0,1.344,-.168),(.007*dx,1.344+.007*dy,-.169),
                          (.02*dx,1.344+.02*dy,-.169)], [.002,.004,.0002],
                         GILT,'Chest',normal=(0,0,-1),dome=.37)
        metal.ball((0,1.344,-.17),.004,GILT,'Chest',8,5)
    else:
        # Shirt collar and satin tie distinguish the partners without a cape.
        throat=a.part('High collar')
        throat.loft([(1.36,.091,.075),(1.37,.095,.082),(1.428,.088,.084)],
                    a.colors['edge'],'Chest',32,
                    point_fn=lambda p,t,i:V((p.x,p.y-.061*max(0,cos(t))**3,p.z)),caps=False)
        for sign in (-1,1):
            for i in range(3):
                x=.156+(.02*i)
                metal.ball((sign*x,1.375-i*.006,.055),.005,GOLD,'Chest',8,4)
        if a.code=='noel':
            metal.pipe([(.112,1.253,.09),(.127,1.324,.085)],.004,GOLD,'Chest',6)


def tailor(a):
    for side in (-1,1):
        boots(a,side)
        sleeve(a,side)
    coat(a)
    tails(a)
    mantle(a)
    accessories(a)
