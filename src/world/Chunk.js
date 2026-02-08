export class Chunk {
    constructor(cx, cy, size) {
        this.cx = cx;
        this.cy = cy;
        this.size = size;
        this.tiles = [];
        this.spawnPoints = [];
    }
}
