"""Exact static allowlist and integrity tests using synthetic vendor bytes."""
import hashlib
import importlib.util
from pathlib import Path
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("prepare_genvis_pages",ROOT/"scripts/prepare_genvis_pages.py")
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class GenvisPagesTests(unittest.TestCase):
    def fixture(self,tmp):
        root=Path(tmp)
        source=root/"source"
        prepared=root/"prepared"
        source.mkdir()
        prepared.mkdir()
        (source/"index.html").write_text("app")
        (prepared/"index.html").write_text("app")
        (prepared/"asset-report.json").write_text("{}")
        (prepared/"vendor").mkdir()
        (prepared/"vendor/model.task").write_bytes(b"synthetic model")
        (root/"LICENSE").write_text("synthetic license")
        policy={"source_files":["index.html"],"root_legal_files":["LICENSE"],
                "vendor_sha256":{"vendor/model.task":hashlib.sha256(b"synthetic model").hexdigest()}}
        return root,source,prepared,root/"candidate",policy

    def test_candidate_exact_inventory_excludes_report(self):
        with tempfile.TemporaryDirectory() as tmp:
            root,source,prepared,destination,policy=self.fixture(tmp)
            hashes=module.prepare(source,prepared,root,destination,policy)
            self.assertEqual(set(hashes),{"index.html","LICENSE","vendor/model.task"})
            self.assertFalse((destination/"asset-report.json").exists())
            with self.assertRaises(FileExistsError):
                module.prepare(source,prepared,root,destination,policy)

    def test_extra_or_modified_files_are_rejected(self):
        for name,data in [("private.txt",b"unexpected"),("index.html",b"changed"),("vendor/model.task",b"tampered")]:
            with self.subTest(name=name), tempfile.TemporaryDirectory() as tmp:
                root,source,prepared,destination,policy=self.fixture(tmp)
                (prepared/name).write_bytes(data)
                with self.assertRaises(ValueError):
                    module.prepare(source,prepared,root,destination,policy)
                self.assertFalse(destination.exists())

    def test_source_extras_and_symlinks_are_rejected(self):
        for symlink in (False,True):
            with self.subTest(symlink=symlink), tempfile.TemporaryDirectory() as tmp:
                root,source,prepared,destination,policy=self.fixture(tmp)
                extra=source/"extra.txt"
                if symlink:
                    extra.symlink_to(root/"LICENSE")
                else:
                    extra.write_text("extra")
                with self.assertRaises(ValueError):
                    module.prepare(source,prepared,root,destination,policy)

    def test_candidate_tampering_is_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            root,source,prepared,destination,policy=self.fixture(tmp)
            module.prepare(source,prepared,root,destination,policy)
            expected=module.candidate_files(source,prepared,root,policy)
            (destination/"index.html").write_text("modified")
            with self.assertRaisesRegex(ValueError,"exact allowlist"):
                module.validate_candidate(destination,expected)
