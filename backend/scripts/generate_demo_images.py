"""Generate unique, category-specific demonstration images for each of the 32 demo complaints.
Never reuses a pothole image for water, electricity, garbage, drainage, or public infrastructure.
"""
from pathlib import Path
import cv2
import numpy as np

OUT_DIR = Path(__file__).resolve().parents[1] / "uploads" / "demo"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def _base_canvas(bg_bgr, seed: int):
    rng = np.random.default_rng(seed)
    img = np.full((480, 640, 3), bg_bgr, dtype=np.uint8)
    noise = rng.integers(-14, 15, size=(480, 640, 3), dtype=np.int16)
    img = np.clip(img.astype(np.int16) + noise, 0, 255).astype(np.uint8)
    return img, rng


def _stamp_tag(img, category_label: str, code: str, accent_bgr):
    cv2.rectangle(img, (16, 16), (310, 56), (16, 36, 58), -1)
    cv2.rectangle(img, (16, 16), (310, 56), accent_bgr, 2)
    cv2.putText(img, f"{code} | {category_label}", (28, 43), cv2.FONT_HERSHEY_SIMPLEX, 0.56, (240, 248, 255), 2, cv2.LINE_AA)


def make_road(idx: int, path: Path):
    img, rng = _base_canvas((74, 78, 84), 100 + idx)
    # Road lane markings
    cv2.line(img, (55, 0), (40, 480), (215, 220, 225), 7)
    cv2.line(img, (585, 0), (600, 480), (200, 205, 210), 5)
    # Pothole / cracked asphalt unique per idx
    cx, cy = 280 + (idx % 3) * 35, 260 + (idx % 2) * 30
    rx, ry = 70 + (idx % 4) * 14, 48 + (idx % 3) * 10
    cv2.ellipse(img, (cx, cy), (rx + 12, ry + 10), (idx * 17) % 45, 0, 360, (42, 44, 48), -1)
    cv2.ellipse(img, (cx, cy), (rx, ry), (idx * 17) % 45, 0, 360, (118, 122, 128), -1)
    for _ in range(18):
        px = int(cx + rng.integers(-rx + 12, rx - 12))
        py = int(cy + rng.integers(-ry + 10, ry - 10))
        cv2.circle(img, (px, py), int(rng.integers(4, 11)), (62, 65, 70), -1)
    # Cracks
    for k in range(4):
        x2 = int(cx + rng.integers(-160, 160))
        y2 = int(cy + rng.integers(-120, 120))
        cv2.line(img, (cx, cy), (x2, y2), (35, 38, 42), 2)
    _stamp_tag(img, "ROAD & POTHOLE", f"DEMO-RD-{idx}", (0, 191, 166))
    cv2.imwrite(str(path), img)


def make_water(idx: int, path: Path):
    img, rng = _base_canvas((96, 102, 108), 200 + idx)
    # Curb & pipeline
    cv2.rectangle(img, (0, 0), (640, 110), (145, 150, 155), -1)
    pipe_y = 145 + (idx % 3) * 20
    cv2.rectangle(img, (40, pipe_y), (600, pipe_y + 34), (175, 130, 80), -1)
    cv2.rectangle(img, (295, pipe_y - 8), (335, pipe_y + 42), (120, 95, 65), -1)
    # Water pool & spray
    cv2.ellipse(img, (320, 330), (180 + (idx % 3) * 25, 85), 0, 0, 360, (190, 145, 75), -1)
    cv2.ellipse(img, (320, 330), (145, 60), 0, 0, 360, (225, 185, 115), -1)
    for _ in range(25):
        sx = int(315 + rng.integers(-35, 35))
        sy = int(pipe_y + 30 + rng.integers(0, 140))
        cv2.line(img, (315, pipe_y + 25), (sx, sy), (240, 215, 165), 2)
    _stamp_tag(img, "WATER LEAKAGE", f"DEMO-WT-{idx}", (235, 150, 40))
    cv2.imwrite(str(path), img)


def make_electricity(idx: int, path: Path):
    img, rng = _base_canvas((28, 36, 52), 300 + idx)  # Evening/dusk street scene
    # Street surface
    cv2.rectangle(img, (0, 330), (640, 480), (48, 52, 60), -1)
    # Pole & dead lamp / exposed box
    pole_x = 260 + (idx % 3) * 60
    cv2.rectangle(img, (pole_x, 70), (pole_x + 18, 380), (110, 118, 128), -1)
    cv2.line(img, (pole_x + 9, 80), (pole_x + 115, 62), (130, 138, 148), 8)
    # Unlit lamp head
    cv2.ellipse(img, (pole_x + 118, 68), (28, 12), 0, 0, 360, (70, 75, 85), -1)
    # Junction box / hanging wire
    cv2.rectangle(img, (pole_x - 12, 230), (pole_x + 30, 285), (75, 82, 92), -1)
    cv2.rectangle(img, (pole_x - 8, 235), (pole_x + 26, 280), (45, 50, 58), -1)
    # Warning spark/hazard indicator
    cv2.line(img, (pole_x + 18, 255), (pole_x + 65, 310), (35, 190, 245), 3)
    _stamp_tag(img, "ELECTRICITY & LIGHT", f"DEMO-EL-{idx}", (0, 175, 255))
    cv2.imwrite(str(path), img)


def make_garbage(idx: int, path: Path):
    img, rng = _base_canvas((112, 116, 118), 400 + idx)
    # Sidewalk & wall
    cv2.rectangle(img, (0, 0), (640, 170), (175, 178, 182), -1)
    cv2.rectangle(img, (0, 170), (640, 230), (138, 142, 146), -1)
    # Overflowing bin
    bx = 220 + (idx % 3) * 40
    cv2.rectangle(img, (bx, 150), (bx + 120, 310), (45, 125, 65), -1)
    cv2.rectangle(img, (bx - 6, 142), (bx + 126, 158), (35, 95, 50), -1)
    # Scattered waste bags & litter
    bag_colors = [(40, 45, 55), (65, 115, 165), (185, 190, 195), (50, 130, 145)]
    for b in range(14):
        px = int(bx - 70 + rng.integers(0, 280))
        py = int(285 + rng.integers(0, 120))
        rad = int(rng.integers(14, 30))
        col = bag_colors[b % len(bag_colors)]
        cv2.ellipse(img, (px, py), (rad, int(rad * 0.72)), int(rng.integers(0, 180)), 0, 360, col, -1)
    _stamp_tag(img, "GARBAGE & SANITATION", f"DEMO-GB-{idx}", (40, 190, 120))
    cv2.imwrite(str(path), img)


def make_drainage(idx: int, path: Path):
    img, rng = _base_canvas((82, 86, 90), 500 + idx)
    # Curb and clogged drain grate
    cv2.rectangle(img, (0, 0), (640, 120), (150, 154, 158), -1)
    gx, gy = 180 + (idx % 3) * 45, 155
    cv2.rectangle(img, (gx, gy), (gx + 190, gy + 95), (42, 46, 50), -1)
    for bar in range(gx + 15, gx + 185, 22):
        cv2.line(img, (bar, gy + 6), (bar, gy + 89), (110, 115, 120), 5)
    # Stagnant dark sewage/stormwater overflow
    cv2.ellipse(img, (320, 340), (220, 96), 0, 0, 360, (58, 72, 68), -1)
    cv2.ellipse(img, (320, 340), (170, 65), 0, 0, 360, (75, 92, 84), -1)
    _stamp_tag(img, "DRAINAGE & SEWAGE", f"DEMO-DR-{idx}", (80, 175, 245))
    cv2.imwrite(str(path), img)


def make_infra(idx: int, path: Path):
    img, rng = _base_canvas((120, 124, 128), 600 + idx)
    # Footpath tiles / bus shelter / bench damage
    for y in range(180, 480, 60):
        cv2.line(img, (0, y), (640, y), (92, 96, 100), 2)
    for x in range(0, 640, 80):
        cv2.line(img, (x, 180), (x, 480), (92, 96, 100), 2)
    # Broken slabs
    cv2.rectangle(img, (180 + idx * 25, 240), (380 + idx * 25, 360), (68, 72, 78), -1)
    cv2.line(img, (180 + idx * 25, 240), (380 + idx * 25, 360), (40, 42, 46), 4)
    cv2.line(img, (380 + idx * 25, 240), (180 + idx * 25, 360), (40, 42, 46), 4)
    _stamp_tag(img, "PUBLIC INFRASTRUCTURE", f"DEMO-IN-{idx}", (180, 130, 240))
    cv2.imwrite(str(path), img)


def make_repaired_after(path: Path, label: str = "REPAIRED SURFACE"):
    img, _ = _base_canvas((78, 82, 88), 999)
    cv2.line(img, (55, 0), (40, 480), (215, 220, 225), 7)
    cv2.rectangle(img, (205, 185), (435, 355), (54, 58, 64), -1)
    cv2.rectangle(img, (205, 185), (435, 355), (0, 191, 166), 2)
    _stamp_tag(img, label, "DEMO-AFTER", (16, 185, 165))
    cv2.imwrite(str(path), img)


if __name__ == "__main__":
    for i in range(1, 11):
        make_road(i, OUT_DIR / f"road_{i:02d}.jpg")
    for i in range(1, 8):
        make_water(i, OUT_DIR / f"water_{i:02d}.jpg")
    for i in range(1, 6):
        make_electricity(i, OUT_DIR / f"elec_{i:02d}.jpg")
    for i in range(1, 7):
        make_garbage(i, OUT_DIR / f"garbage_{i:02d}.jpg")
    for i in range(1, 7):
        make_drainage(i, OUT_DIR / f"drain_{i:02d}.jpg")
    for i in range(1, 5):
        make_infra(i, OUT_DIR / f"infra_{i:02d}.jpg")
    make_repaired_after(OUT_DIR / "after_repaired.jpg")
    print(f"Generated {len(list(OUT_DIR.glob('*.jpg')))} unique category-specific demo images in {OUT_DIR}")
