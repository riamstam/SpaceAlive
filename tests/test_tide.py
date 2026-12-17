import unittest
import numpy as np
import cv2
from show.tide_sensor import locate, detect, anchors
class Tide(unittest.TestCase):
    def test_flower_partial_cover(self):
        from show.tide_sensor import flower_contact
        base=np.full((180,320),190,'float32')
        pts=np.array([[113,73],[237,70]])
        frame=base*.7
        self.assertIsNone(flower_contact(frame,base,pts))
        frame[69:77,117:120]=78
        self.assertEqual(flower_contact(frame,base,pts)[0],0)
        base[60:86,100:126]=25
        frame=base.copy()
        frame[69:77,110:116]=1
        self.assertEqual(flower_contact(frame,base,pts)[0],0)
        self.assertIsNone(flower_contact(base*.55,base,pts))
    def test_wall_and_small_shadow(self):
        a=np.full((180,320),44,'uint8')
        cv2.circle(a,(113,73),12,210,-1)
        b=a.copy()
        cv2.rectangle(b,(80,25),(120,39),9,-1)
        self.assertIsNone(detect(b,a))
        cv2.line(b,(113,80),(113,73),65,2)
        x,y,_=detect(b,a)
        self.assertLess(np.hypot(x-113,y-73),5)
    def test_reject(self):
        self.assertIsNone(locate(np.zeros((180,320),'uint8')))
        self.assertIsNone(detect(np.zeros((180,320),'uint8'),np.zeros((180,320),'uint8')))
    def test_point(self):
        a=np.full((180,320),80,'uint8')
        self.assertIsNone(detect(np.zeros_like(a),a))
        lit=a.copy()
        cv2.line(lit,(15,30),(80,30),31,6)
        self.assertIsNone(detect(lit,a))
        b=a.copy()
        cv2.line(b,(85,159),(85,75),8,7)
        cv2.circle(b,(85,150),17,8,-1)
        x,y,_=detect(b,a)
        self.assertLess(abs(y-73),6)
        self.assertLess(abs(x-85),5)
        self.assertIsNone(detect(a//2,a))
    def test_markers(self):
        a=np.zeros((180,320),'uint8')
        for x,y in anchors:cv2.circle(a,(int(55+x*.18),int(12+y*.20)),3,220,-1)
        for frame in [a,cv2.flip(a,-1)]:
            h=locate(frame)
            self.assertIsNotNone(h)
            xy=np.array([[[77.,72.]]],np.float32)
            if frame is not a:xy=np.array([319,179],np.float32)-xy
            self.assertLess(np.linalg.norm(cv2.perspectiveTransform(xy,h)[0,0]-[124,300]),10)
