import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

CUTS = [
    (38, 800),
    (34, 800),
    (28, 800),
    (22, 800),
    (20, 700),
    (17, 400),
    (17, 600),
    (16, 400),
    (16, 600),
    (15, 400),
    (15, 600),
    (13, 400),
    (13, 600),
    (12, 400),
    (12, 600),
    (12, 700),
    (11, 400),
    (11, 600),
]


def main(source: str) -> None:
    out = Path(__file__).resolve().parent.parent / "fonts"
    for size, weight in CUTS:
        name = f"RobotoFlex-{size}-{weight}"
        font = instantiateVariableFont(TTFont(source), {"opsz": size, "wght": weight})
        table = font["name"]
        table.names = [n for n in table.names if n.nameID not in (16, 17, 25)]
        for record_id, value in ((1, name), (2, "Regular"), (3, name), (4, name), (6, name)):
            table.setName(value, record_id, 3, 1, 0x409)
            table.setName(value, record_id, 1, 0, 0)
        font["OS/2"].usWeightClass = 400
        font.flavor = None
        font.save(out / f"{name}.ttf")


if __name__ == "__main__":
    main(sys.argv[1])
