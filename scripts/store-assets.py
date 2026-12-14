"""Generate monochrome PNG icon layers using only Python standard library."""
import pathlib
import struct
import zlib
import math

out = pathlib.Path("release/assets")
def png(path, n, pixel):
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    raw = b"".join(b"\0" + bytes(c for x in range(n) for c in pixel(x, y)) for y in range(n))
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", n,n,8,6,0,0,0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))
segments = [((4,18),(9,18)),((9,18),(9,13)),((9,13),(14,13)),((14,13),(14,8)),((14,8),(20,8)),((16,4),(20,8)),((20,8),(16,12))]
def dist(x,y,a,b):
    dx,dy=b[0]-a[0],b[1]-a[1]
    t=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)))
    return math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)
def foreground(x,y):
    hits=sum(min(dist(x+(i+.5)/4,y+(j+.5)/4,a,b) for a,b in segments)<=1.25 for i in range(4) for j in range(4))
    return (255,255,255,round(255*hits/16))
png(out/"icon-foreground.png",24,foreground)
png(out/"icon-background.png",256,lambda x,y: (51,51,51,255) if 224<=x+y<=288 else (34,34,34,255))
