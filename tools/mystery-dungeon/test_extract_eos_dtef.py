import sys
import unittest
from itertools import chain
from types import SimpleNamespace
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from extract_eos_dtef import ATLAS_ROOT, PaletteSafeDpc, choose_biomes, palette_score
from catalog_dtef import validate_selection


class DungeonRomImportTests(unittest.TestCase):
    def setUp(self):
        self.tilesets = [
            {"id": 0, "floorRgb": [28, 150, 36]},
            {"id": 1, "floorRgb": [35, 57, 175]},
            {"id": 2, "floorRgb": [180, 49, 24]},
        ]

    def test_iterator_palette_becomes_sliceable_before_skytemple_crop(self):
        image = SimpleNamespace(palette=SimpleNamespace(palette=chain([12, 34, 56])))
        calls = []

        class FakeDpc:
            def chunks_to_pil(self, *args, **kwargs):
                calls.append((args, kwargs))
                return image

        self.assertIs(PaletteSafeDpc(FakeDpc()).chunks_to_pil("dpci", width_in_mtiles=1), image)
        self.assertEqual(image.palette.palette[:], [12, 34, 56])
        self.assertEqual(calls, [(("dpci",), {"width_in_mtiles": 1})])

    def test_existing_sliceable_palette_is_preserved(self):
        raw = bytes([12, 34, 56])
        image = SimpleNamespace(palette=SimpleNamespace(palette=raw))
        dpc = SimpleNamespace(chunks_to_pil=lambda: image)
        PaletteSafeDpc(dpc).chunks_to_pil()
        self.assertIs(image.palette.palette, raw)

    def test_catalog_selection_requires_known_unique_tilesets(self):
        catalog = {"tilesets": self.tilesets}
        self.assertEqual(validate_selection(catalog, {
            "overgrown": 0, "moonstone": 1, "ember": 2,
        }), {"overgrown": 0, "moonstone": 1, "ember": 2})
        with self.assertRaisesRegex(ValueError, "different"):
            validate_selection(catalog, {"overgrown": 0, "moonstone": 0, "ember": 2})
        with self.assertRaisesRegex(ValueError, "not present"):
            validate_selection(catalog, {"overgrown": 0, "moonstone": 1, "ember": 3})

    def test_single_canonical_asset_root(self):
        self.assertEqual(
            ATLAS_ROOT.parts[-4:],
            ("client", "public", "dungeon", "atlas"),
        )

    def test_deterministic_distinct_theme_selection(self):
        self.assertEqual(choose_biomes(self.tilesets, {}),
                         {"overgrown": 0, "moonstone": 1, "ember": 2})
        self.assertGreater(palette_score("overgrown", (28, 150, 36)),
                           palette_score("overgrown", (180, 49, 24)))

    def test_manual_override_is_preserved(self):
        selected = choose_biomes(self.tilesets, {"overgrown": 2})
        self.assertEqual(selected["overgrown"], 2)
        self.assertEqual(len(set(selected.values())), 3)

    def test_bad_override_fails_before_any_copy(self):
        with self.assertRaisesRegex(ValueError, "not present"):
            choose_biomes(self.tilesets, {"ember": 30})
        with self.assertRaisesRegex(ValueError, "different"):
            choose_biomes(self.tilesets, {"overgrown": 1, "ember": 1})


if __name__ == "__main__":
    unittest.main()
