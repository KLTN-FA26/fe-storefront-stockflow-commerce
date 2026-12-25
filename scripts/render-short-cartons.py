"""Two deliveries of twenty cartons as the warehouse stacks them, one carton short and three short, for the returns page.

    python scripts/render-short-cartons.py [draft]

A small renderer: boxes of kraft board under one large soft lamp, on ground of the page's own brick, whose light comes
back on them. The boxes are opaque in the picture, the ground is clear and carries only their shadow. A place where a
carton is missing is marked by its edges, dashed. Needs numpy and Pillow; about a minute.
"""

import pathlib
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public/print"
DRAFT = "draft" in sys.argv
F = np.float32

COLUMNS, ROWS = 5, 4
W, H, D = 0.42, 0.355, 0.5
GAP = 0.004
BRICK = (np.array([0xA9, 0x3A, 0x22]) / 255) ** 2.2
SIZE = (700, 500) if DRAFT else (1500, 1072)
PASSES = 2 if DRAFT else 4
LAMP, AIR = (12, 12) if DRAFT else (36, 36)

EYE = np.array([2.75, 2.35, 7.3], F)
AT = np.array([0.06, 0.70, -0.2], F)
FOCUS = 2.98


def camera():
    ahead = AT - EYE
    ahead /= np.linalg.norm(ahead)
    right = np.cross(ahead, [0, 1, 0])
    right /= np.linalg.norm(right)
    return ahead, right, np.cross(right, ahead)


def project(points):
    ahead, right, up = camera()
    away = np.asarray(points, F) - EYE
    deep = away @ ahead
    x = SIZE[0] / 2 + (away @ right) / deep * FOCUS * SIZE[0]
    y = SIZE[1] / 2 - (away @ up) / deep * FOCUS * SIZE[0]
    return np.stack([x, y], -1)


def stack(missing):
    """Centre, half size and turn of every carton; none stands quite straight, the upper ones least."""
    rng = np.random.default_rng(11)
    boxes = []
    for row in range(ROWS):
        for column in range(COLUMNS):
            slack = rng.normal(size=4)
            if row == ROWS - 1 and column >= COLUMNS - missing:
                continue
            boxes.append(
                (
                    (column - (COLUMNS - 1) / 2) * (W + GAP) + 0.0012 * slack[0],
                    H / 2 + row * (H + 0.0008),
                    -D / 2 + 0.006 * slack[1],
                    0.005 * slack[2],
                    row * COLUMNS + column,
                )
            )
    return np.array(boxes, F)


HALF = np.array([W / 2 - 0.0015, H / 2 - 0.0006, D / 2 - 0.002], F)


def turned(box, points, directions):
    """Points and directions in a carton's own frame."""
    c, s = np.cos(box[3]), np.sin(box[3])
    p = points - box[:3]
    return (
        (c * p[..., 0] - s * p[..., 2], p[..., 1], s * p[..., 0] + c * p[..., 2]),
        (
            c * directions[..., 0] - s * directions[..., 2],
            directions[..., 1],
            s * directions[..., 0] + c * directions[..., 2],
        ),
    )


def nearest(boxes, points, directions):
    """How far the first carton on each ray is, and which; infinity where there is none."""
    far = np.full(points.shape[:-1], np.inf, F)
    which = np.full(points.shape[:-1], -1, np.int16)
    for at, box in enumerate(boxes):
        p, d = turned(box, points, directions)
        enter, leave = -np.inf, np.inf
        for axis in range(3):
            inverse = 1 / np.where(np.abs(d[axis]) < 1e-7, 1e-7, d[axis])
            a, b = (-HALF[axis] - p[axis]) * inverse, (HALF[axis] - p[axis]) * inverse
            enter, leave = np.maximum(enter, np.minimum(a, b)), np.minimum(leave, np.maximum(a, b))
        hit = (enter < leave) & (enter > 1e-4) & (enter < far)
        far[hit], which[hit] = enter[hit], at
    return far, which


# One lamp, as wide as a window, high on the left before the stack.
LAMP_AT = np.array([-2.9, 3.7, 3.4], F)
LAMP_TO = np.array([0.1, 0.6, -0.1], F)
LAMP_WIDE = 1.15


def lit(boxes, points, normals, rng):
    """The light that falls on points: from the lamp, from the room, and back from the ground and other cartons."""
    count = len(points)
    axis = LAMP_AT - LAMP_TO
    axis /= np.linalg.norm(axis)
    side = np.cross([0, 1, 0], axis)
    side /= np.linalg.norm(side)
    over = np.cross(axis, side)
    light = np.zeros((count, 3), F)
    start = points + normals * 4e-4
    grid = int(np.ceil(np.sqrt(LAMP)))
    for sample in range(LAMP):
        u = ((sample % grid) + rng.random(count, F)) / grid * 2 - 1
        v = ((sample // grid) + rng.random(count, F)) / np.ceil(LAMP / grid) * 2 - 1
        to = LAMP_AT + LAMP_WIDE * (u[:, None] * side + v[:, None] * over) - points
        away = np.linalg.norm(to, axis=1, keepdims=True)
        to = (to / away).astype(F)
        falls = np.einsum("ij,ij->i", to, normals).clip(0) * (to @ axis).clip(0) / away[:, 0] ** 2
        need = falls > 0
        seen = np.zeros(count, F)
        if need.any():
            far, _ = nearest(boxes, start[need], to[need])
            seen[need] = np.isinf(far)
        light += (falls * seen)[:, None] * np.array([1, 0.965, 0.9], F) * (26 / LAMP)
    a = np.where(np.abs(normals[:, :1]) > 0.7, np.array([[0, 1, 0]], F), np.array([[1, 0, 0]], F))
    s = np.cross(a, normals)
    s /= np.linalg.norm(s, axis=1, keepdims=True)
    t = np.cross(normals, s)
    for sample in range(AIR):
        turn = 2 * np.pi * ((sample + rng.random(count, F)) / AIR)
        out = np.sqrt((sample * 0.618034 + rng.random(count, F) * 0.5) % 1)
        rise = np.sqrt(1 - out**2)
        to = (out * np.cos(turn))[:, None] * s + (out * np.sin(turn))[:, None] * t + rise[:, None] * normals
        to = to.astype(F)
        far, _ = nearest(boxes, start, to)
        open_air = np.isinf(far)
        # The room: pale above and before the stack, the brick of the paper ground below and behind.
        high = np.clip(to[:, 1] * 1.4 + 0.25, 0, 1)
        before = np.clip(to[:, 2] * 0.8 + 0.55, 0, 1)
        pale = (0.34 + 0.5 * high * before)[:, None] * np.array([1, 0.97, 0.93], F)
        brick = BRICK.astype(F) * 1.25
        below = np.clip(0.5 - to[:, 1] * 6, 0, 1) * 1.0
        behind = np.clip(-to[:, 2] * 1.6 + 0.1, 0, 1) * 0.8
        cast = np.maximum(below, behind)[:, None]
        room = pale * (1 - cast) + brick * cast
        near = np.array([0.30, 0.17, 0.085], F) * np.clip(far, 0.02, 0.35)[:, None] * 1.5
        light += np.where(open_air[:, None], room, near) * (1 / AIR)
    return light


def pictures():
    """What is on the faces: the board, the tape, the label and the marks, all as light they give back."""
    board = np.asarray(Image.open(OUT / "stock-kraft.webp").convert("RGB"), F) / 255
    rng = np.random.default_rng(5)
    label = Image.new("RGB", (520, 360), (250, 248, 243))
    pen = ImageDraw.Draw(label)
    dark, grey = (40, 30, 26), (128, 118, 110)
    pen.rectangle((34, 34, 250, 66), fill=dark)
    for at, long in ((92, 400), (122, 330), (152, 372)):
        pen.rectangle((34, at, 34 + long, at + 13), fill=grey)
    x = 34
    while x < 470:
        wide = int(rng.choice([4, 4, 7, 11]))
        pen.rectangle((x, 206, x + wide - 1, 318), fill=dark)
        x += wide + int(rng.choice([4, 7, 9]))
    marks = Image.new("L", (420, 420), 0)
    pen = ImageDraw.Draw(marks)
    for left in (40, 230):
        middle = left + 75
        pen.polygon([(middle, 20), (left + 150, 130), (left, 130)], fill=255)
        pen.rectangle((middle - 25, 128, middle + 25, 330), fill=255)
    pen.rectangle((20, 364, 400, 400), fill=255)
    return board, np.asarray(label, F) / 255, np.asarray(marks, F) / 255


def sample(picture, u, v, repeat=False):
    high, wide = picture.shape[:2]
    x, y = u * wide - 0.5, v * high - 0.5
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - x0).astype(F), (y - y0).astype(F)
    if picture.ndim == 3:
        fx, fy = fx[:, None], fy[:, None]

    def at(yy, xx):
        if repeat:
            return picture[yy % high, xx % wide]
        return picture[yy.clip(0, high - 1), xx.clip(0, wide - 1)]

    return (at(y0, x0) * (1 - fx) + at(y0, x0 + 1) * fx) * (1 - fy) + (
        at(y0 + 1, x0) * (1 - fx) + at(y0 + 1, x0 + 1) * fx
    ) * fy


def face_colour(ids, local, face, art):
    """What a face gives back at a point of it, each carton cut from another piece of board."""
    board, label, marks = art
    x, y, z = local
    seed = np.stack([np.sin(ids * 12.9898 + k * 78.233) * 43758.5453 % 1 for k in range(6)], 1).astype(F)
    u = np.where(face == 0, z, x)
    v = np.where(face == 1, z, y)
    colour = sample(board, u * 1.55 + seed[:, 0] * 7, v * 1.55 + seed[:, 1] * 7, True) ** 2.2
    # The flutes under the liner: faint bands across the board, and every sheet a shade of its own.
    bands = 0.016 * np.sin(u * 620 + 2 * np.sin(v * 9)) + 0.02 * np.sin(u * 47 + seed[:, 2] * 40) * np.sin(u * 21 + 3)
    shade = 1 + bands + (seed[:, 3] - 0.5) * 0.11
    colour = colour * shade[:, None] * np.array([1, 0.985, 0.96], F)
    # Handled edges are a little paler, and the cut of the board shows.
    inside = np.minimum(np.where(face == 0, D / 2 - np.abs(z), W / 2 - np.abs(x)), np.where(face == 1, D / 2 - np.abs(z), H / 2 - np.abs(y)))
    worn = np.exp(-((inside / 0.0035) ** 2)) * (0.10 + 0.10 * np.sin(u * 90 + v * 70 + seed[:, 4] * 9))
    colour = colour * (1 + worn)[:, None]
    front, top = face == 2, face == 1
    # Clear tape over the seam of the lid, and a hand's breadth down the front.
    strip = np.abs(x + (seed[:, 5] - 0.5) * 0.006) < 0.03
    taped = strip & (top | (front & (y > H / 2 - 0.072 - 0.01 * seed[:, 2])))
    colour = np.where(taped[:, None], colour * np.array([0.66, 0.54, 0.36], F) + np.array([0.07, 0.05, 0.026], F), colour)
    seam = top & (np.abs(x) < 0.0012)
    colour = np.where(seam[:, None], colour * 0.5, colour)
    # Ink soaks into the board; the label lies on it.
    mu, mv = (x + W / 2 - 0.035) / 0.075, (H / 2 - y - 0.245) / 0.075
    inked = front & (mu > 0) & (mu < 1) & (mv > 0) & (mv < 1)
    ink = np.where(inked, sample(marks, mu, mv), 0)[:, None]
    colour = colour * (1 - ink * (1 - np.array([0.16, 0.12, 0.11], F)))
    tilt = (seed[:, 4] - 0.5) * 0.07
    cx, cy = x - 0.098 - (seed[:, 0] - 0.5) * 0.012, -(y + 0.072 + (seed[:, 1] - 0.5) * 0.012)
    lu, lv = (cx * np.cos(tilt) + cy * np.sin(tilt)) / 0.135 + 0.5, (cy * np.cos(tilt) - cx * np.sin(tilt)) / 0.094 + 0.5
    stuck = front & (lu > 0) & (lu < 1) & (lv > 0) & (lv < 1)
    return np.where(stuck[:, None], sample(label, lu, lv) ** 2.2 * 0.93, colour)


def rows(job):
    """One band of the picture, `PASSES` times over with the rays a little beside, and the mean of it."""
    missing, top, foot, seed = job
    rng = np.random.default_rng(seed)
    boxes, art = stack(missing), pictures()
    ahead, right, up = camera()
    y, x = np.mgrid[top:foot, 0 : SIZE[0]].astype(F)
    total = np.zeros((*x.shape, 4), F)
    for _ in range(PASSES):
        px = (x + rng.random(x.shape, F) - SIZE[0] / 2) / (FOCUS * SIZE[0])
        py = -(y + rng.random(x.shape, F) - SIZE[1] / 2) / (FOCUS * SIZE[0])
        to = ahead + px[..., None] * right + py[..., None] * up
        to = (to / np.linalg.norm(to, axis=-1, keepdims=True)).astype(F).reshape(-1, 3)
        eye = np.broadcast_to(EYE, to.shape).astype(F)
        far, which = nearest(boxes, eye, to)
        value = np.zeros((len(to), 4), F)
        on = np.flatnonzero(which >= 0)
        if len(on):
            hit = eye[on] + to[on] * far[on, None]
            normal, colour = np.zeros((len(on), 3), F), np.zeros((len(on), 3), F)
            for at in np.unique(which[on]):
                mine = which[on] == at
                box = boxes[at]
                local, _ = turned(box, hit[mine], to[on][mine])
                share = np.stack([np.abs(local[k]) / HALF[k] for k in range(3)], 1)
                face = share.argmax(1)
                own = np.zeros((mine.sum(), 3), F)
                own[np.arange(len(face)), face] = np.sign(np.stack(local, 1)[np.arange(len(face)), face])
                c, s = np.cos(box[3]), np.sin(box[3])
                normal[mine] = np.stack([c * own[:, 0] + s * own[:, 2], own[:, 1], -s * own[:, 0] + c * own[:, 2]], 1)
                colour[mine] = face_colour(np.full(len(face), box[4] + 1.0), local, face, art)
            value[on, :3] = colour * lit(boxes, hit, normal, rng)
            value[on, 3] = 1
        down = np.flatnonzero((which < 0) & (to[:, 1] < -1e-3))
        reach = -EYE[1] / to[down, 1]
        ground = eye[down] + to[down] * reach[:, None]
        near = (np.abs(ground[:, 0]) < 2.3) & (ground[:, 2] > -2.6) & (ground[:, 2] < 1.3)
        down, ground = down[near], ground[near]
        if len(down):
            level = np.broadcast_to(np.array([0, 1, 0], F), ground.shape)
            state = rng.bit_generator.state
            with_boxes = lit(boxes, ground, level, rng).mean(1)
            rng.bit_generator.state = state
            without = lit(boxes[:0], ground, level, rng).mean(1)
            # Toward the edge of what is looked at the shadow runs out: no line may show where it stops being counted.
            ends = np.clip((2.3 - np.abs(ground[:, 0])) / 0.7, 0, 1) * np.clip((ground[:, 2] + 2.6) / 1.4, 0, 1)
            ends = ends * np.clip((1.3 - ground[:, 2]) / 0.6, 0, 1)
            value[down, 3] = np.clip(1 - with_boxes / without - 0.015, 0, 1) * ends**1.5
        total += value.reshape(total.shape)
    return top, total / PASSES


def outline(missing):
    """The places left empty: their front, and what one would see of their lid and side."""
    size = 4
    layer = Image.new("L", (SIZE[0] * size, SIZE[1] * size), 0)
    pen = ImageDraw.Draw(layer)
    low, high = (ROWS - 1) * (H + 0.0008) + 0.006, ROWS * H + 0.002

    def dashes(a, b):
        a, b = project([a, b]) * size
        long = np.linalg.norm(b - a)
        count = max(3, round(long / (SIZE[0] * size * 0.0125)))
        for at in range(count):
            p, q = a + (b - a) * (at + 0.21) / count, a + (b - a) * (at + 0.79) / count
            pen.line([tuple(p), tuple(q)], fill=255, width=round(SIZE[0] * size * 0.0021))

    left = (COLUMNS / 2 - missing) * (W + GAP) + 0.006
    right = COLUMNS / 2 * (W + GAP) - 0.002
    for at in range(missing + 1):
        x = left + (right - left) * at / missing
        dashes((x, low, 0), (x, high, 0))
        dashes((x, high, 0), (x, high, -D))
    for at in range(missing):
        a, b = left + (right - left) * at / missing, left + (right - left) * (at + 1) / missing
        for z, y in ((0, low), (0, high), (-D, high)):
            dashes((a, y, z), (b, y, z))
    dashes((right, low, 0), (right, low, -D))
    dashes((right, low, -D), (right, high, -D))
    return np.asarray(layer.resize(SIZE, Image.LANCZOS), F) / 255


def picture(missing, pool):
    band = 32
    jobs = [(missing, top, min(top + band, SIZE[1]), missing * 1000 + top) for top in range(0, SIZE[1], band)]
    whole = np.zeros((SIZE[1], SIZE[0], 4), F)
    for top, part in pool.imap_unordered(rows, jobs):
        whole[top : top + len(part)] = part
    boxes = whole[..., :3].sum(-1) > 0
    # The shadow is gone before the picture ends, else its edge would stand on the page.
    x, y = np.arange(SIZE[0]) / SIZE[0], np.arange(SIZE[1]) / SIZE[1]
    ends = np.clip(np.minimum(x, 1 - x) / 0.1, 0, 1)[None] * np.clip((1 - y) / 0.05, 0, 1)[:, None]
    cover = np.where(boxes, whole[..., 3], whole[..., 3] * ends**1.5)
    light = whole[..., :3] / np.maximum(cover, 1e-3)[..., None]
    # Whites give way softly, as film does.
    light = np.where(boxes[..., None], light * 1.02, 0)
    light = light * (1 + light / 3.2) / (1 + light)
    colour = np.clip(light * 1.18, 0, 1) ** (1 / 2.2)
    shadow = np.array([30, 8, 3], F) / 255
    colour = np.where(boxes[..., None], colour, shadow)
    line = outline(missing)[..., None] * 0.95
    paper = np.array([0xF4, 0xEF, 0xE5], F) / 255
    alpha = line + cover[..., None] * (1 - line)
    colour = (paper * line + colour * cover[..., None] * (1 - line)) / np.maximum(alpha, 1e-3)
    return Image.fromarray((np.dstack([colour, alpha]) * 255).round().clip(0, 255).astype(np.uint8))


if __name__ == "__main__":
    with Pool(6) as pool:
        for short in (1, 3):
            made = picture(short, pool)
            if DRAFT:
                made.save(sys.argv[2] + f"/short-{short}.png")
            else:
                made.save(OUT / f"cartons-short-{short}.webp", quality=88, alpha_quality=95, method=6)
