import { BoardCoordinate } from '../level-document';

export interface GridTopology {
  name(): string;
  rotationCount(): number;
  neighbors(coordinate: BoardCoordinate): readonly BoardCoordinate[];
  rotate(coordinate: BoardCoordinate): BoardCoordinate;
  distance(coordinate: BoardCoordinate): number;
  validCoordinate(coordinate: BoardCoordinate): boolean;
}

const HEX_DIRECTIONS: readonly (readonly [number, number])[] = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

// Adapted from: Red Blob Games, "Hexagonal Grids", https://www.redblobgames.com/grids/hexagons/
/** Axial coordinates on a hexagonal grid: six neighbours and six rotations. */
export class HexTopology implements GridTopology {
  public name(): string {
    return 'hex';
  }

  public rotationCount(): number {
    return 6;
  }

  public neighbors([q, r]: BoardCoordinate): readonly BoardCoordinate[] {
    return HEX_DIRECTIONS.map(([dq, dr]) => [q + dq, r + dr]);
  }

  public rotate([q, r]: BoardCoordinate): BoardCoordinate {
    return [-r, q + r];
  }

  public distance([q, r]: BoardCoordinate): number {
    return (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
  }

  public validCoordinate(coordinate: BoardCoordinate): boolean {
    return coordinate.length === 2 && coordinate.every((value) => Number.isInteger(value));
  }
}

export const SUPPORTED_TOPOLOGIES: Readonly<Record<string, GridTopology>> = Object.freeze({
  hex: new HexTopology(),
});

export function coordinateKey(coordinate: BoardCoordinate): string {
  return coordinate.join(',');
}

export function isConnected(topology: GridTopology, cells: readonly BoardCoordinate[]): boolean {
  if (cells.length === 0) {
    return false;
  }

  const cellSet = new Set(cells.map(coordinateKey));
  const seen = new Set<string>([coordinateKey(cells[0])]);
  const stack: BoardCoordinate[] = [cells[0]];

  while (stack.length > 0) {
    const current = stack.pop() as BoardCoordinate;
    for (const neighbor of topology.neighbors(current)) {
      const key = coordinateKey(neighbor);
      if (cellSet.has(key) && !seen.has(key)) {
        seen.add(key);
        stack.push(neighbor);
      }
    }
  }

  return seen.size === cellSet.size;
}

export function hasHole(topology: GridTopology, cells: readonly BoardCoordinate[]): boolean {
  const figure = new Set(cells.map(coordinateKey));
  const radius = Math.max(...cells.map((cell) => topology.distance(cell))) + 1;
  const inRegion = (coordinate: BoardCoordinate): boolean =>
    topology.distance(coordinate) <= radius;

  const outside = new Set<string>();
  const stack: BoardCoordinate[] = [];

  for (let q = -radius; q <= radius; q += 1) {
    for (let r = -radius; r <= radius; r += 1) {
      const coordinate: BoardCoordinate = [q, r];
      if (topology.distance(coordinate) === radius) {
        outside.add(coordinateKey(coordinate));
        stack.push(coordinate);
      }
    }
  }

  while (stack.length > 0) {
    const current = stack.pop() as BoardCoordinate;
    for (const neighbor of topology.neighbors(current)) {
      const key = coordinateKey(neighbor);
      if (inRegion(neighbor) && !figure.has(key) && !outside.has(key)) {
        outside.add(key);
        stack.push(neighbor);
      }
    }
  }

  for (let q = -radius; q <= radius; q += 1) {
    for (let r = -radius; r <= radius; r += 1) {
      const coordinate: BoardCoordinate = [q, r];
      const key = coordinateKey(coordinate);
      if (inRegion(coordinate) && !figure.has(key) && !outside.has(key)) {
        return true;
      }
    }
  }

  return false;
}

export function normalizeShape(cells: readonly BoardCoordinate[]): string {
  const sorted = [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const origin = sorted[0];
  return JSON.stringify(sorted.map((cell) => cell.map((value, idx) => value - origin[idx] + 0)));
}
