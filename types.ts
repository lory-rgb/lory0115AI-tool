
export type Direction = 'n' | 's' | 'e' | 'w';

export interface Connections {
  n: boolean;
  s: boolean;
  e: boolean;
  w: boolean;
}

export interface GridCell {
  x: number;
  y: number;
  color: string;
  connections: Connections;
  hasArrow?: Direction | null;
  groupId?: number;
}

export interface GridState {
  width: number;
  height: number;
  cells: GridCell[][];
}

export interface ViewConfig {
  gridX: number;
  lineWidth: number; // 0.1 to 1.0
  breakFactor: number; // 0 to 1.0
  smoothness: number; // 0 to 1.0
  arrowSize: number;
  showGrid: boolean;
  editMode: boolean;
  preferOutline: boolean;
  preferLongPaths: boolean;
}
