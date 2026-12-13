"""Fast offline tests for the local-only NDS sprite importer (no ROM required)."""
from __future__ import annotations

import importlib.util
import json
import struct
import tempfile
import unittest
import zipfile
from pathlib import Path

MODULE_FILE = Path(__file__).with_name("install_actor_sprites.py")
SPEC = importlib.util.spec_from_file_location("install_actor_sprites", MODULE_FILE)
assert SPEC and SPEC.loader
installer = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(installer)


def demo_png(width: int, height: int) -> bytes:
    return b"\x89PNG\r\n\x1a\n" + struct.pack(">I", 13) + b"IHDR" + struct.pack(">II", width, height)


class ActorInstallerTests(unittest.TestCase):
    def test_manifest_preserves_spritebot_frames_and_durations(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            archive = root / "sample.zip"
            installer.ASSETS_ROOT = root / "actors"
            with zipfile.ZipFile(archive, "w") as bundle:
                bundle.writestr("Pikachu/AnimData.xml", """
                  <AnimData><Anims><Anim><Name>Idle</Name><FrameWidth>24</FrameWidth>
                  <FrameHeight>32</FrameHeight><Durations>
                  <Duration>6</Duration><Duration>2</Duration></Durations>
                  </Anim><Anim><Name>Attack</Name><CopyOf>Idle</CopyOf></Anim>
                  </Anims></AnimData>
                """)
                bundle.writestr("Pikachu/Idle-Anim.png", demo_png(48, 256))
            self.assertEqual(installer.install(archive, 25), 0)
            target = root / "actors" / "0025"
            manifest = json.loads((target / "manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(manifest["species"], 25)
            self.assertEqual(manifest["animations"]["Idle"]["durations"], [6, 2])
            self.assertEqual(manifest["animations"]["Attack"]["sheet"], "Idle-Anim.png")
            self.assertTrue((target / "Idle-Anim.png").is_file())
            self.assertFalse((root / "actors" / "0026").exists())

    def test_missing_required_idle_sheet_rejects_archive(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            archive = root / "broken.zip"
            installer.ASSETS_ROOT = root / "actors"
            with zipfile.ZipFile(archive, "w") as bundle:
                bundle.writestr("AnimData.xml", """
                  <AnimData><Anims><Anim><Name>Attack</Name><FrameWidth>24</FrameWidth>
                  <FrameHeight>24</FrameHeight><Durations><Duration>4</Duration></Durations>
                  </Anim></Anims></AnimData>
                """)
                bundle.writestr("Attack-Anim.png", demo_png(24, 192))
            with self.assertRaises(ValueError):
                installer.install(archive, 25)
            self.assertFalse((root / "actors").exists())


if __name__ == "__main__":
    unittest.main()
