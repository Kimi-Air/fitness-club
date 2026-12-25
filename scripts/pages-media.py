"""Create web copies from local full-resolution masters and verify the original AAC streams."""
from pathlib import Path
import concurrent.futures as futures
import hashlib, json, os, subprocess
os.chdir(Path(__file__).resolve().parents[1])
inputs = Path('视频教学')
out = Path('web-videos')
out.mkdir(exist_ok=True)
cache = Path('tmp/pages')
cache.mkdir(exist_ok=True,parents=True)
rows = json.loads((inputs/'视频索引.json').read_text())
assert len(rows) == len(set(r['id'] for r in rows)) == 256

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def prepare(r):
    id = r['id']
    src = inputs/r['file']
    target = out/(id+'.mp4')
    stage = cache/(id+'.partial.mp4')
    mark = cache/(id+'.json')
    assert sha(src)==r['sha256'],id
    if target.exists() and mark.exists():
        info=json.loads(mark.read_text())
        if info['source']==r['sha256'] and info['sha256']==sha(target):
            return info
    subprocess.run(['ffmpeg','-nostdin','-y','-v','error','-xerror','-threads','3','-i',src,
        '-map','0:v:0','-map','0:a:0','-map_metadata','-1','-c:v','libx264','-preset','veryfast',
        '-crf','21','-threads','4','-pix_fmt','yuv420p','-g','60','-maxrate','2900k','-bufsize','3700k',
        '-c:a','copy','-metadata:s:a:0','language=zho','-movflags','+faststart',stage],check=True)
    v,a=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',stage]))['streams']
    assert (v['codec_name'],v['width'],v['height'],v['nb_frames'],v['r_frame_rate'])==('h264',1080,1920,'300','30/1'),id
    assert a['codec_name']=='aac' and all(abs(float(t['duration'])-10)<.01 for t in [a,v]),id
    audio=subprocess.check_output(['ffmpeg','-v','error','-nostdin','-i',stage,'-vn','-c:a','copy','-f','adts','-'])
    assert hashlib.sha256(audio).hexdigest()==r['audioSHA256'],id
    info=dict(id=id,source=r['sha256'],sha256=sha(stage),size=stage.stat().st_size)
    stage.replace(target)
    mark.write_text(json.dumps(info))
    return info

with futures.ThreadPoolExecutor(max_workers=2) as pool:
    records=[]
    for i,info in enumerate(pool.map(prepare,rows),1):
        records.append(info)
        if i%8==0 or i==1: print(i,info['id'],sum(x['size'] for x in records),flush=True)
assert len({x['sha256'] for x in records})==256
(cache/'web-manifest.json').write_text(json.dumps(records,indent=2))
