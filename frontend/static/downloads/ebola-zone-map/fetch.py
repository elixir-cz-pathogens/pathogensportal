"""Resolve the 21 dated INSP reports and download the versioned GRID3 geometry."""
from pathlib import Path
import argparse
from datetime import date, timedelta
import base64, hashlib, json, re
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import unquote
import requests

ROOT = Path.cwd()
CACHE = ROOT / 'inputs'
DATA = ROOT / 'data'
GRID = 'https://services3.arcgis.com/BU6Aadhn6tbBEdyk/ArcGIS/rest/services/GRID3_COD_health_zones_v9_0/FeatureServer/0'
API = 'https://insp.cd/wp-json/wp/v2'
def get(url, **params):
    response = requests.get(url, params=params, timeout=60)
    response.raise_for_status()
    return response

def collect(item):
    post = get(f"{API}/posts/{item['id']}").json()
    html = post['content']['rendered']
    encoded = re.search(r'pdfemb-data=([^"&]+)', html)
    if not encoded:
        raise ValueError(item)
    url = json.loads(base64.b64decode(unquote(encoded[1])+'==='))['url']
    content = get(url).content
    assert content.startswith(b'%PDF')
    number = int(re.search(r'N°\s*(\d+)', item['title'])[1])
    path = CACHE / f"{number}-{item['id']}.pdf"
    path.write_bytes(content)
    return dict(number=number, post=item['id'], date_title=item['title'], page=item['url'], pdf=url,
                modified=post['modified_gmt'], file=path.name, sha256=hashlib.sha256(content).hexdigest())

def main():
    if not __debug__:
        raise RuntimeError('Run without -O so the input checks are active.')
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('--end',type=date.fromisoformat,required=True,help='Last report date, YYYY-MM-DD')
    end=args.parse_args().end
    if CACHE.exists() or DATA.exists():
        raise ValueError('Run in a fresh working directory; existing evidence is preserved.')
    CACHE.mkdir()
    DATA.mkdir()
    days=[end-timedelta(days=i) for i in reversed(range(21))]
    def search(day):
        stamp=day.strftime('%d/%m/%Y')
        hits=get(f'{API}/search',search=stamp,per_page=100).json()
        matches=[i for i in hits if 'sitrep' in i['title'].lower() and i['title'].endswith(stamp)]
        if not matches:
            raise ValueError(f'No INSP report found for {stamp}; retain the previous snapshot')
        return matches
    with ThreadPoolExecutor(max_workers=5) as pool:
        items=[i for matches in pool.map(search,days) for i in matches]
        reports=list(pool.map(collect,items))
    (DATA/'sources.json').write_text(json.dumps(sorted(reports,key=lambda r:(r['number'],r['post'])),indent=2,ensure_ascii=False))
    fetch_geometry()

def fetch_geometry():
    response = get(GRID+'/query',where='1=1',outFields='province,zonesante,zs_uid,grid3id',returnGeometry='true',
                   outSR=4326,maxAllowableOffset=0.005,geometryPrecision=4,resultRecordCount=2000,f='geojson')
    raw=response.content
    (CACHE/'grid3-v9-response.geojson').write_bytes(raw)
    geometry=response.json()
    assert len(geometry['features']) == get(GRID+'/query',where='1=1',returnCountOnly='true',f='json').json()['count']
    from shapely import make_valid
    from shapely.geometry import shape, mapping, MultiPolygon
    identities=set()
    repaired=[]
    for feature in geometry['features']:
        uid=feature['properties']['zs_uid']
        assert uid and uid not in identities
        identities.add(uid)
        g=shape(feature['geometry'])
        if not g.is_valid:
            g=make_valid(g)
            if g.geom_type=='GeometryCollection':
                parts=[]
                for part in g.geoms:
                    if part.geom_type=='Polygon': parts.append(part)
                    if part.geom_type=='MultiPolygon': parts.extend(part.geoms)
                g=MultiPolygon(parts)
            assert g.geom_type in ('Polygon','MultiPolygon') and not g.is_empty and g.is_valid
            feature['geometry']=mapping(g)
            repaired.append(uid)
    (DATA/'geometry-source.json').write_text(json.dumps(dict(url=response.url,sha256=hashlib.sha256(raw).hexdigest(),
        source='https://doi.org/10.7916/06qw-9y10',license='CC BY 4.0', repaired_zs_uid=repaired,
        processing='WGS84; ArcGIS generalization 0.005 degrees, 4 decimal places; make_valid for invalid shapes, polygonal components retained.'),indent=2))
    (DATA/'zones.geojson').write_text(json.dumps(geometry,separators=(',',':'),ensure_ascii=False))
if __name__ == '__main__':
    main()
