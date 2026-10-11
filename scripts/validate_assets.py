"""Check every atlas crop against original indexed pixels and declared kit palette."""
from pathlib import Path
import base64,json,hashlib
from PIL import Image,ImageDraw,ImageChops
root=Path(__file__).resolve().parents[1];source=root.parent/'fifa-sprites'
raw=json.loads((source/'preview/data.js').read_text(encoding='utf-8').removeprefix('window.FIFA_ASSETS = ').strip().removesuffix(';'))
game=json.loads((root/'assets/sprites.js').read_text(encoding='utf-8').removeprefix('window.MATCH_ASSETS=').strip().removesuffix(';'))
errors=[];checked=0
for t,kit in enumerate(game['uniforms'].values()):
 atlas=Image.open(root/f'assets/team-{t}.png');atlas.verify();atlas=Image.open(root/f'assets/team-{t}.png').convert('RGBA')
 colors=[c[:] for c in raw['palettes']['default_rgb8']];colors[128:153]=kit
 for name,f in game['frames'].items():
  orig=raw['frames'][name];x,y,w,h=f['rect'];im=atlas.crop((x,y,x+w,y+h))
  idx=base64.b64decode(orig['indices']);mask=base64.b64decode(orig['mask'])
  rgba=bytes(v for i,m in zip(idx,mask) for v in (*colors[i],255 if m else 0))
  if im.tobytes()!=rgba:errors.append(name+f' team {t}: pixel mismatch')
  if f['anchor']!=orig['anchor'] or f['record_sha256']!=orig['record_sha256']:errors.append(name+': provenance mismatch')
  checked+=1
original=Image.open(source/'extracted/environment/field.png').convert('RGB');field=Image.open(root/'assets/field.png').convert('RGB')
mask=Image.new('L',field.size);ImageDraw.Draw(mask).polygon([(44,330),(1254,28),(1962,204),(755,503)],fill=255)
diff=ImageChops.difference(original,field);masked=Image.new('RGB',field.size);masked.paste(diff,(0,0),mask)
if masked.getbbox():errors.append('Playing field pixels were changed')
result={'ok':not errors,'atlas_crops_pixel_exact':checked,'source_records':len(game['frames']),'source_sha256':game['source_sha256'],'pitch_pixels_unchanged':not bool(masked.getbbox()),'native_engine_animation_tables_verified':False,'kit_palette_adapted':True,'publicly_hosted':False,'files':{str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/'assets').glob('*')},'errors':errors}
(root/'VALIDACAO-ASSETS.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps(result,indent=2));raise SystemExit(bool(errors))
