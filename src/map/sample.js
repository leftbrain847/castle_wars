// Reading the grid between its points. Nothing here allocates.
export function samplers(h, n, size, cell, level) {
  const half = size / 2;
  // rise over run at a grid point, from its neighbours
  const steepness = (i, j) => {
    const i0 = i > 0 ? i - 1 : i, i1 = i < n - 1 ? i + 1 : i;
    const j0 = j > 0 ? j - 1 : j, j1 = j < n - 1 ? j + 1 : j;
    const gx = (h[j * n + i1] - h[j * n + i0]) / ((i1 - i0) * cell);
    const gz = (h[j1 * n + i] - h[j0 * n + i]) / ((j1 - j0) * cell);
    return Math.sqrt(gx * gx + gz * gz);
  };
  const clamp = (v) => Math.max(0, Math.min(n - 1, (v + half) / cell));

  const height = (x, z) => {
    const fx = clamp(x), fz = clamp(z);
    const i = Math.min(n - 2, Math.floor(fx)), j = Math.min(n - 2, Math.floor(fz));
    const u = fx - i, v = fz - j, k = j * n + i;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + n] * (1 - u) + h[k + n + 1] * u) * v;
  };
  const slope = (x, z) => {
    const fx = clamp(x), fz = clamp(z);
    const i = Math.min(n - 2, Math.floor(fx)), j = Math.min(n - 2, Math.floor(fz));
    const u = fx - i, v = fz - j;
    return (steepness(i, j) * (1 - u) + steepness(i + 1, j) * u) * (1 - v)
      + (steepness(i, j + 1) * (1 - u) + steepness(i + 1, j + 1) * u) * v;
  };
  const isWater = (x, z) => height(x, z) < level;
  return { height, slope, isWater, steepness };
}
