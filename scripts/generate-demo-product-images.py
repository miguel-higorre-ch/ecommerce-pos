"""Create original, CC0 product illustrations for the local demo catalog."""

import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "demo-products"
SIZE = 800

# Each tuple is (SKU, search description, illustration kind, accent color).
PRODUCTS = [
    ("HER-001", "Claw hammer", "hammer", "#d97706"),
    ("HER-002", "Retractable tape measure", "measure", "#0f766e"),
    ("HER-003", "Phillips screwdriver", "screwdriver", "#dc2626"),
    ("HER-004", "Adjustable wrench", "wrench", "#64748b"),
    ("HER-005", "Combination pliers", "pliers", "#2563eb"),
    ("HER-006", "Spirit level", "level", "#16a34a"),
    ("HER-007", "Hand saw", "saw", "#d97706"),
    ("PLO-001", "PVC pipe", "pipe", "#2563eb"),
    ("PLO-002", "PVC elbow fitting", "elbow", "#2563eb"),
    ("PLO-003", "PVC tee fitting", "tee", "#2563eb"),
    ("PLO-004", "Water shut-off valve", "valve", "#64748b"),
    ("PLO-005", "PTFE plumbing tape", "tape", "#facc15"),
    ("PLO-006", "Stainless floor drain", "drain", "#94a3b8"),
    ("ELE-001", "LED light bulb", "bulb", "#facc15"),
    ("ELE-002", "Light switch", "switch", "#f8fafc"),
    ("ELE-003", "Electrical outlet", "outlet", "#f8fafc"),
    ("ELE-004", "Electrical cable", "cable", "#1f2937"),
    ("ELE-005", "Electrical insulation tape", "tape", "#1f2937"),
    ("ELE-006", "Junction box", "box", "#94a3b8"),
    ("PIN-001", "White acrylic paint can", "paintcan", "#f8fafc"),
    ("PIN-002", "Red enamel paint can", "paintcan", "#dc2626"),
    ("PIN-003", "Paint roller", "roller", "#2563eb"),
    ("PIN-004", "Flat paint brush", "brush", "#d97706"),
    ("PIN-005", "Acrylic sealant tube", "caulk", "#f8fafc"),
    ("TOR-001", "Hex-head screw", "screw", "#64748b"),
    ("TOR-002", "Wood screw", "screw", "#a16207"),
    ("TOR-003", "Wall plug anchor", "anchor", "#f97316"),
    ("TOR-004", "Self-drilling screw", "screw", "#64748b"),
    ("TOR-005", "Flat washer", "washer", "#94a3b8"),
    ("JAR-001", "Round point shovel", "shovel", "#a16207"),
    ("JAR-002", "Garden rake", "rake", "#16a34a"),
    ("JAR-003", "Garden hose", "hose", "#16a34a"),
    ("JAR-004", "Bypass pruning shears", "shears", "#dc2626"),
    ("SEG-001", "Brass padlock", "padlock", "#d97706"),
    ("SEG-002", "Door security bolt", "bolt", "#64748b"),
    ("SEG-003", "Metal door hinge", "hinge", "#94a3b8"),
    ("ADH-001", "Silicone sealant tube", "caulk", "#8b5cf6"),
    ("ADH-002", "Epoxy adhesive", "epoxy", "#8b5cf6"),
    ("ADH-003", "Double-sided mounting tape", "tape", "#8b5cf6"),
]


def illustration(kind, color):
    image = Image.new("RGB", (SIZE, SIZE), "#f4f1ea")
    d = ImageDraw.Draw(image)
    # Quiet background and product platform.
    d.ellipse((125, 630, 675, 725), fill="#e5e0d5")
    ink, steel, pale = "#273444", "#cbd5e1", "#f8fafc"

    if kind == "hammer":
        d.rounded_rectangle((365, 320, 435, 650), 30, fill="#80502d")
        d.rounded_rectangle((298, 292, 501, 366), 24, fill=color)
        d.polygon([(297, 303), (210, 315), (173, 340), (211, 360), (298, 357)], fill=steel, outline=ink)
        d.polygon([(497, 295), (570, 280), (605, 304), (565, 338), (500, 338)], fill=steel, outline=ink)
    elif kind == "measure":
        d.rounded_rectangle((230, 290, 570, 570), 60, fill=color, outline=ink, width=8)
        d.ellipse((300, 350, 500, 550), fill="#facc15", outline=ink, width=8)
        d.arc((326, 376, 474, 524), 20, 305, fill=ink, width=10)
        d.rounded_rectangle((520, 370, 645, 415), 15, fill=steel, outline=ink, width=6)
    elif kind in {"screwdriver", "screw"}:
        d.rounded_rectangle((345, 185, 455, 390), 40, fill=color, outline=ink, width=8)
        d.rounded_rectangle((382, 370, 418, 620), 10, fill=steel, outline=ink, width=5)
        d.line((400, 620, 400, 672), fill=ink, width=8)
        if kind == "screw":
            d.polygon([(400, 188), (515, 260), (470, 340), (400, 315), (330, 340), (285, 260)], fill=color, outline=ink)
            d.line((310, 275, 490, 275), fill=ink, width=9)
    elif kind == "wrench":
        d.rounded_rectangle((365, 330, 435, 665), 32, fill=steel, outline=ink, width=8)
        d.polygon([(395, 345), (300, 290), (230, 235), (270, 175), (345, 220), (400, 270), (455, 220), (530, 175), (570, 235), (500, 290)], fill=steel, outline=ink)
        d.ellipse((370, 600, 430, 660), fill="#f4f1ea", outline=ink, width=8)
    elif kind in {"pliers", "shears"}:
        d.line((395, 355, 300, 650), fill=color, width=60)
        d.line((405, 355, 500, 650), fill=color, width=60)
        d.ellipse((340, 300, 460, 420), fill=steel, outline=ink, width=8)
        d.polygon([(365, 320), (300, 170), (370, 205), (400, 335)], fill=steel, outline=ink)
        d.polygon([(435, 320), (500, 170), (430, 205), (400, 335)], fill=steel, outline=ink)
        if kind == "shears":
            d.line((400, 340, 535, 215), fill=ink, width=12)
    elif kind == "level":
        d.rounded_rectangle((160, 330, 640, 470), 32, fill=color, outline=ink, width=8)
        d.rounded_rectangle((340, 365, 460, 435), 25, fill="#fef08a", outline=ink, width=6)
        d.ellipse((390, 382, 410, 418), fill="#16a34a")
    elif kind == "saw":
        d.polygon([(200, 325), (615, 280), (575, 500), (205, 440)], fill=steel, outline=ink)
        for x in range(250, 570, 45):
            d.polygon([(x, 450), (x + 20, 450), (x + 10, 485)], fill=ink)
        d.rounded_rectangle((125, 300, 285, 470), 30, fill=color, outline=ink, width=8)
    elif kind in {"pipe", "elbow", "tee"}:
        d.rounded_rectangle((300, 180, 500, 630), 70, fill=color, outline=ink, width=8)
        if kind == "elbow":
            d.rectangle((420, 470, 630, 630), fill="#f4f1ea")
            d.rounded_rectangle((380, 460, 650, 630), 70, fill=color, outline=ink, width=8)
        elif kind == "tee":
            d.rounded_rectangle((175, 250, 625, 425), 65, fill=color, outline=ink, width=8)
        d.rounded_rectangle((350, 220, 450, 300), 22, fill="#f4f1ea", outline=ink, width=5)
    elif kind == "valve":
        d.rounded_rectangle((275, 365, 525, 495), 35, fill=steel, outline=ink, width=8)
        d.ellipse((325, 300, 475, 450), fill=color, outline=ink, width=8)
        d.line((400, 180, 400, 325), fill=ink, width=20)
        d.line((315, 205, 485, 205), fill=color, width=28)
    elif kind == "tape":
        d.ellipse((225, 235, 575, 585), fill=color, outline=ink, width=8)
        d.ellipse((330, 340, 470, 480), fill="#f4f1ea", outline=ink, width=8)
        d.rounded_rectangle((465, 300, 610, 350), 20, fill=steel, outline=ink, width=5)
    elif kind == "drain":
        d.rounded_rectangle((240, 250, 560, 570), 35, fill=steel, outline=ink, width=8)
        for x in range(290, 530, 55):
            d.line((x, 290, x, 530), fill=ink, width=12)
        for y in range(300, 550, 55):
            d.line((275, y, 525, y), fill=ink, width=12)
    elif kind == "bulb":
        d.ellipse((260, 155, 540, 500), fill="#fde68a", outline=ink, width=8)
        d.rounded_rectangle((330, 440, 470, 565), 20, fill=steel, outline=ink, width=6)
        for y in (480, 510, 540): d.line((340, y, 460, y), fill=ink, width=8)
        d.arc((330, 270, 470, 455), 180, 360, fill="#f59e0b", width=12)
    elif kind in {"switch", "outlet", "box"}:
        d.rounded_rectangle((255, 195, 545, 595), 36, fill=color, outline=ink, width=8)
        if kind == "switch":
            d.rounded_rectangle((370, 275, 430, 505), 25, fill=steel, outline=ink, width=7)
        elif kind == "outlet":
            d.ellipse((320, 290, 480, 500), fill="#e2e8f0", outline=ink, width=6)
            d.ellipse((350, 335, 380, 400), fill=ink); d.ellipse((420, 335, 450, 400), fill=ink)
            d.polygon([(385, 430), (415, 430), (400, 470)], fill=ink)
        else:
            d.rounded_rectangle((295, 235, 505, 555), 25, fill=steel, outline=ink, width=6)
    elif kind == "cable":
        d.arc((205, 190, 595, 590), 5, 340, fill=color, width=70)
        d.line((550, 390, 650, 390), fill=color, width=55)
        d.line((635, 390, 680, 370), fill="#facc15", width=16)
        d.line((635, 390, 680, 410), fill="#ef4444", width=16)
    elif kind == "paintcan":
        d.rounded_rectangle((250, 270, 550, 590), 32, fill=color, outline=ink, width=8)
        d.rectangle((265, 285, 535, 365), fill=steel, outline=ink, width=5)
        d.arc((290, 145, 510, 370), 180, 360, fill=ink, width=9)
        d.rectangle((305, 400, 495, 505), fill="#fffdf7", outline=ink, width=4)
    elif kind == "roller":
        d.rounded_rectangle((220, 220, 560, 355), 40, fill=color, outline=ink, width=8)
        d.line((525, 355, 525, 445, 410, 445, 410, 590), fill=steel, width=28)
        d.rounded_rectangle((370, 560, 450, 675), 28, fill="#80502d", outline=ink, width=6)
    elif kind == "brush":
        d.rounded_rectangle((365, 390, 435, 665), 22, fill="#80502d", outline=ink, width=6)
        d.rounded_rectangle((305, 230, 495, 420), 25, fill=color, outline=ink, width=8)
        for x in range(325, 490, 32): d.line((x, 250, x, 360), fill="#b45309", width=9)
        d.rectangle((305, 360, 495, 405), fill=steel, outline=ink, width=4)
    elif kind in {"caulk", "epoxy"}:
        d.polygon([(320, 230), (480, 230), (455, 600), (345, 600)], fill=color, outline=ink)
        d.rectangle((370, 185, 430, 245), fill=steel, outline=ink, width=5)
        d.polygon([(370, 600), (430, 600), (400, 680)], fill=steel, outline=ink)
        if kind == "epoxy":
            d.line((400, 260, 400, 560), fill="#facc15", width=10)
    elif kind == "anchor":
        d.rounded_rectangle((350, 260, 450, 620), 30, fill=color, outline=ink, width=8)
        d.polygon([(350, 330), (280, 390), (350, 420)], fill=color, outline=ink)
        d.polygon([(450, 330), (520, 390), (450, 420)], fill=color, outline=ink)
        d.line((400, 230, 400, 650), fill=steel, width=16)
    elif kind == "washer":
        d.ellipse((220, 220, 580, 580), fill=steel, outline=ink, width=8)
        d.ellipse((330, 330, 470, 470), fill="#f4f1ea", outline=ink, width=8)
    elif kind == "shovel":
        d.line((400, 235, 400, 630), fill="#80502d", width=36)
        d.ellipse((340, 160, 460, 270), outline=ink, width=20)
        d.polygon([(335, 520), (465, 520), (505, 640), (400, 700), (295, 640)], fill=steel, outline=ink)
    elif kind == "rake":
        d.line((400, 220, 400, 650), fill="#80502d", width=30)
        d.line((235, 300, 565, 300), fill=steel, width=30)
        for x in range(255, 565, 45): d.line((x, 310, x, 435), fill=ink, width=12)
    elif kind == "hose":
        d.arc((180, 180, 620, 620), 10, 350, fill=color, width=60)
        d.line((565, 440, 665, 490), fill=steel, width=32)
        d.line((210, 435, 150, 500), fill=steel, width=32)
    elif kind == "padlock":
        d.arc((285, 175, 515, 470), 180, 360, fill=steel, width=38)
        d.rounded_rectangle((250, 350, 550, 620), 45, fill=color, outline=ink, width=8)
        d.ellipse((370, 425, 430, 485), fill=ink)
        d.rectangle((390, 470, 410, 545), fill=ink)
    elif kind == "bolt":
        d.rounded_rectangle((300, 360, 590, 450), 25, fill=steel, outline=ink, width=8)
        d.polygon([(300, 330), (220, 330), (185, 405), (220, 480), (300, 480)], fill=color, outline=ink)
        d.line((380, 365, 380, 445), fill=ink, width=7); d.line((450, 365, 450, 445), fill=ink, width=7)
    elif kind == "hinge":
        d.rounded_rectangle((270, 220, 390, 590), 15, fill=steel, outline=ink, width=8)
        d.rounded_rectangle((410, 220, 530, 590), 15, fill=steel, outline=ink, width=8)
        d.line((400, 205, 400, 605), fill=color, width=28)
        for y in (285, 500): d.ellipse((305, y, 345, y + 40), fill="#f4f1ea", outline=ink, width=5); d.ellipse((455, y, 495, y + 40), fill="#f4f1ea", outline=ink, width=5)
    elif kind == "epoxy":
        d.rounded_rectangle((290, 260, 510, 600), 40, fill=color, outline=ink, width=8)
        d.rectangle((345, 190, 455, 280), fill=steel, outline=ink, width=6)
        d.line((335, 400, 465, 400), fill="#facc15", width=16)
    else:
        raise ValueError(f"Unknown illustration kind: {kind}")

    return image


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    ledger = []
    for sku, description, kind, color in PRODUCTS:
        filename = f"{sku}.webp"
        illustration(kind, color).save(OUT / filename, "WEBP", quality=91, method=6)
        ledger.append({
            "sku": sku,
            "file": f"assets/demo-products/{filename}",
            "title": f"Original product illustration: {description}",
            "author": "Store Ops demo project",
            "source": "Created locally for this project; no external source",
            "license": "CC0-1.0",
            "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
            "attribution": "No attribution required; attribution retained for provenance.",
            "sizeBytes": (OUT / filename).stat().st_size,
        })
    (OUT / "ATTRIBUTIONS.json").write_text(
        json.dumps({"source": "Original project artwork", "license": "CC0-1.0", "assets": ledger}, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Generated {len(ledger)} CC0 product illustrations in assets/demo-products/")


if __name__ == "__main__":
    main()
