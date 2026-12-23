"""One Mars landing of the Perihelion, integrated in the plane (point mass, no planet rotation, no wind). Source of the table in docs/LANDING_MEASURED.md.
python3 tools/landing_flight.py            table        python3 tools/landing_flight.py --json 0.5   every half second, for the game
Air: NASA Glenn Mars model below 50 km, colder and thinner above (guess). Ship: 80 t, 22 m shield (guess)."""
import math,sys,json
g0=9.80665;R=3389500.;GM=4.2828e13
def atm(h):
    T=(-31-.000998*h if h<7000 else -23.4-.00222*h)+273.15; T=max(T,139.)
    if h<50000: p=.699*math.exp(-.00009*h)*1000
    else: p=699*math.exp(-4.5)*math.exp(-(h-50000)/7400)   # cold upper air: smaller scale height
    rho=p/(188.9*T); return rho,p,T,math.sqrt(1.3*188.9*T)
def run(gam=-10.8,V=4500.,LD=.25,m=80e3,A=math.pi*11**2,Cd=1.55,chM=2.0,chA=3*math.pi*15**2,chCd=.6,rel=2600,aT=6.6):
    h=125000.;v=V;ga=math.radians(gam);t=0;x=0;dt=.02;ph='entry';out=[];tch=None;peak=(0,0);hs=False;m0=m
    ev=[];thr=0;Q=0
    while h>0 and t<1500:
        rho,p,T,a=atm(h);q=.5*rho*v*v;g=GM/(R+h)**2;L=0;S=0;D=0
        if ph=='entry':
            D=q*Cd*A;L=LD*D
            # lift up early, then rolled to hold a shallow path (level flight not exceeded)
            if ga>0: L*=0.0
            if v/a<chM: ph='chute';tch=t;ev.append(('CHUTE',t,h,v,math.degrees(ga),v/a,q))
        if ph=='chute':
            s=t-tch; infl=min(1,max(0,(s-.8)/.9))**2
            over=1+.35*math.exp(-((s-1.8)/.45)**2)
            D=q*chCd*chA*infl*over+(q*Cd*A*(1 if not hs else 0))+(q*1.0*41 if hs else 0)
            if s>14 and not hs: hs=True;m-=6500;ev.append(('SHIELD OFF',t,h,v,math.degrees(ga),v/a,q))
            if h<rel: ph='burn';tb=t;m-=2200;ev.append(('LINES CUT',t,h,v,math.degrees(ga),v/a,q))
        F=0;ax=None
        if ph=='burn':
            s=t-tb
            D=q*41*1.0
            vh=v*math.cos(ga);vd=-v*math.sin(ga)
            if s>1.2:
                def VT(h): return math.sqrt(14.**2+2*aT*(h-120)) if h>120 else 3.5+(14-3.5)*(h-40)/80 if h>40 else 1.6+(3.5-1.6)*(h-8)/32 if h>8 else 1.0+.6*max(h,0)/8
                vt=VT(h);dv=(VT(h+1)-VT(max(h-1,0)))/(2 if h>1 else h+1)
                acc=g+vt*dv+1.2*(vd-vt); acc=min(max(acc,.6*g),1.2e6/m); acc*=min(1,(s-1.2)/1.0)
                tgo=max(2*(h-60)/max(vd,14),3) if h>120 else 6; ah=min(6.5,1.7*vh/tgo)*min(1,(s-1.2)/1.0); F=m*math.hypot(acc,ah)
                vd+=(g-acc)*dt-(D/m)*(vd/v)*dt; vh-=ah*dt; m-=F/(360*g0)*dt
            else: vd+=g*dt
            tilt=math.degrees(math.atan2(ah,acc)) if s>1.2 else 0;v=math.hypot(vh,vd);ga=-math.atan2(vd,max(vh,1e-9));felt=F/m/g0+ (D/m/g0)
        else:
            felt=math.hypot(D,L)/m/g0
            v+=(-D/m-g*math.sin(ga))*dt; ga+=(L/m/v-(g/v-v/(R+h))*math.cos(ga))*dt
        h+=v*math.sin(ga)*dt;x+=v*math.cos(ga)*dt*R/(R+h);t+=dt
        qd=1.9e-4*math.sqrt(rho/9.)*v**3; Tw=(qd/(.85*5.67e-8))**.25
        out.append((t,h,v,math.degrees(ga),felt,v/a,q,qd/1e4,Tw,ph,F,m,x,vd if ph=='burn' else -v*math.sin(ga),tilt if ph=='burn' else 0))
    return out,ev
if __name__=='__main__':
    o,ev=run();xe=o[-1][12];K=('t','height','speed','angle','felt','mach','q','heat','wall','phase','thrust','mass','toGo','sink','tilt')
    get=lambda r:dict(zip(K,[round(r[0],2),round(r[1],1),round(r[2],1),round(r[3],1),round(r[4],2),round(r[5],2),round(r[6]),round(r[7],2),round(r[8]*3**.25-273),r[9],round(r[10]/1e3),round(r[11]/1e3,1),round(xe-r[12]),round(r[13],1),round(r[14])]))
    if '--json' in sys.argv: st=float(sys.argv[-1]);print(json.dumps([get(o[i]) for i in range(0,len(o),round(st/.02))]))
    else:
        for e in ev: print('%-11s t %.1f s, %.0f m, %.0f m/s, %.0f deg, Mach %.2f, %.0f Pa'%e)
        for t in (0,45,60,62,76,90,104,111,118,133.5,150,165,195,240,300,360,420,448,450.2,452.2,453,455,460,464.3,467,470,480,489.3,490.5,492,495,500,505,510,515,518.5,521.2,525.5,528.6,532.4,537.4,540.7,o[-1][0]): print(*('%s %s'%kv for kv in get(o[min(int(t/.02+.5),len(o)-1)]).items() if kv[0] not in('q','heat')),sep=' | ')
