"""Negative release-gate tests; no actual upload or deployment."""
import importlib.util
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("check_genvis_deployment",ROOT/"scripts/check_genvis_deployment.py")
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class DeploymentTests(unittest.TestCase):
    def test_exact_sha_and_both_approvals_required(self):
        sha="a"*40
        approved={"distribution_approved":True}
        args=["refs/heads/main",sha,sha,approved,approved]
        module.check(*args)
        for index,value in [(0,"refs/heads/feature"),(1,"bad"),(1,None),(2,"b"*40),(2,""),
                            (3,{"distribution_approved":False}),(4,{"distribution_approved":1}),
                            (3,{}),(4,{})]:
            with self.subTest(index=index,value=value):
                invalid=args.copy()
                invalid[index]=value
                with self.assertRaises(ValueError):
                    module.check(*invalid)

    def test_workflow_remains_manual_and_limited(self):
        text=(ROOT/".github/workflows/genvis-pages.yml").read_text()
        self.assertIn("workflow_dispatch:",text)
        self.assertNotIn("inputs:",text)
        self.assertNotIn("approved_sha",text)
        self.assertNotIn("GENVIS_PAGES_APPROVED_SHA",text)
        self.assertIn("ref: ${{ github.sha }}",text)
        self.assertNotIn("pull_request:",text)
        self.assertNotIn("push:",text)
        self.assertIn("python scripts/check_genvis_deployment.py",text)
        self.assertIn("path: build/genvis-pages",text)
        self.assertIn("environment:",text)
        self.assertIn("name: github-pages",text)
        self.assertIn("needs: build",text)
        self.assertIn("python scripts/validate_pages.py",text)
