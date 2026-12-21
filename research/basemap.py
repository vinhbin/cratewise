"""Extract simplified Seattle context from county TIGER/Line. Requires pyshp and shapely."""
import shapefile
from shapely.geometry import shape,box
from pathlib import Path
from urllib.request import urlretrieve
import json
bbox=(-122.435,47.48,-122.225,47.74)
area=box(*bbox)
layers={'water':[],'streets':[],'major':[]}
def point(x,y):
 return [round((x+122.435)*100000),round((47.74-y)*100000)]
def collect(layer,geom):
 if geom.is_empty:return
 if hasattr(geom,'geoms'):
  for g in geom.geoms: collect(layer,g)
 elif geom.geom_type=='Polygon':
  if geom.area>0.0000003:
   layers[layer].append([point(x,y) for x,y in geom.exterior.coords])
 elif geom.geom_type=='LineString':
  layers[layer].append([point(x,y) for x,y in geom.coords])
for kind in ['areawater','roads']:
 file='tl_2024_53033_'+kind+'.zip'
 p=Path('.reference')/file
 p.parent.mkdir(exist_ok=True)
 if not p.exists():urlretrieve('https://www2.census.gov/geo/tiger/TIGER2024/'+kind.upper()+'/'+file,p)
 for rec in shapefile.Reader(str(p)).iterShapeRecords(bbox=bbox):
  layer='water'
  if kind=='roads':
   if rec.record.MTFCC not in ('S1100','S1200','S1400'):continue
   layer='streets' if rec.record.MTFCC=='S1400' else 'major'
  geom=shape(rec.shape.__geo_interface__)
  if not geom.is_valid:geom=geom.buffer(0)
  collect(layer,geom.intersection(area).simplify(.00010))
out={k:''.join('M'+' '.join(str(x)+','+str(y) for x,y in points)+('Z' if k=='water' else '') for points in data) for k,data in layers.items()}
Path('public/seattle.json').write_text(json.dumps(out))
print({k:len(v) for k,v in out.items()})
