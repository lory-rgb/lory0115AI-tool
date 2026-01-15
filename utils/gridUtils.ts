
import { GridCell, GridState, Direction } from '../types';

/**
 * Converts HEX to RGBA string for consistency
 */
export const rgbToHex = (r: number, g: number, b: number): string => {
  return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
};

/**
 * Samples an image into a GridState using Nearest Neighbor
 */
export const sampleImageToGrid = (
  img: HTMLImageElement,
  gridX: number
): GridState => {
  const aspect = img.height / img.width;
  const gridY = Math.round(gridX * aspect);

  const canvas = document.createElement('canvas');
  canvas.width = gridX;
  canvas.height = gridY;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not get canvas context');

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, gridX, gridY);

  const imageData = ctx.getImageData(0, 0, gridX, gridY).data;
  const cells: GridCell[][] = [];

  for (let y = 0; y < gridY; y++) {
    const row: GridCell[] = [];
    for (let x = 0; x < gridX; x++) {
      const idx = (y * gridX + x) * 4;
      const r = imageData[idx];
      const g = imageData[idx + 1];
      const b = imageData[idx + 2];
      const a = imageData[idx + 3];

      const color = a < 128 ? 'TRANSPARENT' : rgbToHex(r, g, b);

      row.push({
        x,
        y,
        color,
        connections: { n: false, s: false, e: false, w: false },
        hasArrow: null,
      });
    }
    cells.push(row);
  }

  return { width: gridX, height: gridY, cells };
};

/**
 * Simple blob detection using flood fill
 */
export const detectBlobs = (grid: GridState): number[][] => {
  const visited = Array.from({ length: grid.height }, () => Array(grid.width).fill(false));
  const groups: number[][] = [];

  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const cell = grid.cells[y][x];
      if (!visited[y][x] && cell.color !== 'TRANSPARENT') {
        const group: number[] = [];
        const queue: [number, number][] = [[x, y]];
        const color = cell.color;
        visited[y][x] = true;

        while (queue.length > 0) {
          const [currX, currY] = queue.shift()!;
          group.push(currY * grid.width + currX);

          const neighbors = [
            [currX, currY - 1], [currX, currY + 1],
            [currX - 1, currY], [currX + 1, currY]
          ];

          for (const [nx, ny] of neighbors) {
            if (
              nx >= 0 && nx < grid.width &&
              ny >= 0 && ny < grid.height &&
              !visited[ny][nx] &&
              grid.cells[ny][nx].color === color
            ) {
              visited[ny][nx] = true;
              queue.push([nx, ny]);
            }
          }
        }
        groups.push(group);
      }
    }
  }
  return groups;
};

/**
 * Generates non-branching simple paths (snakes) for a group of cells.
 */
export const generateMazeForGroup = (
  grid: GridState,
  indices: number[],
  breakFactor: number,
  preferLongPaths: boolean
) => {
  const cellSet = new Set(indices);
  const visited = new Set<number>();
  
  const getPos = (idx: number) => ({ x: idx % grid.width, y: Math.floor(idx / grid.width) });
  const getIdx = (x: number, y: number) => y * grid.width + x;

  // Shuffle indices to start snakes at random locations
  const shuffledIndices = [...indices].sort(() => Math.random() - 0.5);

  for (const startIdx of shuffledIndices) {
    if (visited.has(startIdx)) continue;

    let currentIdx = startIdx;
    visited.add(currentIdx);
    
    // Grow snake forward
    let canMove = true;
    while (canMove) {
      const { x, y } = getPos(currentIdx);
      const neighbors = [
        { dir: 'n' as Direction, dx: 0, dy: -1 },
        { dir: 's' as Direction, dx: 0, dy: 1 },
        { dir: 'e' as Direction, dx: 1, dy: 0 },
        { dir: 'w' as Direction, dx: -1, dy: 0 }
      ].filter(n => {
        const nx = x + n.dx;
        const ny = y + n.dy;
        const idx = getIdx(nx, ny);
        return (
          nx >= 0 && nx < grid.width &&
          ny >= 0 && ny < grid.height &&
          cellSet.has(idx) &&
          !visited.has(idx)
        );
      });

      if (neighbors.length > 0) {
        // Randomly decide whether to "break" the path to create smaller segments
        // If preferLongPaths is true, we ignore breakFactor entirely.
        if (!preferLongPaths && Math.random() < breakFactor) {
          canMove = false;
          break;
        }

        // Selection strategy:
        // If preferLongPaths, we might want to pick a neighbor that itself has FEWER neighbors 
        // (Warnsdorff's rule style) to avoid getting trapped in the middle of a blob.
        let next;
        if (preferLongPaths) {
          neighbors.sort((a, b) => {
            const countNeighbors = (n: typeof a) => {
              const nx = x + n.dx;
              const ny = y + n.dy;
              return [
                { dx: 0, dy: -1 }, { dx: 0, dy: 1 }, { dx: 1, dy: 0 }, { dx: -1, dy: 0 }
              ].filter(nn => {
                const nnx = nx + nn.dx;
                const nny = ny + nn.dy;
                const nidx = getIdx(nnx, nny);
                return nnx >= 0 && nnx < grid.width && nny >= 0 && nny < grid.height && cellSet.has(nidx) && !visited.has(nidx);
              }).length;
            };
            return countNeighbors(a) - countNeighbors(b);
          });
          next = neighbors[0];
        } else {
          next = neighbors[Math.floor(Math.random() * neighbors.length)];
        }

        const nx = x + next.dx;
        const ny = y + next.dy;
        const nextIdx = getIdx(nx, ny);

        // Connect
        grid.cells[y][x].connections[next.dir] = true;
        const oppDir: Direction = next.dir === 'n' ? 's' : next.dir === 's' ? 'n' : next.dir === 'e' ? 'w' : 'e';
        grid.cells[ny][nx].connections[oppDir] = true;

        visited.add(nextIdx);
        currentIdx = nextIdx;
      } else {
        canMove = false;
      }
    }
  }

  cleanShortPaths(grid, indices);
};

const cleanShortPaths = (grid: GridState, indices: number[]) => {
  const visited = new Set<number>();
  for (const idx of indices) {
    if (visited.has(idx)) continue;
    
    const path: number[] = [];
    const stack = [idx];
    visited.add(idx);

    while (stack.length > 0) {
      const currIdx = stack.pop()!;
      path.push(currIdx);
      const { x, y } = { x: currIdx % grid.width, y: Math.floor(currIdx / grid.width) };
      const cell = grid.cells[y][x];

      const neighbors = [
        { dir: 'n' as Direction, dx: 0, dy: -1 },
        { dir: 's' as Direction, dx: 0, dy: 1 },
        { dir: 'e' as Direction, dx: 1, dy: 0 },
        { dir: 'w' as Direction, dx: -1, dy: 0 }
      ];

      for (const n of neighbors) {
        const nx = x + n.dx;
        const ny = y + n.dy;
        const nIdx = ny * grid.width + nx;
        if (cell.connections[n.dir] && !visited.has(nIdx)) {
          visited.add(nIdx);
          stack.push(nIdx);
        }
      }
    }

    // Remove tiny paths that look like noise (less than 2 cells long)
    if (path.length < 2) {
      for (const pIdx of path) {
        const { x, y } = { x: pIdx % grid.width, y: Math.floor(pIdx / grid.width) };
        grid.cells[y][x].connections = { n: false, s: false, e: false, w: false };
      }
    }
  }
};
