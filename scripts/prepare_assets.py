"""Build private game atlases from the previously verified FIFA demo extraction.
No new silhouettes or pixels. Uniform palette substitutions are explicitly derived.
"""
from pathlib import Path
import base64,json,hashlib,shutil
from PIL import Image,ImageDraw

root=Path(__file__).resolve().parents[1]
source=root.parent/'fifa-sprites'
data=json.loads((source/'preview/data.js').read_text(encoding='utf-8').removeprefix('window.FIFA_ASSETS = ').strip().removesuffix(';'))
out=root/'assets';out.mkdir(parents=True,exist_ok=True)
pal=data['palettes']['default_rgb8']
kits={k['id']:k['rgb8'] for k in data['palettes']['kits']}
br=[c[:] for c in kits['!A4B']]
# Same source color-index masks, adapted shading to 1994-inspired uniforms.
for i,c in {7:[247,216,48],8:[198,162,24],15:[170,135,20],16:[222,184,32],17:[239,204,40],18:[142,109,16],9:[24,69,146],19:[36,93,174],20:[16,48,105],11:[20,89,48]}.items():br[i]=c
ar=[c[:] for c in kits['!A2W']]
for i,c in {7:[236,239,234],8:[149,199,221],15:[84,153,191],16:[169,210,228],17:[250,249,242],18:[60,119,158],9:[25,28,34],19:[48,54,65],20:[12,16,22],11:[70,140,177]}.items():ar[i]=c
frames=[f for f in data['frames'].values() if f['id'].startswith('SHAPES_')]
meta={};atlases=[]
for team,kit in enumerate([br,ar]):
 atlas=Image.new('RGBA',(1024,2048));x=y=row=0
 for f in frames:
  w,h=f['width'],f['height']
  if x+w+2>1024:x=0;y+=row+2;row=0
  if y+h>2048:raise ValueError('Atlas overflow')
  colors=[c[:] for c in pal];colors[128:153]=kit
  idx=base64.b64decode(f['indices']);mask=base64.b64decode(f['mask'])
  rgba=bytes(v for i,m in zip(idx,mask) for v in (*colors[i],255 if m else 0))
  im=Image.frombytes('RGBA',(w,h),rgba);atlas.paste(im,(x,y))
  if team==0:meta[f['id']]={k:f[k] for k in ['id','width','height','anchor','offset','end','record_sha256']};meta[f['id']]['rect']=[x,y,w,h]
  x+=w+2;row=max(row,h)
 atlas=atlas.crop((0,0,1024,y+row));atlas.save(out/f'team-{team}.png');atlases.append(atlas)
# FIELD.PCX includes packed letter/resource bands in the stands. The playing
# surface and boards remain byte-for-pixel identical; rebuild ONLY the outer
# stands with actual extracted CROWD sprites rather than showing those bands.
field=Image.open(source/'extracted/environment/field.png').convert('RGB')
stands=Image.new('RGB',field.size,(78,83,67));sd=ImageDraw.Draw(stands)
for yy in range(0,528,16):
 sd.rectangle((0,yy,2008,yy+2),fill=(106,108,90))
 for xx in range(-12,2008,17):
  index=((xx//17)*13+(yy//16)*7)%200
  spectator=Image.open(source/f'extracted/environment/crowd/CROWD_{index:04}.png').convert('RGBA')
  stands.paste(spectator,(xx+(yy//16%2)*8,yy),spectator)
mask=Image.new('L',field.size);md=ImageDraw.Draw(mask)
md.polygon([(0,0),(2008,0),(2008,171),(1256,-17),(0,285)],fill=255)
md.polygon([(0,387),(761,544),(2008,258),(2008,528),(0,528)],fill=255)
field.paste(stands,(0,0),mask);field.save(out/'field.png')
assetdata={'frames':meta,'source_sha256':data['manifest']['source_sha256'],'animations':data['animations'],'uniforms':{'Brazil':br,'Argentina':ar},'stadium':'Unmodified FIELD.PCX pitch and boards; outer packed-resource bands replaced by extracted CROWD sprites. Original source retained in fifa-sprites.','warning':'Original indexed pixels and masks; derived uniform colors. Motion groupings and timings visually selected, not original engine tables.'}
(out/'sprites.js').write_text('window.MATCH_ASSETS='+json.dumps(assetdata,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
selected=list(range(249,369))+list(range(627,642))+list(range(1155,1180))+list(range(1473,1479))
sheet=Image.new('RGB',(1000,((len(selected)+11)//12)*100),(36,80,42));d=ImageDraw.Draw(sheet)
for j,i in enumerate(selected):
 f=meta[f'SHAPES_{i:04}'];x,y,w,h=f['rect'];im=atlases[0].crop((x,y,x+w,y+h));scale=2 if w<50 else 1
 im=im.resize((w*scale,h*scale),Image.Resampling.NEAREST);px=j%12*83;py=j//12*100
 sheet.paste(im,(px,py+16),im);d.text((px,py),str(i),fill='white')
work=root.parents[1]/'work';work.mkdir(exist_ok=True);sheet.save(work/'game-action-review.png')
print(json.dumps({'original_frames':len(frames),'atlas_size':[a.size for a in atlases],'source_sha256':assetdata['source_sha256']}))
