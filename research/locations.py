"""Rebuild rounded locations. The city publishes a changing directory."""
from urllib.request import urlopen
from pathlib import Path
import sys,json
url='https://data.seattle.gov/resource/kkzf-ntnu.json?$limit=5000'
rows=json.loads(Path(sys.argv[1]).read_bytes() if len(sys.argv)>1 else urlopen(url,timeout=25).read())
pairs=sorted({(round(float(x['latitude']),4),round(float(x['longitude']),4)) for x in rows if x.get('food_resource_type','').startswith('Food Bank') and x.get('operational_status')=='Open' and 'Seattle,' in x.get('address','') and x.get('latitude') and x.get('longitude')})
path=Path(__file__).with_name('seattle.json')
if path.exists() and json.loads(path.read_text())!=[list(x) for x in pairs]:
    raise SystemExit('Directory changed. Preserving the original replay. Review the new data separately.')
path.write_text(json.dumps(pairs,indent=1))
print(len(rows),'directory records,',len(pairs),'matched unique places')
