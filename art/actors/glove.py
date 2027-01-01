"""A single closed quad cage. Finger webs and the thumb saddle share the palm edges."""
from math import cos, sin, pi, radians

from atelier import V, mix, smooth, suffix, tint, weights


def glove(actor, side):
    tag = suffix(side)
    hand = 'Hand'+tag
    m = actor.part('Glove'+tag, 'Leather', subd=1)
    leather = '443845' if actor.code == 'ember' else '343241'
    size = .00104 if actor.masculine else .001
    origin = V((side*actor.wrist, .842, .049))

    def at(v):
        # Local axes are dorsal, distal and radial. Positive radial points towards the thumb.
        x,h,z = v
        return origin + size*V((side*x,-h,z))

    def close_tip(row, v, joint):
        center = m.point(at(v), leather, joint)
        for i in (0,2,4,6):
            m.faces.append((row[i-1],row[i],row[i+1],center))

    # Width split into four knuckle arcs, thickness into dorsal/palmar halves.
    # The 2x2 patch on the radial edge remains open for the opposing thumb.
    cross_sections = [
        # down, little edge, index edge, middle, radius
        (-14,-27,27, 0, 18.5), (3,-28,28, 0,18), (22,-30,31,-1,18),
        (39,-32,33,-1,18), (55,-33,34,0,17), (67,-34,37.5,1,15),
        (76,-34.5,38,1.8,13), (85,-35,38,2,11),
    ]
    ix = {}
    for j, (h,lo,hi,mid,r) in enumerate(cross_sections):
        for u in range(9):
            for v in range(3):
                if v == 1 and u not in (0,8) and j not in (0,7): continue
                if (u,v,j) == (8,1,3) or (j==7 and v==1 and u%2): continue
                t = u/4-1
                z = mix(lo,hi,u/8)
                # Arc the dorsal surface across the 4th and 5th metacarpals.
                x = mid + (v-1)*r*(1-.26*t*t) - (2.6+1.6*min(1,j/3))*t*t
                if u == 8 and j in (2,3,4):
                    x -= (2.5, 4.7, 6.5)[j-2]
                    z += (1., .4, -1.2)[j-2]
                if v==0:
                    x += (2.3-4.3*max(t,0))*sin(pi*j/7)
                    # Spread the thenar eminence across the palm into the thumb saddle.
                    x -= (0,1.9,5.5,7.8,6.4,3.3,.5,0)[j] * max(0.,1.-(t-.66)**2*3.4)
                elif v==2 and j>=4:
                    crown = 2.24 if u==7 and j==6 else 3.24
                    x += (crown if u%2 else -1.35)*(.06,.5,1.,.12)[j-4]
                if j == 7:
                    x -= 1.6*(u%2==0)*(v-1)
                if v!=1 and u in (0,8): z -= t*(1.2 if j < 6 else .8)
                y = h + smooth((j-4)/3)*(-6*t*t+1.6*t + (1.6 if u%2 and j==7 else 0))
                if u==8 and 1<j<5:
                    y += (1.8,5.3,9.7)[j-2] - 1.25*(v-1)
                elif u==7 and 1<j<5:
                    y += (1.,2.5,3.6)[j-2]
                tone = .86 + v*.10
                if j in (5,6): tone *= 1.38 if u%2 else .61
                if j == 7: tone *= .67
                ix[j,u,v] = m.point(at((x,y,z)),tint(leather,tone),hand)
    for j in range(7):
        for v in (0,2):
            for u in range(8):
                m.faces.append((ix[j,u,v],ix[j,u+1,v],ix[j+1,u+1,v],ix[j+1,u,v]))
        for u in (0,8):
            if u==8 and j in (2,3): continue
            for v in (0,1):
                m.faces.append((ix[j,u,v],ix[j,u,v+1],ix[j+1,u,v+1],ix[j+1,u,v]))
    for u in range(8):
        for v in (0,1):
            m.faces.append((ix[0,u,v],ix[0,u,v+1],ix[0,u+1,v+1],ix[0,u+1,v]))

    # Ring planes rotate with the phalanges. Fingers point in slightly different
    # directions at rest and converge towards the scaphoid when flexed.
    # Position and radius are fractions of each digit's length and base radius.
    # Close rings bracket both knuckles. The pad flattens toward the nail bed.
    profile = [
        # position, radius, bend (deg), width, depth, dorsal offset (mm)
        (.119, 1.,     5,  .93,  1.11,   0.),
        (.25,   .956,  9,  .99,  1.02,   .28),
        (.392,  .927, 11, 1.,    1.,     .36),
        (.45,  1.033, 22, 1.,    1.055,  .65),
        (.503,  .897, 34,  .985,  .967,  .30),
        (.633,  .866, 38, 1.,    1.,     .08),
        (.719,  .840, 40, 1.,    1.,     .30),
        (.766,  .899, 46, 1.,    1.03,   .38),
        (.819,  .846, 53, 1.,     .965,  .22),
        (.913,  .806, 56, 1.04,   .96,   0.),
        (.971,  .698, 56, 1.04,   .86,   .6),
        (1.,    .431, 56, 1.,     .68,  1.2),
    ]
    for f,(name,length,radius,bend,spread) in enumerate([
        ('Little',57,7.18,1.215,.035),('Ring',69,8.05,1.035,.022),
        ('Middle',75,8.31,.929,.008),('Index',67,8.03,.65,.016),
    ]):
        u = f*2
        row = [ix[7,u,0],ix[7,u+1,0],ix[7,u+2,0],ix[7,u+2,1],
               ix[7,u+2,2],ix[7,u+1,2],ix[7,u,2],ix[7,u,1]]
        t=(u+1)/4-1
        q=V((2-4.2*t*t,85-6*t*t+1.6*t,-35+73*(u+1)/8))
        b1,b2,b3 = [name + str(n)+tag for n in (1,2,3)]
        knuckles = [at(q-V((0,5,0)))]
        offset = 0
        for i,(frac,scale,angle,width,depth,offset_dorsal) in enumerate(profile):
            a=radians(angle*bend)
            normal=V((cos(a),sin(a),0))
            # Splay away from the web before the fingers draw back together.
            outset=(-.022,-.012,.009,.045)[f]
            axis=V((-sin(a),cos(a),mix(outset,spread,smooth((frac-.13)/.27)))).normalized()
            lateral=normal.cross(axis)
            q += axis*((frac-offset)*length)
            offset=frac
            if i in (3,7): knuckles.append(at(q))
            joint = weights(hand,b1,smooth(frac/.29)) if i<2 else (
                weights(b1,b2,smooth((frac-.34)/.22)) if i<6 else
                weights(b2,b3,smooth((frac-.66)/.2)))
            next_row=[]
            for k in range(8):
                th = (k-3)*pi/4
                squircle = (1.14 if i in (0,3,7,10,11) else 1.08) if k%2==0 else 1
                v = q + normal*offset_dorsal + radius*scale*squircle*(
                    normal*sin(th)*depth+lateral*cos(th)*width)
                # Ease the transition onto the ulnar edge of the little finger.
                if f==0 and i==0 and k==6: v.x -= .3
                # The leather gathers on the far side of each flexion crease.
                if i in (2,3,4,6,7,8):
                    v += axis*(cos(th)*.86 - (.67 if i in (4,8) and sin(th)>0. else 0.))
                shade = (.76+.37*(1+sin(th))*.5)*(.67 if i==0 else 1)
                if i in (3,7): shade *= 1.42 if sin(th)>.25 else .72
                if i in (2,6): shade *= .78
                if i in (4,8): shade *= .71
                if k in (3,7): shade *= .54
                next_row.append(m.point(at(v),tint(leather,shade),joint))
            m.join(row,next_row)
            row=next_row
        tip = q + axis*.67 + normal*1.34
        knuckles.append(at(tip))
        close_tip(row,tip,b3)
        parent=hand
        for j,start,end in zip((b1,b2,b3),knuckles,knuckles[1:]):
            actor.bone(j,parent,start,end)
            parent=j

    # The first three rings roll out of the thenar mass. Hold the proximal
    # shaft nearly straight, then turn at the interphalangeal joint (ring 6).
    b1,b2 = 'Thumb1'+tag, 'Thumb2'+tag
    row = [ix[2,8,0],ix[2,8,1],ix[2,8,2],ix[3,8,2],
           ix[4,8,2],ix[4,8,1],ix[4,8,0],ix[3,8,0]]
    sections = [
        # dorsal, distal, radial, radius (mm), pad depth factor
        (-11.,   43.,  32.,  14.,    1.),
        (-14.1,  46.,  39.,  14.3,   1.),
        (-18.7,  51.6, 44.,  13.4,   1.),
        (-22.1,  58.2, 46.,  12.36,  1.),
        (-24.7,  65.1, 46.8, 11.09,  1.),
        (-27.1,  74.1, 47.5,  9.83,  1.),
        (-28.7,  79.9, 47.7, 10.25,  1.02),
        (-29.7,  84.8, 46.8,  9.47,   .98),
        (-30.2,  91.3, 45.2,  9.31,   .96),
        (-30.,   98.6, 43.1,  8.53,   .92),
        (-29.6, 103.3, 42.3,  7.32,   .84),
        (-29.2, 105.4, 42.,   5.21,   .68),
        (-29.,  106.,  42.,   0.,     0.),
    ]
    pts = [V(p[:3]) for p in sections]
    actor.bone(b1,hand,at(pts[0]),at(pts[6]))
    actor.bone(b2,b1,at(pts[6]),at(pts[-1]))
    normal=V((1,0,0))
    thumb_rows = [row]
    for i in range(1,len(pts)-1):
        q = pts[i]
        axis = (pts[i+1]-pts[i-1]).normalized()
        if i in (1,2,3): axis = V((0,0,1)).lerp(axis,(.34,.64,.91)[i-1]).normalized()
        normal = (normal-axis*axis.dot(normal)).normalized()
        lateral = axis.cross(normal)
        r,depth = sections[i][3:]
        joint = weights(hand,b1,smooth(i/3.5)) if i<4 else weights(b1,b2,smooth((i-4)/4))
        next_row=[]
        for k in range(8):
            th=(k-3)*pi/4
            squircle = (1.15 if i in (1,6,10,11) else 1.08) if k%2==0 else 1
            v = q+r*squircle*(normal*cos(th)+lateral*sin(th)*depth)
            if i >= 8: v += axis * (cos(th)*.61)
            tone = (.91+.21*cos(th)) * (1.38 if i==6 else .78 if i in (5,7) else 1.)
            next_row.append(m.point(at(v),tint(leather,tone),joint))
        m.join(row,next_row)
        thumb_rows.append(next_row)
        row=next_row
    close_tip(row,pts[-1],b2)
    # Relax the saddle seam while preserving the ends of the fingers and wrist.
    adjacent = [set() for p in m.verts]
    for face in m.faces:
        for i,v in enumerate(face):
            adjacent[v].update((face[i-1],face[(i+1)%4]))
    for _ in range(3):
        positions = m.verts[:]
        for i,(p,n) in enumerate(zip(positions,adjacent)):
            h = (.842-p.y)/size
            if 19 <= h <= 68 and (p.z-.049)/size>23:
                m.verts[i] = p.lerp(sum((positions[j] for j in n),V())/len(n),.36)

    # Ease the inside of the web after relaxation. These millimetre offsets
    # spread the short rows around the bend while keeping the outer silhouette.
    def ease(index, x, h, z):
        m.verts[index] += size*V((side*x,-h,z))

    for j,v,x,h,z in [
        (2,0,  0.,-1.2,-.5), (3,0,  .1, -.2,-2.),
        (4,0,  .6, -.4,-.6), (4,1,  .1,-1.4,-1.5),
        (5,0,-1.4,  .9, 0.), (5,1, -.9,  .5, .2),
    ]:
        ease(ix[j,8,v],x,h,z)
    for i,k,x,h,z in [
        (1,0, .5,-1.3,1.8), (1,6, .5,  .5,-.1), (1,7, .3, .1,-.9),
        (2,4, .2,  0., .4), (2,5, .5, -.5, .9), (2,6,-.4, .2, .6),
        (3,5, .3,  .3, .2),
    ]:
        ease(thumb_rows[i][k],x,h,z)
    return m
