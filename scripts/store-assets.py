"""Generate monochrome PNG icon layers using only Python standard library."""
import pathlib
import struct
import zlib

out = pathlib.Path("release/assets")
def png(path, n, pixel):
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    raw = b"".join(b"\0" + bytes(c for x in range(n) for c in pixel(x, y)) for y in range(n))
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", n,n,8,6,0,0,0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))
# Each lit cell expands to a complete 2x2 block, as required by the portal.
grid = [
    "............",
    "........#...",
    ".........#..",
    "......#####.",
    "......#..#..",
    "......#.#...",
    "....###.....",
    "....#.......",
    "....#.......",
    ".####.......",
    ".#..........",
    "............",
]
def foreground(x,y):
    return (255,255,255,255 if grid[y//2][x//2]=="#" else 0)
png(out/"icon-foreground.png",24,foreground)
png(out/"icon-background.png",256,lambda x,y: (34,34,34,255))
