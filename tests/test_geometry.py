"""Synthetic tests only. No device or server required."""
import json
import tempfile
import unittest
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import patch

import cv2
import numpy as np

from calibration.atlas import build
from calibration.phase import patterns, decode
from calibration.inspect import plane, landmarks
from calibration.scan import session, process, save
from calibration import verify
from calibration.verify import camera_view, measured_support, response


def layout():
    return dict(projector=[384, 240], surfaces=[
        dict(name="A", id=9, outline=[[21,80],[190,18],[343,108],[163,213]],
             uvFrame=[[21,80],[190,18],[343,108],[163,213]]),
        dict(name="B", id=700, outline=[[97,100],[179,55],[259,95],[247,144],[163,185],[110,153]],
             holes=[[[154,99],[192,83],[209,130],[170,145]]])
    ], blackout=[[[255,96],[282,94],[270,113]]])


class Verification(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.series = self.root/"scan"
        self.series.mkdir()
        self.config = dict(projector=[384,240], video=[384,240], actual={"deviceId":"mock"})
        (self.series/"config.json").write_text(json.dumps(self.config))
        y,x = np.indices((240,384), dtype="f")
        np.savez(self.series/"dense.npz", projector=self.config["projector"],
                 xy=np.stack((x,y), -1), valid=x >= 0)
        self.layout = self.root/"layout.json"
        self.layout.write_text(json.dumps(dict(layout(), projector=None)))
        self.receipt = self.root/"verification.json"
        self.active = self.root/"map.bin"
        self.mode = "normal"
        mocks = patch.multiple(verify, RUN=self.root, LAYOUT=self.layout, VERIFICATION=self.receipt,
                               session=self.camera)
        mocks.start()
        self.addCleanup(mocks.stop)

    @contextmanager
    def camera(self, folder):
        folder.mkdir()
        def capture(frame):
            if frame.ndim == 2:
                if self.mode == "uniform" and frame.any():
                    frame = np.full_like(frame, 50)
                return cv2.cvtColor(frame, cv2.COLOR_GRAY2BGR)
            if self.mode == "uniform":
                return np.zeros_like(frame)
            if self.mode == "shifted":
                return np.roll(frame, (12,11), axis=(0,1))
            image = cv2.GaussianBlur(frame, (5,5), 1.1)
            if self.mode == "partial":
                # Surface A still matches. The missing pattern on B must fail the check.
                cv2.fillPoly(image, [np.int32(layout()["surfaces"][1]["outline"])], (0,0,0))
            return image
        yield self.config, capture

    def test_every_surface_needs_a_matching_grid(self):
        for self.mode in ("uniform", "shifted", "partial"):
            with self.subTest(mode=self.mode):
                folder = self.root/self.mode
                with self.assertRaisesRegex(ValueError, "mismatched grid"):
                    verify.verify(self.series, folder)
                self.assertTrue((folder/"observed.png").exists())
                self.assertFalse((folder/"candidate.bin").exists())
                self.assertFalse(self.active.exists())

    def test_approval_and_failed_recheck(self):
        good = self.root/"good"
        verify.verify(self.series, good)
        self.assertFalse(self.active.exists())
        self.assertFalse(json.loads(self.receipt.read_text())["approved"])
        verify.accept(self.series, good)
        previous = self.active.read_bytes()
        self.assertTrue(json.loads(self.receipt.read_text())["approved"])
        self.mode = "uniform"
        with self.assertRaisesRegex(ValueError, "mismatched grid"):
            verify.verify(self.series, self.root/"bad")
        self.assertFalse(self.receipt.exists())
        self.assertEqual(self.active.read_bytes(), previous)
        with self.assertRaisesRegex(ValueError, "No matching"):
            verify.accept(self.series, good)

    def test_only_latest_unchanged_candidate_can_be_accepted(self):
        old, new = self.root/"first", self.root/"second"
        verify.verify(self.series, old)
        verify.verify(self.series, new)
        with self.assertRaisesRegex(ValueError, "No matching"):
            verify.accept(self.series, old)
        self.layout.write_text(json.dumps(dict(layout(), surfaces=[])))
        with self.assertRaisesRegex(ValueError, "changed"):
            verify.accept(self.series, new)
        self.assertFalse(self.active.exists())


class Geometry(unittest.TestCase):
    def test_mask_requires_scan_support(self):
        y, x = np.indices((120,192), dtype="f")
        scan = dict(projector=[384, 240], xy=np.stack((2*x,2*y), -1), valid=x>80)
        support = measured_support(scan)
        atlas, grid = build(layout(), support)
        self.assertFalse(grid[:,:150].any())
        self.assertFalse(atlas[:,:150].any())
        labels = camera_view(scan, atlas[:,:,0].copy())
        self.assertTrue((labels[:, :81] == 0).all())
        frame = np.zeros((120,192,3), np.uint8)
        readings, _ = response(layout(), labels, frame, frame)
        self.assertTrue(all(r["medianChange"] == 0 for r in readings))
        with self.assertRaisesRegex(ValueError, "outside measured coverage"):
            build(layout(), np.zeros_like(support))

    def test_map(self):
        plan = layout()
        atlas, grid = build(plan, np.ones((240,384),bool))
        self.assertEqual(atlas.shape, (240,384,4))
        for xy, local in zip(plan["surfaces"][0]["uvFrame"], [(0,0),(1,0),(1,1),(0,1)]):
            x,y = xy
            self.assertEqual(atlas[y,x,0], 9)
            np.testing.assert_array_equal(atlas[y,x,2:], np.array(local)*65535)
        self.assertEqual(atlas[98,130,0], 700)
        self.assertFalse(atlas[112,180].any())
        self.assertFalse(atlas[99,270].any())
        self.assertFalse(grid[atlas[:,:,0] == 0].any())
        self.assertLessEqual(atlas[100,96,1], 1)

    def test_bad_geometry(self):
        for key,value in [("id",9), ("id",0), ("outline",[[1,2],[9,9],[384,15]]),
                          ("uvFrame",[[0,0],[1,1],[0,1],[1,0]])]:
            plan = layout()
            plan["surfaces"][1][key] = value
            with self.assertRaises(ValueError):
                build(plan, np.ones((240,384),bool))

    def test_scan(self):
        cfg = json.loads(Path("scene/rig.example.json").read_text())
        cfg.update(projector=[517,307], video=[195,119], focus=None, minPeriodPx=24,
                   levels=[0,80,160,230], minAmplitude=5, maxResidualPx=3)
        y,x = np.indices((119,195), dtype="f")
        expected = np.stack((x*2.35+6+.12*y, 8+y*2.22+.1*x), axis=-1)
        expected[80:,:,0] += 12
        frames = {}
        rng = np.random.default_rng(42)
        for name, image in patterns(cfg):
            view = cv2.remap(image, expected, None, cv2.INTER_LINEAR)*.75 + 12
            view += rng.normal(0,.35,view.shape)
            view[:10,:] = 50
            frames[name] = np.rint(view).astype("uint8")
        scan = decode(cfg, frames.get)
        ok = scan["valid"]
        self.assertFalse(ok[:10,:].any())
        self.assertGreater(ok.mean(), .89)
        self.assertLess(np.percentile(abs(scan["xy"][ok]-expected[ok]),99), .15)
        result, offset = plane(scan, [[10,13],[180,14],[178,67],[10,70]], 1)
        self.assertLess(result["heldOut"]["p90Px"], .15)
        self.assertAlmostEqual(float(np.median(offset[90:,:,0])), 12, delta=.15)
        check = landmarks(scan, [[[55,40],[57,40]],[[5,1],[2,3]]])
        self.assertEqual(check["rejected"], [1])
        self.assertAlmostEqual(check["measured"]["medianPx"], 4.7, delta=.2)
        with tempfile.TemporaryDirectory() as d:
            folder = Path(d)
            (folder/"config.json").write_text(json.dumps(cfg))
            for k,frame in frames.items():
                save(folder/(k+".png"), frame)
            process(folder)
            with np.load(folder/"dense.npz") as data:
                self.assertEqual(data["response"].shape, (ok.sum(), 4))
                self.assertEqual(cv2.imread(str(folder/"rect.png")).shape[:2], (307,517))

    def test_shutdown_on_error(self):
        calls = []
        def substitute(action="status", **kw):
            calls.append(action)
            if action == "camera":
                raise RuntimeError("Simulated camera refusal")
            return dict(live=True, visible=True, full=True, pixels=[21,16], projector=[21,16])
        with tempfile.TemporaryDirectory() as d, patch("calibration.scan.command", substitute), \
                patch("calibration.scan.resolution", return_value=(21,16)):
            with self.assertRaisesRegex(RuntimeError, "refusal"):
                with session(Path(d)/"new"):
                    self.fail("No camera")
        self.assertEqual(calls[-2:], ["off", "black"])
