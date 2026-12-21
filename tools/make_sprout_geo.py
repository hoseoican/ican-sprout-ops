import json,math
from shapely.geometry import shape,mapping
from shapely.ops import unary_union
d=json.load(open('skorea_municipalities_geo_simple.json'))
PROV={'11':'서울·인천','23':'서울·인천','31':'경기','33':'충북·세종·대전','34':'충남','25':'충북·세종·대전','29':'충북·세종·대전'}
WHOLE={'11':'서울','23':'인천','25':'대전','29':'세종'}
groups={}
for f in d['features']:
    c=f['properties']['code']; p=c[:2]
    if p not in PROV: continue
    nm=f['properties']['name']
    if nm=='옹진군': continue
    if p in WHOLE: key=WHOLE[p]
    else:
        import re
        m=re.match(r'^(.+?시)(.+[구])$',nm)
        key=(m.group(1) if m else nm)
        if key=='청원군': key='청주시'
        key=re.sub(r'(시|군)$','',key)
    groups.setdefault((key,PROV[p]),[]).append(shape(f['geometry']).buffer(0))
regs={k:unary_union(v) for k,v in groups.items()}
allg=unary_union(list(regs.values()))
minx,miny,maxx,maxy=allg.bounds
k=math.cos(math.radians((miny+maxy)/2))
W=600; sx=W/((maxx-minx)*k); H=round((maxy-miny)*sx,1)
def P(x,y): return ((x-minx)*k*sx,(maxy-y)*sx)
def path(g,tol):
    g=g.simplify(tol,preserve_topology=True)
    out=[]
    polys=[g] if g.geom_type=='Polygon' else list(g.geoms)
    for pg in polys:
        if pg.area*(k*sx)*(sx)<2: continue
        for ring in [pg.exterior]:
            pts=[P(*c) for c in ring.coords]
            out.append('M'+'L'.join(f'{a:.1f},{b:.1f}' for a,b in pts[:-1])+'Z')
    return ''.join(out)
R=[]
for (nm,pv),g in sorted(regs.items(),key=lambda x:x[0][1]):
    c=g.representative_point() if nm not in('서울','인천') else g.centroid
    cx,cy=P(c.x,c.y)
    R.append({'name':nm,'prov':pv,'d':path(g,0.004),'cx':round(cx,1),'cy':round(cy,1)})
PV={}
for pv in set(PROV.values()):
    PV[pv]=path(unary_union([g for (n,p),g in regs.items() if p==pv]),0.006)
out={'W':W,'H':H,'regions':R,'prov':PV}
s=json.dumps(out,ensure_ascii=False,separators=(',',':'))
open('sprout_geo.json','w').write(s)
print(len(R),H,len(s)); print(sorted(r['name'] for r in R))
