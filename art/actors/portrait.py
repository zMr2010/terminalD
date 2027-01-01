"""Sculpted face sections, fitted curved eye surfaces and layered locks."""
from math import exp,sin,cos,sqrt,tau,pi
from atelier import V, mix, smooth, sat, suffix, tint, blend, weights, spline
from tailoring import GOLD, GILT, BRONZE


def bell(t):
    return exp(-t*t)


def visage(a):
    man=a.masculine
    skin=a.colors['skin']
    hair=a.colors['hair']
    # Elevation, cheek radius, facial plane, occipital plane.
    skull=[
        (1.459,.009,.067,.054),(1.462,.02,.077,.046),(1.468,.031,.082,.029),
        (1.478,.043,.085,.007),(1.488,.051,.087,-.012),(1.496,.057,.089,-.028),
        (1.502,.06,.09,-.038),(1.51,.064,.089,-.052),(1.52,.068,.088,-.069),
        (1.527,.072,.087,-.079),(1.533,.075,.087,-.085),(1.539,.077,.087,-.091),
        (1.546,.079,.086,-.094),(1.554,.081,.086,-.097),(1.563,.0815,.086,-.099),
        (1.572,.082,.087,-.101),(1.58,.082,.088,-.103),(1.589,.082,.089,-.105),
        (1.596,.082,.09,-.106),(1.605,.083,.091,-.106),(1.627,.085,.089,-.104),
        (1.648,.081,.081,-.096),(1.667,.07,.066,-.083),(1.68,.059,.049,-.069),
        (1.693,.034,.026,-.046),(1.699,.012,.003,-.024)
    ]
    if man:
        skull=[(y-.008*smooth((1.555-y)/.071),r*(1.012+.103*bell((y-1.495)/.028)),f+.001,b)
               for y,r,f,b in skull]
    else:
        skull=[(y,r*(1-.064*bell((y-1.488)/.031)),f,b) for y,r,f,b in skull]
    def face(x,y):
        i=next((j for j,p in enumerate(skull) if p[0]>=y),len(skull)-1)
        l,r=skull[max(0,i-1)],skull[i]
        t=(y-l[0])/(r[0]-l[0]) if i else 0.
        w,f,b=[mix(l[j],r[j],t) for j in (1,2,3)]
        center=(f+b)/2
        z= center + (f-center)*max(0,1-abs(x/w)**2.28)**.49
        ax=abs(x)
        z += (.012 if not man else .0148)*bell(x/.009)*bell((y-1.534)/.0102)
        z += .009*bell(x/.01)*bell((y-1.552)/.026)
        z += .0047*bell((ax-.009)/.0052)*bell((y-1.529)/.0048)
        z += .0022*bell(x/.025)*bell((y-1.497)/.009)
        z -= .0028*bell((ax-.032)/.023)*bell((y-1.568)/.012)
        z += .003*bell((ax-.04)/.023)*bell((y-1.551)/.014)
        return z
    neck=a.part('Neck','Face')
    neck.loft([(1.332,.066,.062,0,-.004),(1.39,.045,.047,0,-.007),(1.448,.041,.041,0,-.008),
               (1.484,.044,.049,0,-.007),(1.513,.051,.053,0,-.004)],
              lambda p,t,i:tint(skin,[.77,.82,.86,.65,.59][i]),lambda p,t,i:weights('Neck','Head',smooth((p.y-1.432)/.09)),20)
    head=a.part('Visage','Face')
    rings=[]
    for h,w,f,b in skull:
        ring=[]
        for i in range(56):
            q=tau*i/56
            t=q-.5*sin(q)
            x=w*sin(t)
            z=face(x,h) if cos(t)>=0 else (f+b)/2+cos(t)*(f-b)/2
            color=blend(skin,'dc7b7b',.36*max(0,cos(t))*bell((abs(x)-.047)/.024)*bell((h-1.547)/.014))
            color=blend(color,'b66663',.28*(bell(x/.016)*bell((h-1.53)/.008)+bell((abs(x)-.035)/.024)*bell((h-1.576)/.009))*max(0,cos(t)))
            color=tint(color,1.-.11*smooth((h-1.582)/.03)-.065*smooth((abs(x)-.049)/.024))
            ring.append(head.point((x,h,z),color,'Head'))
        rings.append(ring)
    head.rings(rings,caps=True)
    eye=a.part('Eyes','Ink')
    detail=a.part('Brows and mouth','Face')
    trinkets=a.part('Earrings','Metal')
    a.bone('Blink','Head',(0,1.566,.082),(0,1.587,.082))
    for s in (-1,1):
        head.ball((s*.08,1.542,.002),(.014,.023,.012),tint(skin,.91),'Head',12,8)
        detail.ball((s*.087,1.543,.008),(.005,.014,.008),'bd7663','Head',10,6)
        if not man:
            trinkets.ball((s*.086,1.524,.011),.004,GOLD,'Head',8,4)
            trinkets.pipe([(s*.086,1.523,.011),(s*.087,1.508,.012)],.001,GILT,'Head',5)
            trinkets.ball((s*.087,1.506,.012),(.003,.006,.003),GILT,'Head',8,4)
        # Lids, iris and lash all sit on one continuous, curved eye patch.
        ctr=.035 if man else .034
        rad=.021 if man else .022
        def bounds(u):
            wave=max(0,1-u*u)**.8
            y=1.565+u*(.0027 if man else .0017)
            return y-(.0047 if man else .0069)*wave,y+(.0078 if man else .0094)*wave
        def plane(x,y,offset=0):
            u=(abs(x)-ctr)/rad
            return face(x,y)+.0015+.0038*max(0,1-u*u)*max(0,1-((y-1.5665)/.012)**2)+offset
        def eye_strip(cx,width,height,offset,colors):
            rows=[]
            for j in range(19):
                t=(j/9-1)*.999
                x=s*(cx+t*width)
                l,h=bounds((abs(x)-ctr)/rad)
                if height:
                    edge=height*sqrt(1-t*t)
                    l,h=max(l,1.5668-edge),min(h,1.5668+edge)
                row=[]
                for i,col in enumerate(colors):
                    y=mix(l,h,i/(len(colors)-1))
                    row.append(eye.point((x,y,plane(x,y,offset)),col,'Blink'))
                rows.append(row)
            eye.rings(rows,closed=False)
        eye_strip(ctr,rad,0,0,['fff1e5','fff7eb','fff8f3','ebd9d2','b6928b'])
        hue=a.colors['eye']
        pupil=.009 if man else .01005
        eye_strip(ctr-.0016,pupil,pupil*1.04,.00036,['1c2536','35405a','28273a','151b2a'])
        eye_strip(ctr-.0016,pupil-.0013,pupil-.001,.0007,[hue,tint(hue,1.53),tint(hue,1.07),'253347','161a2a'])
        eye_strip(ctr-.0016,.0043,.0053,.0011,['25283d','171627','121120'])
        for dx,dy,size in [(-.0044,.0031,.00213),(.003,-.0037,.00096)]:
            x=s*(ctr-.0016)+dx
            y=1.567+dy
            eye.ball((x,y,plane(x,y,.0016)),(size,size,size*.52),'fffef9','Blink',8,4)
        for upper in (True,False):
            pts=[]
            widths=[]
            for i in range(18):
                u=i/8.5-1
                x=s*(ctr+u*rad)
                y=bounds(u)[int(upper)]
                pts.append((x,y,plane(x,y,.00165)))
                widths.append((.00042+.0011*sat((u+.9)*.72)) if upper else (.00031+.00035*max(u,0)))
            if upper:
                pts.append((s*(ctr+rad+.005),1.571,face(s*(ctr+rad+.005),1.571)+.002))
                widths.append(.00022)
            eye.pipe(pts,widths,'39252d' if upper else '965c57','Blink',6,axis=(0,1,0))
        for j in range(3 if not man else 1):
            x=s*(.051+j*.0023)
            y=bounds((abs(x)-ctr)/rad)[1]
            tip=(x+.005*s,y+.003,face(x+.005*s,y+.003)+.001)
            eye.pipe([(x,y,plane(x,y,.0017)),tip],[.0009,.00011],'412632','Blink',5,axis=(0,1,0))
        crease=[]
        for i in range(13):
            u=mix(-.88,.8,i/12)
            x=s*(ctr+u*rad)
            y=bounds(u)[1]+.003
            crease.append((x,y,face(x,y)+.0008))
        detail.pipe(crease,.00044,'ab685d','Head',5,axis=(0,1,0))
        arch=spline([(.012,1.588),(.023,1.591),(.041,1.595),(.052,1.594),(.063,1.59)],4)
        eyebrow=[]
        for x,y in arch:
            y-=.004 if man else 0.
            eyebrow.append((s*x,y,face(x,y)+.0013))
        detail.ribbon(eyebrow,[(.0034 if man else .0022)*(.19+.81*sin(pi*(j+.55)/17)**.66)*(1-.54*(j/16)**2) for j in range(17)],
                      blend(hair,'38242b',.88 if not man else .7),'Head',dome=.21)
        x=s*.0072
        detail.ball((x,1.528,face(x,1.528)+.0005),(.0024,.00084,.00125),'a96453','Head',8,4)
    if a.code=='ember':
        for i in range(38):
            x=.062*sin(i*2.73)
            y=1.541+.01*sin(i*1.941)
            if abs(x)<.012 or abs(x)>.059: continue
            detail.ball((x,y,face(x,y)+.0005),.00063,'bb7656','Head',6,4)
    lips=[]
    for i in range(19):
        t=i/9-1
        x=(.023 if man else .021)*t
        y=1.4987-(.0037 if man else 0)+.0005*sin(t*3.3)**2+.0011*t*t+(.0023*t**3 if a.code in ("ash","ember") else 0)
        up=(.0017 if man else .0029)*(1-t*t)*(.6+.8*bell((abs(t)-.29)/.22))
        down=(.0028 if man else .0044)*(1-t*t)
        row=[]
        for dy,d,col in [(up,.0004,'cf897b'),(.0004,.0017,'a95253'),(-.0003,.0019,'853b40'),
                         (-down*.63,.0021,'eb988d'),(-down,.00045,'ea9e8d')]:
            row.append(detail.point((x,y+dy,face(x,y+dy)+d),blend(col,skin,.17 if man else 0),'Head'))
        lips.append(row)
    detail.rings(lips,closed=False)


def spectacles(a):
    wire=a.part('Spectacles','Metal')
    for s in (-1,1):
        loop=[]
        for i in range(28):
            t=i*tau/28
            x=.037+.028*cos(t)
            loop.append((s*x,1.56+.026*sin(t),.112-.219*x))
        wire.pipe(loop,.00133,GOLD,'Head',6,axis=(0,0,1),loop=True)
        wire.pipe([(s*.063,1.565,.098),(s*.078,1.565,.08),(s*.086,1.558,.022),(s*.084,1.553,-.016)],.00135,GOLD,'Head',5,axis=(0,1,0))
        wire.ball((s*.064,1.566,.098),.0022,GILT,'Head',7,4)
    wire.pipe(spline([(-.01,1.566,.109),(0,1.57,.111),(.01,1.566,.109)]),.0016,GOLD,'Head',6)


def coiffure(a):
    c=a.colors
    short=a.code!='iris'
    hair=a.part('Crown','Hair')
    base=c['hair']
    # A continuous mass inside the free locks prevents sky from showing through partings.
    rings=[]
    for j in range(13):
        v=j/12
        row=[]
        for i in range(48):
            t=i*tau/48
            z=cos(t)
            edge=1.465+.163*smooth((z-.17)/.65)+.005*sin(t*8+.9)
            if short: edge+=.054*(1-smooth((z-.03)/.56))
            h=mix(edge,1.706,1-(1-v)**1.45)
            q=(h-1.59)/.118
            l=sqrt(max(.03,1-max(0,q)**2))
            if q<0: l*=1-.209*max(0,-q)**1.4
            x=.092*sin(t)*l
            pz=(.111 if z>0 else .109)*z*l-.009-.009*max(0,-q)
            shade=(.52+.24*v+.12*cos(t*21+.28*j))*(.7 if j==0 else 1)
            row.append(hair.point((x,h,pz),tint(base,shade),'Head'))
        rings.append(row)
    hair.rings(rings)
    hair.faces.append(rings[-1])
    masses=a.part('Tapered locks','Hair')
    def lock(ctrl,span,facing,loft=0,accent=1.,loose=False,steps=3):
        pts=spline(ctrl,steps)
        side=1 if ctrl[-1][0]>=0 else -1
        rows=[]
        # Lenticular cross-section, tapered tips and a broken band of sheen.
        for j,p in enumerate(pts):
            v=j/(len(pts)-1)
            tangent=(pts[min(j+1,len(pts)-1)]-pts[max(0,j-1)]).normalized()
            out=V(facing) if facing else V((p.x,0,p.z+.003))
            across=tangent.cross(out).normalized()
            outer=across.cross(tangent)
            width=max(.00019,span*(.003+.64*(1-v)**.63+.49*sin(v*pi))*(.32+.68*smooth(v/.18)))
            light=(.71+.24*sin(v*pi)+.18*bell((v-.45-loft)/.078))*accent
            row=[]
            for i,(x,d) in enumerate([(-1.,0),(-.64,.152),(-.19,.226),(.41,.178),(.97,.023),(.19,-.16),(-.53,-.085)]):
                vertex=p+width*(across*x+outer*d)
                shade=[.56,.94,1.09,.92,.69,.56,.61][i]*light
                joint=weights('Head','Lock'+suffix(side),smooth((1.558-p.y)/.104)) if loose else 'Head'
                row.append(masses.point(vertex,tint(base,shade),joint))
            rows.append(row)
        masses.rings(rows,caps=True)
    for i in range(19):
        s=1 if i<9 else -1
        t=mix(.81,2*pi-.81,i/18)
        variation=sin(i*13.83)*.008+cos(i*8.47)*.006
        end=1.436+variation+.012*cos(t*5)+(.066 if short else 0.)
        q=t+s*(.134+.083*sin(i))
        p=t-.121*s-.11*sin(i*.617)
        ctrl=[
            (.045*sin(p),1.671,.051*cos(p)-.01),
            (.084*sin(p),1.646,.099*cos(p)-.01),
            (.095*sin(t),1.594,.116*cos(t)-.01),
            (.102*sin(t+.09*s),1.549,.123*cos(t+.09*s)-.017),
            ((.102 if short else .112)*sin(q),max(end+.023,1.476),.121*cos(q)-.027),
            ((.077 if short else .093)*sin(q+s*.215),end,.102*cos(q+s*.215)-.03)]
        lock(ctrl,.021+(i%3)*.003,None,variation*4,.91+.12*cos(i*3.5),True)
    # Locks from the crown overlap the roots of the lower hair mass.
    for i in range(12):
        t=mix(1.15,2*pi-1.15,i/11)
        s=1 if i<6 else -1
        q=t-.28+.19*cos(i*3.07)
        end=(1.495 if short else 1.425)+.031*sin(i*3.48)
        lock([(.044*sin(t),1.673,.046*cos(t)-.02),(.093*sin(t),1.631,.108*cos(t)-.016),
              (.105*sin(t-.14),1.574,.122*cos(t-.14)-.022),
              (.104*sin(q),max(1.501,end+.033),.132*cos(q)-.026),
              ((.105 if short else .127)*sin(q-.195),end,.132*cos(q-.195)-.017)],
             .013+.005*(i%3),None,.08*cos(i),.97+.08*sin(i*3.8),True)
    for i in range(8):
        t=mix(1.18,4.98,i/7)
        s=1 if i<4 else -1
        q=t+.36*s
        lock([(.048*sin(t),1.655,.066*cos(t)-.012),(.098*sin(t),1.619,.12*cos(t)-.023),
              (.116*sin(t+.09*s),1.561,.127*cos(t+.09*s)-.03),
              (.119*sin(q),1.496+.042*short,.146*cos(q)-.021),
              (.132*sin(q-.18*s),1.455+.063*short,.155*cos(q-.18*s)-.005)],
             .0045,None,.01,1.16,True)
    # The parted fringe sweeps across the brow, leaving the gaze unobstructed.
    fringe=[
        ([(.009,1.669,.065),(-.018,1.642,.095),(-.032,1.611,.104),(-.025,1.587,.111),(-.004,1.568,.111)],.016),
        ([(.001,1.661,.078),(-.031,1.639,.091),(-.054,1.606,.092),(-.061,1.578,.087),(-.046,1.553,.092)],.016),
        ([(.01,1.659,.082),(.006,1.642,.097),(.009,1.61,.106),(.019,1.588,.103)],.01),
        ([(.004,1.666,.076),(.031,1.634,.092),(.059,1.612,.081),(.075,1.584,.062),(.059,1.543,.08)],.013),
        ([(.011,1.667,.074),(.048,1.645,.078),(.072,1.611,.07),(.092,1.582,.039),(.109,1.569,.006)],.021),
        ([(-.013,1.676,.064),(-.045,1.648,.084),(-.07,1.614,.069),(-.084,1.569,.057),(-.097,1.543,.034)],.017),
    ]
    for i,(ctrl,w) in enumerate(fringe):
        if short: ctrl=[(x*1.06,y+.01*j/len(ctrl),z-.003) for j,(x,y,z) in enumerate(ctrl)]
        if a.code in ('ember','ash'): ctrl=[(-x,y,z) for x,y,z in ctrl]
        lock(ctrl,w*(1.08 if short else .9),(0,.14,1),.06*cos(i),.95+.09*cos(i*9.7))
        if i in (0,2,3,5):
            lock([(x+.006*sin(i+v),y+.007*cos(v*2),z+.007) for v,(x,y,z) in enumerate(ctrl)],w*.22,(0,.14,1),.08*cos(i),1.15)
    for s in (-1,1):
        e=.066 if short else 0.
        lock([(.046*s,1.661,.045),(.079*s,1.61,.062),(.091*s,1.566,.047),(.088*s,1.542,.047),
              (.101*s,1.497+e*.72,.018),(.085*s,1.458+e,.041)],.013,(s,.03,.6),.08,1.04,True)
        lock([(.065*s,1.643,.054),(.079*s,1.604,.074),(.081*s,1.567,.066),(.067*s,1.535,.076)],
             .007,(s,.05,.94),-.08,1.13)
        if not short:
            lock([(.05*s,1.643,.051),(.082*s,1.601,.07),(.091*s,1.57,.051),(.121*s,1.518,-.023),
                  (.133*s,1.479,-.057),(.118*s,1.464,-.072)],.007,(s,.15,.54),.05,1.09,True)
            # Sheer flyaways and reverse-curving ends break up the bob in profile.
            for i in range(5):
                h=.019*sin(2.4*i+s)
                z=.031*i
                lock([(.046*s,1.651,.073-z*.3),(.081*s,1.616,.074-z*.6),
                      (.098*s,1.568+h,.063-z),(.113*s,1.532+h,.033-z),
                      ((.126+.013*sin(3*i+s))*s,1.51+h,-.026-z),
                      ((.136+.013*cos(i))*s,1.492+h,-.061-z),
                      (.115*s,1.473+h,-.091-z)],
                     .0016+.001*(i%2),(s,.23,.6),.04,1.14,True,4)
            for i in range(3):
                x=.027*i
                lock([(.048*s,1.63,.072),(.071*s,1.584,.082),(.084*s,1.551,.066),
                      ((.074+x*.33)*s,1.526,.072-x*.31),(.061*s,1.516-.021*i,.09-x*.37),
                      ((.072+x)*s,1.51-.024*i,.067-x)],
                     .0009+.0007*i,(.32*s,.06,1),.08,1.09,True,6)
        else:
            lock([(.049*s,1.679,.061),(.076*s,1.645,.032),(.09*s,1.612,.009),(.092*s,1.573,-.024)],.018,(s,.14,.34))
    if a.code!='iris':
        part=.021 if a.code=='noel' else -.023
        # A swept part, with each lock travelling from the scalp towards
        # the temple. Root silhouettes overlap before they narrow to wisps.
        for sign in (-1,1):
            for i in range(9):
                f=i/8
                phi=1.04-f*2.33
                x=part+.005*cos(i*1.7)
                wave=.009*cos(i*8.3)
                def wedge(side,angle,radius):
                    return (side,.0+1.59+radius*cos(angle),radius*sin(angle)-.01)
                ctrl=[wedge(x-.018*sign,phi+.31,.105),
                      wedge(x,phi+.08,.121),
                      wedge(x+.022*sign,phi,.132+.003*sin(i*2.7)),
                      wedge(.069*sign,phi-.13,.105+wave*.45),
                      wedge(.092*sign,phi-.48,.074+wave),
                      (.099*sign,1.591+wave-.044*f,.023-.115*f),
                      ((.097+.011*cos(i))*sign,1.552+wave-.031*f,-.012-.121*f)]
                lock(ctrl,.021,(.67*sign,cos(phi),sin(phi)),.049*cos(i),.94+.08*cos(i*.8))
                if i in (0,2,4):
                    lock([(x,y+.008,z+.006) for x,y,z in ctrl],.0034,(.6*sign,1,.34),.06,1.04)
        for sign in (-1,1):
            lock([(part,1.648,.079),(part+.016*sign,1.664,.098),
                  (.069*sign,1.638,.103),(.097*sign,1.596,.064),
                  (.112*sign,1.572,.056)],.009,(.28*sign,.3,.96),.04,1.08)
        if a.code=='noel':
            lock([(.013,1.661,.075),(.018,1.68,.096),(-.03,1.681,.094),
                  (-.062,1.64,.106),(-.045,1.60,.107),(-.067,1.574,.098)],.01,(0,.23,1),.06,.95)
        elif a.code=='ash':
            lock([(-.014,1.642,.083),(.009,1.673,.102),(.052,1.646,.108),
                  (.044,1.613,.111),(.023,1.588,.117)],.013,(0,.25,1),.05,1.15)
    if a.code=='iris':
        # Pull the crown inside the leather band, following its slanted rim.
        for section in (hair,masses):
            for p in section.verts:
                h=p.y+.216*p.x-.061*p.z
                distance=sqrt((p.x/.096)**2+((p.z+.003)/.108)**2)
                scale=mix(1.,1./max(1.,distance),smooth((h-1.588)/.035))
                p.x*=scale
                p.z=(p.z+.003)*scale-.003
        beret(a)
    elif a.code=='noel':
        spectacles(a)
    elif a.code=='ember':
        # Hair held in a low, loose side ponytail.
        band=a.part('Garnet hair tie','Leather')
        clips=a.part('Drop earrings','Metal')
        band.ball((-.056,1.493,-.134),(.041,.024,.031),'462632','Head',14,6)
        clips.ball((-.058,1.499,-.163),(.012,.012,.005),GOLD,'Head',10,5)
        for s in (-1,1):
            clips.ball((.09*s,1.498,.017),(.006,.012,.006),GOLD,'Head',9,5)
            clips.ball((.09*s,1.496,.021),(.003,.006,.004),'ffc46b','Head',7,4)
        for i in range(10):
            q=tau*i/10
            lock([(-.062+.02*cos(q),1.497,-.131+.013*sin(q)),
                  (-.103+.044*cos(q),1.458,-.175+.039*sin(q)),
                  (-.132+.052*cos(q),1.392,-.183+.046*sin(q)),
                  (-.123+.042*cos(q+.5),1.333,-.224+.05*sin(q+.5)),
                  (-.083+.035*cos(q+1.4),1.29+.032*cos(q),-.247+.039*sin(q+1.4))],.024, (cos(q),.12,sin(q)),.06*cos(i),1+.11*sin(i*2.6),True)


def beret(a):
    felt=a.part('Railway beret')
    band=a.part('Beret band','Leather')
    clip=a.part('Golden leaf','Metal')
    def tip(p,t,i):
        radius=min(1,(p.x**2+p.z**2)*95)
        p.y-=p.x*.216
        p.y+=p.z*.061+.0017*sin(5*t)*radius
        return p
    band.loft([(1.624,.097,.11,0,-.003),(1.625,.101,.114,0,-.003),
               (1.629,.102,.115,0,-.003),(1.632,.101,.114,0,-.003),
               (1.654,.101,.115,.001,-.003)],'211f2f','Head',48,point_fn=tip,caps=False)
    knots=[(1.643,.098,.112,.001,-.006),(1.639,.111,.121,.008,-.01),
                 (1.643,.12,.128,.012,-.012),(1.658,.129,.131,.014,-.015),
                 (1.683,.12,.122,.013,-.018),(1.707,.091,.091,.008,-.015),
                 (1.721,.048,.052,0,-.009),(1.724,.008,.008,0,-.007)]
    shape=spline([v[:3] for v in knots])
    shift=spline([v[3:] for v in knots])
    def folds(p,t,i):
        p=tip(p,t,i)
        p.y-=(.0029+.0046*sin(7*t+.47*i))*bell((i-4)/3.2)
        p.y-=.0022*bell((i-11)/3.6)*bell((t-1.18)/.23)
        return p
    felt.loft([[*v,*c] for v,c in zip(shape,shift)],
              lambda p,t,i:tint(a.colors['coat'],(.99+.11*sin(7*t+.2*i))*(.66+.38*smooth((i-2)/5))),
              'Head',48,point_fn=folds,caps=False)
    felt.ball((0,1.724,-.007),(.009,.004,.009),a.colors['edge'],'Head',10,5)
    def stem(t):
        return V((.058+.041*t,1.629+.032*t,.1057+.001*t-.032*t**3))
    start=stem(0)
    clip.pipe([stem(i/10) for i in range(11)],.00164,GILT,'Head',6)
    clip.pipe([stem(.38),stem(.38)-V((.003,0,.009))],.0024,BRONZE,'Head',6)
    for j in range(5):
        t=.21+.137*j
        p=stem(t)
        for s in (-1,1):
            w=.016-.0016*j
            vec=V((.011+s*w*.58,.009-s*w*.65,-.004-s*.006-.007*t*t))
            clip.ribbon([p,p+vec*.46+V((0,0,.002)),p+vec],[.0013,.0046,.00019],
                        GOLD if s<0 else GILT,'Head',normal=(.45,0,1),dome=.49)
    clip.ball(start,.002,BRONZE,'Head',8,4)


def portrait(a):
    visage(a)
    coiffure(a)
