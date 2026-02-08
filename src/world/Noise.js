export class Noise {
    constructor(seed = 1337) {
        this.seed = seed;
    }

    hash(x, y) {
        let h = x * 374761393 + y * 668265263 + this.seed * 1442695041;
        h = (h ^ (h >> 13)) * 1274126177;
        return (h ^ (h >> 16)) >>> 0;
    }

    value(x, y) {
        return (this.hash(x, y) % 10000) / 10000;
    }

    smoothValue(x, y, scale) {
        const sx = Math.floor(x / scale);
        const sy = Math.floor(y / scale);
        const fx = (x / scale) - sx;
        const fy = (y / scale) - sy;

        const v00 = this.value(sx, sy);
        const v10 = this.value(sx + 1, sy);
        const v01 = this.value(sx, sy + 1);
        const v11 = this.value(sx + 1, sy + 1);

        const ix0 = v00 + (v10 - v00) * fx;
        const ix1 = v01 + (v11 - v01) * fx;
        return ix0 + (ix1 - ix0) * fy;
    }
}
