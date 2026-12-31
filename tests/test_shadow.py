import unittest
import numpy as np
from show.shadow import Detector

class TestShadow(unittest.TestCase):
    def test_contact(self):
        with self.assertRaises(ValueError):
            Detector(np.eye(3), [[-30, 50, 10]])
        d = Detector(np.eye(3), [[60,60,20],[160,60,20]])
        base = np.full((180,320),180,dtype=float)
        self.assertEqual(d.read(base,base),[False,False])
        self.assertEqual(d.read(base*0.3,base),[None,None])
        a=base.copy()
        a[50:70,50:70]=30
        self.assertEqual(d.read(a,base),[True,False])
        a[50:70,150:170]=30
        self.assertEqual(d.read(a,base),[True,True])
        self.assertEqual(d.read(base,base*0),[None,None])
