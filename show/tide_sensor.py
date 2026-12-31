"""Local, memory-only shadow tracking using live planar calibration."""
import os, itertools, json, time, sys
from urllib.request import Request,urlopen
import numpy as np
import cv2

anchors=np.float32([[124,300],[839,314],[525,592],[767,660],[1100,612],[520,194],[342,360]])
def locate(frame,detail=False):
    # Match the asymmetric seven-dot constellation, ignoring reflections.
    _,_,stats,centres=cv2.connectedComponentsWithStats(np.uint8(frame>max(70,frame.max()*.58)))
    candidates=[p for (_,_,w,h,n),p in zip(stats[1:],centres[1:]) if 5<=n<=240 and .4<w/h<2.4]
    if len(candidates)<6:return None
    p=np.float32(candidates[:14])
    best=None
    for ref in [anchors]:
        for i,j in itertools.permutations(range(len(p)),2):
            a=p[j]-p[i]
            if abs(a[0])<75 or abs(a[1])>30: continue
            for k in range(len(p)):
                if abs(p[k,1]-p[i,1])<30:continue
                m=cv2.getAffineTransform(ref[[0,1,4]],p[[i,j,k]])
                if np.linalg.det(m[:,:2])<=0:continue
                guess=cv2.transform(ref[None],m)[0]
                d=np.linalg.norm(guess[:,None]-p,axis=2)
                err=d.min(1)
                if (err<10).sum()<6 or max(err[[0,1,5,6]])>10:continue
                cost=np.minimum(12,err).sum()
                if best is None or cost<best[0]:best=(cost,p[d.argmin(1)],err<10)
    if best is None:return None
    _,pts,keep=best
    h=cv2.findHomography(pts[keep],anchors[keep],0)[0]
    return (h,pts,keep) if detail else h

def detect(frame,base):
    # Only projected light can reveal a shadow. Ignore dim wall/exposure noise.
    mask=base>72
    if mask.sum()<65:return None
    scale=np.median(frame[mask]/base[mask])
    if scale<.16 or scale>2.8:return None
    target=base*min(scale,1.2)
    diff=np.uint8(mask & (frame<target*.37))
    if diff.sum()>.26*mask.sum():return None
    diff=cv2.morphologyEx(diff,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
    choices=[]
    for c in cv2.findContours(diff,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)[0]:
        area=cv2.contourArea(c)
        if not 6<area<2900:continue
        x,y,w,h=cv2.boundingRect(c)
        if max(w,h)<5:continue
        patch=np.zeros((h+2,w+2),'uint8')
        cv2.drawContours(patch,[c-[x-1,y-1]],-1,1,-1)
        dist=cv2.distanceTransform(patch,cv2.DIST_L2,3)
        cy,cx=np.argwhere(dist>=dist.max()*.9).mean(0)
        if dist.max()<1.35:continue
        center=np.array([x+cx-1,y+cy-1])
        contour=cv2.approxPolyDP(c,1.1,True)[:,0,:]
        scores=np.linalg.norm(contour-center,axis=1)+.36*(center[1]-contour[:,1])
        tip=contour[np.argmax(scores)]
        choices.append((area,tip,contour))
    if not choices:return None
    _,tip,c=max(choices,key=lambda item:item[0])
    return (*tip,c)

def flower_contact(frame,base,pts):
    # Compare the two bright flower cores to compensate for phone exposure.
    crops=[]
    for x,y in np.rint(pts[:2]).astype(int):
        if not (12<=x<308 and 12<=y<168):return None
        region=np.s_[y-12:y+13,x-12:x+13]
        ref=base[region]
        ratio=frame[region]/np.maximum(ref,1)
        crops.append((x,y,ref,ratio))
    gain=min(1.08,max(np.median(r[3][8:17,8:17]) for r in crops))
    if gain<.45:return None
    for i,(x,y,ref,ratio) in enumerate(crops):
        core=ref[8:17,8:17]
        # For a dim socket require a coherent near-black patch at its centre.
        if 14<=np.median(core)<130:
            covered=(core>=12)&(ratio[8:17,8:17]<gain*.32)
            if covered.sum()>=24:
                return i,np.argwhere(covered).mean(0)[::-1]-4+[x,y]
        cover=np.uint8((ref>130)&(ratio<gain*.71))
        _,_,stats,centres=cv2.connectedComponentsWithStats(cover)
        for stat,centre in zip(stats[1:],centres[1:]):
            if stat[4]>=10 and np.linalg.norm(centre-12)<11:
                return i,centre-12+[x,y]

def request(action):
    req=Request('http://127.0.0.1:'+os.environ.get('PORT','8420')+'/sensor/'+action,headers={'X-Map-It':'1'},data=b'')
    with urlopen(req,timeout=5) as r:return r.read()
def sample():
    return np.frombuffer(request('shadow'),'uint8').reshape(180,320)
def emit(**values):
    print(json.dumps(values),flush=True)
def run():
    time.sleep(2)
    for attempt in range(10):
        raw=np.median([sample() for _ in range(5)],0).astype('uint8')
        result=locate(raw,True)
        if result is not None: break
        emit(peak=int(raw.max()),bright=int((raw>135).sum()))
        time.sleep(.4)
    if result is None:
        # Some Android browsers throttle drawing into small canvases on resume.
        img=cv2.imdecode(np.frombuffer(request('snap'),'uint8'),0)
        if img.shape[0]>img.shape[1]:img=np.rot90(img)
        result=locate(cv2.resize(img,(320,180),interpolation=cv2.INTER_AREA),True)
    if result is None:raise RuntimeError('未匹配定位点，请让整个场景入镜，保持手机横向固定')
    h,pts,keep=result
    # The public demo measures a flat surface on each launch.
    def project(points):
        xy=cv2.perspectiveTransform(np.float32(points).reshape(1,-1,2),h)[0]
        return np.rint(xy).astype(int).tolist()
    emit(mode='reference')
    time.sleep(1.65)
    emit(mode='play',markers=int(keep.sum()))
    # Learn the dimmest stable level during real animation and auto exposure.
    # Include every petal position, jellyfish pass and exposure transition.
    # Reduce batches in memory so we do not retain a full camera cycle.
    time.sleep(2)
    end=time.monotonic()+24
    base=np.full((180,320),255,'float32')
    cores=[]
    def flower_patches(frame):
        return [frame[y-4:y+5,x-4:x+5] for x,y in np.rint(pts[:2]).astype(int)]
    while time.monotonic()<end:
        batch=np.median([sample() for _ in range(5)],axis=0)
        np.minimum(base,batch,out=base)
        cores.append([patch.copy() for patch in flower_patches(batch)])
    flower_base=base.copy()
    for i,patch in enumerate(flower_patches(flower_base)):
        patch[:]=np.percentile([c[i] for c in cores],20,axis=0)
    cores.clear()
    emit(ready=True,anchors=project(pts),lit=int((base>72).sum()))
    last=None
    history=[]
    count=hits=0
    start=time.monotonic()
    while True:
        history.append(sample())
        if len(history)<3:continue
        frame=cv2.max(cv2.min(history[0],history[1]),cv2.min(history[2],cv2.max(history[0],history[1])))
        history.pop(0)
        flower=flower_contact(frame,flower_base,pts)
        tip=detect(frame,base) if flower is None else None
        if flower is not None:
            i,centre=flower
            x,y=np.rint(centre).astype(int)
            tip=x,y,[]
        if tip:
            x,y,c=tip
            pos=np.array([x,y])
            if last is not None and np.linalg.norm(pos-last)<28:
                p,*border=project([pos,*c])
                if flower is not None:
                    # The wall is planar here. Clamp contact to the flower disk.
                    offset=np.subtract(project([centre])[0],anchors[i])
                    offset*=min(1,60/max(1,np.linalg.norm(offset)))
                    p=np.rint(anchors[i]+offset).astype(int).tolist()

                emit(point=p,outline=[v for v in border if np.linalg.norm(np.subtract(v,p))<95])
                hits+=1
            last=pos
        else:last=None
        count+=1
        if count%80==0:emit(rate=round(count/(time.monotonic()-start),1),detections=hits,levels=[int(frame[int(v),int(u)]) for u,v in pts[:2]])
        time.sleep(.025)
if __name__=='__main__':
    try:run()
    except Exception as e:emit(error=str(e))
    finally:
        try:request('off')
        except Exception:pass
