"""Reconcile geographically referenced SitRep tables and generate local map data."""
from pathlib import Path
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from statistics import median
import csv, json, hashlib, re, unicodedata
import fitz

ROOT = Path.cwd()
DATA = ROOT/'data'
def key(s):
    return re.sub('[^a-z0-9]', '', unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower())
ALIAS_SOURCE = 'https://github.com/INRB-UMIE/BDBV2026-Data/blob/51440a926cf54f9030d53d4be39ca8b16dfd9d6d/data/aliases.csv'
ALIASES = {('ituri', 'gethy'): 'gety'}

def report_date(source):
    stamp = re.search(r'(\d{2}/\d{2}/\d{4})$', source['date_title'])
    return datetime.strptime(stamp[1], '%d/%m/%Y').date()

def recent_count(group, start, end):
    """Count reports across the window, allowing a directly evidenced first report."""
    days = [date.fromisoformat(row['date']) for row in group]
    first = group[0]
    continuous = days == [days[0] + timedelta(days=n) for n in range((end-days[0]).days+1)]
    debut = first['daily'] is not None and 0 < first['daily'] == first['cumulative']
    if continuous and (days[0] == start or debut):
        return sum(row['daily'] or 0 for row in group)
    return None

def extract(path, provinces):
    out=[]
    started=False
    province=''
    with fitz.open(path) as doc:
        for i in range(1,len(doc)):
            page=doc[i]
            words=page.get_text('words')
            top=0
            if not started:
                captions=page.search_for('Tableau 2.')
                if not captions: continue
                top=captions[0].y1
                started=True
            anchors=[w for w in words if w[1]>top and re.fullmatch(r'(?:\d+[,.]\d+%|\d+%|NA)',w[4])]
            lines=[]
            for a in sorted(anchors,key=lambda w:w[1]):
                mid=(a[1]+a[3])/2
                row=sorted((w for w in words if abs((w[1]+w[3])/2-mid)<3.2),key=lambda w:w[0])
                left=[w[4] for w in row if w[2]<=a[0]+1]
                right=[w for w in row if w[0]>=a[2]-1 and w!=a]
                label=' '.join(left)
                # INSP may attach a footnote to the deaths column (e.g. 2**).
                # The confirmed case count is the preceding numeric column.
                m=re.fullmatch(r'(.+?)\s+(\d+)\s+(\d+)\**',label)
                if not m and re.fullmatch(r'\d+\s+\d+',label):
                    nearby={w[4] for w in words if w[2]<row[0][0]+2 and abs((w[1]+w[3])/2-mid)<10}
                    for first,second,full in [('Boma','Mangbetu','Boma Mangbetu'),('Makiso-','Kisangani','Makiso-Kisangani'),('Wanie-','Rukula','Wanie-Rukula')]:
                        if {first,second} <= nearby:
                            m=re.fullmatch(r'(.+?)\s+(\d+)\s+(\d+)', full+' '+label)
                            break
                if not m: continue
                lines.append((m[1],int(m[2]),right))
                if key(m[1])=='total': break
            centers=[(r[0][0]+r[0][2])/2 for name,_,r in lines if (key(name) in provinces or key(name)=='total') and len(r)>=4]
            if not centers:
                if lines: raise ValueError((path,i,'daily column unidentified'))
                continue
            center=median(centers)
            for name,total,right in lines:
                vals=[w[4] for w in right if abs((w[0]+w[2])/2-center)<15]
                if len(vals)>1: raise ValueError((name,vals))
                daily=int(vals[0]) if vals else None
                norm=key(name)
                role='zone'
                if norm in provinces and norm!=key(province):
                    role='province'
                    province=name
                elif norm=='total':role='national'
                elif norm=='aventiler':role='unallocated'
                out.append(dict(province=province,zone=name,role=role,cumulative=total,daily=daily,page=i+1))
                if role=='national':return out
    raise ValueError((path,'missing national total'))

def write_csv(name, rows):
    with (DATA/name).open('w',newline='',encoding='utf-8') as f:
        writer=csv.DictWriter(f, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def verify(rows, path):
    groups={key(r['province']):r for r in rows if r['role']=='province'}
    zones=[r for r in rows if r['role']=='zone']
    assert len({(key(r['province']),key(r['zone'])) for r in zones})==len(zones)
    for field in ('cumulative','daily'):
        for name,province in groups.items():
            subtotal=sum(r[field] or 0 for r in rows if key(r['province'])==name and r['role'] in ('zone','unallocated'))
            assert subtotal==province[field], (path,name,field,subtotal,province[field])
        assert sum(r[field] for r in groups.values())==rows[-1][field]
    with fitz.open(path) as doc:
        table1=doc[1].get_text(sort=True).split('Tableau 2.')[0]
        reported=next(l.strip() for l in table1.splitlines() if l.strip().startswith('Total') and '%' in l)
        amounts=re.split(r'\s{2,}',reported)
        assert [int(n.replace(' ','')) for n in amounts[1:3]]==[rows[-1]['daily'],rows[-1]['cumulative']], (path,reported)
        totals={}
        for line in table1.splitlines():
            cols=re.split(r'\s{2,}',line.strip())
            if len(cols)>=4 and '%' in line and key(cols[0])!='total' and cols[1].isdigit():
                totals[key(cols[0])]=(int(cols[1]),int(cols[2].replace(' ','')))
        assert totals=={name:(r['daily'],r['cumulative']) for name,r in groups.items()}, (path,totals,groups.keys())
    return zones

def main():
    if not __debug__:
        raise RuntimeError('Run without -O so the reconciliation checks are active.')
    sources=json.loads((DATA/'sources.json').read_text())
    features=json.loads((DATA/'zones.geojson').read_text())['features']
    index=defaultdict(list)
    for f in features:
        p=f['properties']
        index[key(p['province']),key(p['zonesante'])].append(p['zs_uid'])
    provinces={key(f['properties']['province']) for f in features}
    reports={}
    observations=[]
    checks=[]
    series=defaultdict(list)
    for source in sorted(sources,key=report_date):
        number=source['number']
        path=ROOT/'inputs'/source['file']
        assert digest(path)==source['sha256']
        if number in reports:
            assert reports[number]==source['sha256']
            continue
        reports[number]=source['sha256']
        day=report_date(source)
        assert day.strftime('%d/%m/%Y') in source['date_title']
        rows=extract(path,provinces)
        zones=verify(rows,path)
        assert all(not (r['daily'] or r['cumulative']) for r in rows if r['role']=='unallocated')
        checks.append(dict(date=day.isoformat(),sitrep=number,zones=len(zones),daily=rows[-1]['daily'],cumulative=rows[-1]['cumulative']))
        for r in zones:
            name=(key(r['province']),key(r['zone']))
            canonical=(name[0], ALIASES.get(name,name[1]))
            matches=index[canonical]
            assert len(matches)<=1
            q=dict(date=day.isoformat(),sitrep=number,page=r['page'],province=r['province'],zone=r['zone'],zs_uid=next(iter(matches),''),
                   cumulative=r['cumulative'],daily=r['daily'],daily_cell='blank_reconciled' if r['daily'] is None else 'reported')
            observations.append(q)
            series[canonical].append(q)
    end=date.fromisoformat(checks[-1]['date'])
    start=end-timedelta(days=20)
    expected=[(start+timedelta(days=i)).isoformat() for i in range(21)]
    if [row['date'] for row in checks]!=expected:
        raise ValueError('A complete national 21-day series is required; check missing or duplicate report dates')
    summary=[]
    for group in series.values():
        last=group[-1]
        assert last['date']==end.isoformat(), 'Zone absent from final report; reconcile before updating'
        observed=sum(q['daily'] or 0 for q in group)
        summary.append(dict(province=last['province'],zone=last['zone'],zs_uid=last['zs_uid'],cumulative=last['cumulative'],recent=recent_count(group,start,end),
                            days=len(group),reported_in_available_days=observed))
    assert sum(r['reported_in_available_days'] for r in summary)==sum(c['daily'] for c in checks)
    assert sum(r['cumulative'] for r in summary)==checks[-1]['cumulative']
    write_csv('observations.csv',observations)
    write_csv('checks.csv',checks)
    write_csv('summary.csv',summary)

    from shapely.geometry import shape
    labels=[]
    for feature in features:
        prop=feature['properties']
        if (prop['province'],prop['zonesante']) in {('Ituri','Bunia'),('Nord-Kivu','Beni'),('Nord-Kivu','Goma')}:
            anchor=shape(feature['geometry']).representative_point()
            labels.append(dict(name=prop['zonesante'],point=[anchor.x,anchor.y]))
    assert len(labels)==3
    active_ids={r['zs_uid'] for r in summary if r['reported_in_available_days'] and r['zs_uid']}
    bounds=[shape(f['geometry']).bounds for f in features if f['properties']['zs_uid'] in active_ids]
    focus=None
    if bounds:
        west=min(b[0] for b in bounds); east=max(b[2] for b in bounds)
        south=min(b[1] for b in bounds); north=max(b[3] for b in bounds)
        focus=[west,south,east,north]
    payload=dict(start=start.isoformat(),end=end.isoformat(),days=len(checks),firstReport=checks[0]['sitrep'],
                 lastReport=checks[-1]['sitrep'],source=next(s['page'] for s in sources if s['number']==checks[-1]['sitrep']),
                 focus=focus,labels=labels,zones=summary)
    (DATA/'map.json').write_text(json.dumps(payload,separators=(',',':'),ensure_ascii=False))
    (DATA/'labels.json').write_text(json.dumps(labels,indent=2))
    metadata=json.loads((Path(__file__).with_name('dataset.json')).read_text())
    metadata.update(temporalCoverage=f'{start}/{end}',
                    citation=f"INSP/COUSP SitReps {checks[0]['sitrep']}–{checks[-1]['sitrep']}, table 2; GRID3 COD Health Zones v9.0.",
                    isBasedOn=['sources.json','https://doi.org/10.7916/06qw-9y10',ALIAS_SOURCE])
    metadata['hasPart'] = [
        {'@type': 'MediaObject', 'contentUrl': 'method/' + name,
         'sha256': digest(Path(__file__).with_name(name))}
        for name in ('fetch.py', 'build.py', 'dataset.json', 'requirements.txt')
    ]
    kinds={'.csv':'text/csv','.geojson':'application/geo+json','.json':'application/json'}
    metadata['distribution']=[{'@type':'DataDownload','contentUrl':p.name,'encodingFormat':kinds[p.suffix],'sha256':digest(p)}
                              for p in sorted(DATA.iterdir()) if p.is_file() and p.suffix in kinds and p.name!='metadata.json']
    # Identify same-day revisions to the inputs, outputs or processing method.
    hashes = [item['sha256'] for item in metadata['distribution'] + metadata['hasPart']]
    revision = hashlib.sha256(''.join(sorted(hashes)).encode('ascii')).hexdigest()
    metadata['version'] = f'{end}.{revision[:16]}'
    (DATA/'metadata.json').write_text(json.dumps(metadata,indent=2,ensure_ascii=False))
    print(len(checks),'days,',len(observations),'zone-days;',sum(c['daily'] for c in checks),'new confirmed cases; partial or unmatched:',[r for r in summary if not r['zs_uid'] or r['recent'] is None])
if __name__=='__main__':
    main()
