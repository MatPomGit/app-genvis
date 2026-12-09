"""Supply-chain regressions with synthetic hashes; no network access."""
import importlib.util
import json
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("prepare_genvis",ROOT/"scripts/prepare_genvis.py")
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class PrepareGenvisTests(unittest.TestCase):
    def test_digest_pin_is_mandatory(self):
        pin="sha512-"+("A"*88)
        module.verify_package_integrity(pin,pin,pin)
        for actual,reported,expected in [(pin,pin,None),(pin,pin,""),("changed",pin,pin),(pin,"changed",pin),(pin,pin,"changed")]:
            with self.subTest(actual=actual,reported=reported,expected=expected):
                with self.assertRaisesRegex(ValueError,"integrity mismatch"):
                    module.verify_package_integrity(actual,reported,expected)

    def test_asset_manifest_remains_pinned_and_approval_is_boolean(self):
        self.assertRegex(module.PIN["model_sha256"],r"^[0-9a-f]{64}$")
        self.assertRegex(module.PIN["package_sha512"],r"^sha512-[A-Za-z0-9+/]{86}==$")
        self.assertIs(type(module.PIN["distribution_approved"]),bool)

    def test_model_pins_agree_with_pages_inventory(self):
        policy=json.loads((ROOT/"config/genvis-pages-policy.json").read_text())
        models=[{"filename":"hand_landmarker.task","sha256":module.PIN["model_sha256"]},*module.PIN["additional_models"]]
        for model in models:
            with self.subTest(model=model["filename"]):
                self.assertEqual(policy["vendor_sha256"]["vendor/"+model["filename"]],model["sha256"])
        self.assertIs(type(policy["distribution_approved"]),bool)
        self.assertIs(policy["distribution_approved"],module.PIN["distribution_approved"])
