export function stepGridToNextGuide(grid, axis, direction, colGuidesX, rowGuidesY, pageBounds) {
  const next = {
    x: grid.x,
    y: grid.y,
    w: grid.w,
    h: grid.h
  };

  if (axis === "w" && Array.isArray(colGuidesX) && colGuidesX.length > 1) {
    const currentRight = next.x + next.w;
    const targets = colGuidesX.filter(function (gx) {
      return direction > 0 ? gx > currentRight + 2 : gx < currentRight - 2;
    });
    const targetRight = direction > 0 ? targets[0] : targets[targets.length - 1];
    const minColW = Math.abs(colGuidesX[1] - colGuidesX[0]) || 60;

    if (typeof targetRight === "number") {
      next.w = Math.max(minColW, targetRight - next.x);
    }
  }

  if (axis === "h" && Array.isArray(rowGuidesY) && rowGuidesY.length > 1) {
    const currentBottom = next.y + next.h;
    const targets = rowGuidesY.filter(function (gy) {
      return direction > 0 ? gy > currentBottom + 2 : gy < currentBottom - 2;
    });
    const targetBottom = direction > 0 ? targets[0] : targets[targets.length - 1];
    const maxBottom = pageBounds && typeof pageBounds.bottom === "number" ? pageBounds.bottom : currentBottom + 400;

    if (typeof targetBottom === "number") {
      next.h = Math.min(maxBottom - next.y, Math.max(40, targetBottom - next.y));
    }
  }

  return next;
}

export function resolveGridCollisions(grids, activeId, gap) {
  const safeGap = typeof gap === "number" ? gap : 8;
  const sorted = grids
    .map(function (g) {
      return Object.assign({}, g);
    })
    .sort(function (a, b) {
      return a.y - b.y || a.x - b.x;
    });

  for (let i = 0; i < sorted.length; i += 1) {
    const a = sorted[i];
    for (let j = 0; j < sorted.length; j += 1) {
      if (i === j) {
        continue;
      }
      const b = sorted[j];
      const overlapX = a.x < b.x + b.w + safeGap && a.x + a.w + safeGap > b.x;
      const overlapY = a.y < b.y + b.h + safeGap && a.y + a.h + safeGap > b.y;

      if (overlapX && overlapY) {
        if (b.id === activeId) {
          a.y = b.y + b.h + safeGap;
        } else {
          b.y = a.y + a.h + safeGap;
        }
      }
    }
  }

  return sorted;
}

