
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GridState, ViewConfig, GridCell, Direction } from './types';
import { sampleImageToGrid, detectBlobs, generateMazeForGroup } from './utils/gridUtils';
import ControlPanel from './components/ControlPanel';

const App: React.FC = () => {
  const [grid, setGrid] = useState<GridState | null>(null);
  const [config, setConfig] = useState<ViewConfig>({
    gridX: 80,
    lineWidth: 0.4,
    breakFactor: 0.15,
    smoothness: 0.5,
    arrowSize: 1.8,
    showGrid: false,
    editMode: false,
    preferOutline: true,
    preferLongPaths: false,
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [lastMouse, setLastMouse] = useState({ x: 0, y: 0 });
  const [lastEditCell, setLastEditCell] = useState<{x: number, y: number} | null>(null);
  const [drawingColor, setDrawingColor] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceImage = useRef<HTMLImageElement | null>(null);
  const cellSize = 12;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        sourceImage.current = img;
        const initialGrid = sampleImageToGrid(img, config.gridX);
        setGrid(initialGrid);
        setOffset({ 
          x: (window.innerWidth - 320) / 2 - (initialGrid.width * cellSize) / 2, 
          y: window.innerHeight / 2 - (initialGrid.height * cellSize) / 2 
        });
        setScale(1.2);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = () => {
    if (!sourceImage.current || !grid) return;
    setIsProcessing(true);

    setTimeout(() => {
      const newGrid = sampleImageToGrid(sourceImage.current!, config.gridX);
      const blobs = detectBlobs(newGrid);
      blobs.forEach(blobIndices => {
        generateMazeForGroup(newGrid, blobIndices, config.breakFactor, config.preferLongPaths);
      });
      setGrid(newGrid);
      setIsProcessing(false);
    }, 50);
  };

  const findNearestColor = (gx: number, gy: number, currentGrid: GridState): string | null => {
    let minDist = Infinity;
    let nearestColor: string | null = null;

    for (let y = 0; y < currentGrid.height; y++) {
      for (let x = 0; x < currentGrid.width; x++) {
        const color = currentGrid.cells[y][x].color;
        if (color !== 'TRANSPARENT') {
          const dist = Math.abs(x - gx) + Math.abs(y - gy);
          if (dist < minDist) {
            minDist = dist;
            nearestColor = color;
          }
        }
      }
    }
    return nearestColor;
  };

  const handleAddArrows = () => {
    if (!grid) return;
    const newGrid = { ...grid };
    
    // 1. Reset all arrows
    newGrid.cells.forEach(row => row.forEach(cell => cell.hasArrow = null));

    const visited = new Set<string>();
    interface PathInfo {
      endpoints: {x: number, y: number}[];
    }
    const paths: PathInfo[] = [];
    
    // 2. Traversal to find all connected path components and their endpoints
    for (let y = 0; y < newGrid.height; y++) {
      for (let x = 0; x < newGrid.width; x++) {
        const key = `${x},${y}`;
        const cell = newGrid.cells[y][x];
        const activeDirs = (Object.keys(cell.connections) as Array<Direction>).filter(d => cell.connections[d]);
        
        if (activeDirs.length > 0 && !visited.has(key)) {
          const component: {x: number, y: number}[] = [];
          const stack: {x: number, y: number}[] = [{x, y}];
          visited.add(key);

          while (stack.length > 0) {
            const curr = stack.pop()!;
            component.push(curr);
            const currCell = newGrid.cells[curr.y][curr.x];
            
            (['n', 's', 'e', 'w'] as Direction[]).forEach(dir => {
              if (currCell.connections[dir]) {
                let nx = curr.x, ny = curr.y;
                if (dir === 'n') ny--;
                else if (dir === 's') ny++;
                else if (dir === 'e') nx++;
                else if (dir === 'w') nx--;
                
                const nKey = `${nx},${ny}`;
                if (nx >= 0 && nx < newGrid.width && ny >= 0 && ny < newGrid.height && !visited.has(nKey)) {
                  visited.add(nKey);
                  stack.push({x: nx, y: ny});
                }
              }
            });
          }

          if (component.length >= 3) {
            const endpoints = component.filter(p => {
              const c = newGrid.cells[p.y][p.x];
              const conns = (Object.keys(c.connections) as Array<Direction>).filter(d => c.connections[d]);
              return conns.length === 1;
            });
            if (endpoints.length > 0) {
              paths.push({ endpoints });
            }
          }
        }
      }
    }

    const setArrowOnEndpoint = (endpoint: {x: number, y: number}) => {
      const cell = newGrid.cells[endpoint.y][endpoint.x];
      const connDir = (Object.keys(cell.connections) as Array<Direction>).find(d => cell.connections[d])!;
      let arrowDir: Direction = 'n';
      if (connDir === 'n') arrowDir = 's';
      else if (connDir === 's') arrowDir = 'n';
      else if (connDir === 'e') arrowDir = 'w';
      else if (connDir === 'w') arrowDir = 'e';
      cell.hasArrow = arrowDir;
    };

    const isColliding = (x: number, y: number, dir: Direction) => {
      let nx = x, ny = y;
      let oppDir: Direction = 'n';
      if (dir === 'n') { ny--; oppDir = 's'; }
      else if (dir === 's') { ny++; oppDir = 'n'; }
      else if (dir === 'e') { nx++; oppDir = 'w'; }
      else if (dir === 'w') { nx--; oppDir = 'e'; }

      if (nx >= 0 && nx < newGrid.width && ny >= 0 && ny < newGrid.height) {
        return newGrid.cells[ny][nx].hasArrow === oppDir;
      }
      return false;
    };

    paths.forEach(path => {
      setArrowOnEndpoint(path.endpoints[0]);
    });

    for (let i = 0; i < paths.length; i++) {
      const path = paths[i];
      const currentEP = path.endpoints.find(ep => newGrid.cells[ep.y][ep.x].hasArrow !== null);
      if (!currentEP) continue;

      const cell = newGrid.cells[currentEP.y][currentEP.x];
      const dir = cell.hasArrow!;

      if (isColliding(currentEP.x, currentEP.y, dir)) {
        let foundSafe = false;
        for (let j = 0; j < path.endpoints.length; j++) {
          const altEP = path.endpoints[j];
          if (altEP.x === currentEP.x && altEP.y === currentEP.y) continue;

          const altCell = newGrid.cells[altEP.y][altEP.x];
          const connDir = (Object.keys(altCell.connections) as Array<Direction>).find(d => altCell.connections[d])!;
          let altArrowDir: Direction = 'n';
          if (connDir === 'n') altArrowDir = 's';
          else if (connDir === 's') altArrowDir = 'n';
          else if (connDir === 'e') altArrowDir = 'w';
          else if (connDir === 'w') altArrowDir = 'e';

          if (!isColliding(altEP.x, altEP.y, altArrowDir)) {
            cell.hasArrow = null;
            altCell.hasArrow = altArrowDir;
            foundSafe = true;
            break;
          }
        }
        
        if (!foundSafe && path.endpoints.length > 1) {
          const nextEP = path.endpoints.find(ep => ep.x !== currentEP.x || ep.y !== currentEP.y)!;
          cell.hasArrow = null;
          setArrowOnEndpoint(nextEP);
        }
      }
    }

    setGrid({ ...newGrid });
  };

  const handleRemoveArrows = () => {
    if (!grid) return;
    const newGrid = { ...grid };
    newGrid.cells.forEach(row => row.forEach(cell => cell.hasArrow = null));
    setGrid({ ...newGrid });
  };

  const getGridCoords = (clientX: number, clientY: number) => {
    if (!canvasRef.current || !grid) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = (clientX - rect.left - offset.x) / scale;
    const y = (clientY - rect.top - offset.y) / scale;
    const gx = Math.floor(x / cellSize);
    const gy = Math.floor(y / cellSize);
    if (gx >= 0 && gx < grid.width && gy >= 0 && gy < grid.height) {
      return { x: gx, y: gy };
    }
    return null;
  };

  const toggleConnection = (cellA: {x: number, y: number}, cellB: {x: number, y: number}, erase: boolean = false) => {
    if (!grid) return;
    const newGrid = { ...grid };
    const dx = cellB.x - cellA.x;
    const dy = cellB.y - cellA.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return;

    let dirA: Direction, dirB: Direction;
    if (dx === 1) { dirA = 'e'; dirB = 'w'; }
    else if (dx === -1) { dirA = 'w'; dirB = 'e'; }
    else if (dy === 1) { dirA = 's'; dirB = 'n'; }
    else { dirA = 'n'; dirB = 's'; }

    if (erase) {
      newGrid.cells[cellA.y][cellA.x].connections[dirA] = false;
      newGrid.cells[cellB.y][cellB.x].connections[dirB] = false;
    } else if (drawingColor) {
      newGrid.cells[cellA.y][cellA.x].color = drawingColor;
      newGrid.cells[cellB.y][cellB.x].color = drawingColor;
      newGrid.cells[cellA.y][cellA.x].connections[dirA] = true;
      newGrid.cells[cellB.y][cellB.x].connections[dirB] = true;
    }

    newGrid.cells[cellA.y][cellA.x].hasArrow = null;
    newGrid.cells[cellB.y][cellB.x].hasArrow = null;

    setGrid({ ...newGrid });
  };

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !grid) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(offset.x, offset.y);
    ctx.scale(scale, scale);

    const lineThickness = cellSize * config.lineWidth;
    const radius = (cellSize / 2) * config.smoothness;

    grid.cells.forEach((row, y) => {
      row.forEach((cell, x) => {
        if (cell.color === 'TRANSPARENT') return;

        const cx = x * cellSize + cellSize / 2;
        const cy = y * cellSize + cellSize / 2;
        const activeDirs = (Object.keys(cell.connections) as Array<Direction>).filter(d => cell.connections[d]);

        ctx.strokeStyle = cell.color;
        ctx.lineWidth = lineThickness;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (activeDirs.length === 2 && radius > 0) {
          const [d1, d2] = activeDirs;
          const isOpposite = (d1 === 'n' && d2 === 's') || (d1 === 's' && d2 === 'n') || (d1 === 'e' && d2 === 'w') || (d1 === 'w' && d2 === 'e');

          if (isOpposite) {
            ctx.beginPath();
            if (d1 === 'n' || d1 === 's') {
              ctx.moveTo(cx, cy - cellSize/2);
              ctx.lineTo(cx, cy + cellSize/2);
            } else {
              ctx.moveTo(cx - cellSize/2, cy);
              ctx.lineTo(cx + cellSize/2, cy);
            }
            ctx.stroke();
          } else {
            ctx.beginPath();
            let startX = cx, startY = cy;
            let endX = cx, endY = cy;
            if (d1 === 'n') startY -= cellSize/2;
            else if (d1 === 's') startY += cellSize/2;
            else if (d1 === 'e') startX += cellSize/2;
            else if (d1 === 'w') startX -= cellSize/2;
            if (d2 === 'n') endY -= cellSize/2;
            else if (d2 === 's') endY += cellSize/2;
            else if (d2 === 'e') endX += cellSize/2;
            else if (d2 === 'w') endX -= cellSize/2;
            ctx.moveTo(startX, startY);
            ctx.quadraticCurveTo(cx, cy, endX, endY);
            ctx.stroke();
          }
        } else {
          activeDirs.forEach(dir => {
            ctx.beginPath();
            let targetX = cx, targetY = cy;
            if (dir === 'n') targetY -= cellSize / 2;
            else if (dir === 's') targetY += cellSize / 2;
            else if (dir === 'e') targetX += cellSize / 2;
            else if (dir === 'w') targetX -= cellSize / 2;
            ctx.moveTo(targetX, targetY);
            ctx.lineTo(cx, cy);
            ctx.stroke();
          });
        }

        if (cell.hasArrow) {
          const arrowHeadSize = lineThickness * config.arrowSize;
          const arrowHeadWidth = arrowHeadSize * 1.0;
          ctx.fillStyle = cell.color;
          ctx.save();
          ctx.translate(cx, cy);
          let angle = 0;
          if (cell.hasArrow === 'n') angle = -Math.PI/2;
          else if (cell.hasArrow === 's') angle = Math.PI/2;
          else if (cell.hasArrow === 'e') angle = 0;
          else if (cell.hasArrow === 'w') angle = Math.PI;
          ctx.rotate(angle);
          
          ctx.beginPath();
          ctx.moveTo(-lineThickness * 0.2, 0);
          ctx.lineTo(-arrowHeadSize * 0.25, -arrowHeadWidth / 2.2); 
          ctx.lineTo(arrowHeadSize * 0.85, 0);
          ctx.lineTo(-arrowHeadSize * 0.25, arrowHeadWidth / 2.2);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        if (activeDirs.length === 0 && !cell.hasArrow) {
          ctx.fillStyle = cell.color;
          ctx.beginPath();
          ctx.arc(cx, cy, lineThickness / 2, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    });

    ctx.restore();
  }, [grid, config, offset, scale]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 1 || e.button === 2) {
      setIsDragging(true);
      setLastMouse({ x: e.clientX, y: e.clientY });
      e.preventDefault();
    } else if (e.button === 0 && config.editMode) {
      const coords = getGridCoords(e.clientX, e.clientY);
      if (coords && grid) {
        if (e.shiftKey) {
          setIsEditing(true);
          setLastEditCell(coords);
          setDrawingColor(null);
        } else {
          const startCell = grid.cells[coords.y][coords.x];
          let colorToUse = startCell.color;
          if (colorToUse === 'TRANSPARENT') {
            colorToUse = findNearestColor(coords.x, coords.y, grid) || '#38BDF8';
          }
          setDrawingColor(colorToUse);
          setIsEditing(true);
          setLastEditCell(coords);
        }
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      const dx = e.clientX - lastMouse.x;
      const dy = e.clientY - lastMouse.y;
      setOffset(prev => ({ x: prev.x + dx, y: prev.y + dy }));
      setLastMouse({ x: e.clientX, y: e.clientY });
    } else if (isEditing && config.editMode) {
      const coords = getGridCoords(e.clientX, e.clientY);
      if (coords && lastEditCell) {
        if (coords.x !== lastEditCell.x || coords.y !== lastEditCell.y) {
          toggleConnection(lastEditCell, coords, e.shiftKey);
          setLastEditCell(coords);
        }
      }
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setIsEditing(false);
    setLastEditCell(null);
    setDrawingColor(null);
  };

  const handleWheel = (e: React.WheelEvent) => {
    const zoomSpeed = 0.001;
    const oldScale = scale;
    const newScale = Math.min(Math.max(scale - e.deltaY * zoomSpeed, 0.1), 10);
    const rect = canvasRef.current!.getBoundingClientRect();
    const mx = (e.clientX - rect.left - offset.x) / oldScale;
    const my = (e.clientY - rect.top - offset.y) / oldScale;
    const newOffsetX = e.clientX - rect.left - mx * newScale;
    const newOffsetY = e.clientY - rect.top - my * newScale;
    setScale(newScale);
    setOffset({ x: newOffsetX, y: newOffsetY });
  };

  const exportPNG = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = 'gridpath-design.png';
    link.href = canvasRef.current.toDataURL('image/png', 1.0);
    link.click();
  };

  const exportSVG = () => {
    if (!grid) return;
    const lineThickness = cellSize * config.lineWidth;
    const radius = (cellSize / 2) * config.smoothness;
    const width = grid.width * cellSize;
    const height = grid.height * cellSize;

    let svg = `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="background-color: transparent;">`;
    grid.cells.forEach((row, y) => {
      row.forEach((cell, x) => {
        if (cell.color === 'TRANSPARENT') return;
        const cx = x * cellSize + cellSize / 2;
        const cy = y * cellSize + cellSize / 2;
        const activeDirs = (Object.keys(cell.connections) as Array<Direction>).filter(d => cell.connections[d]);
        
        if (activeDirs.length === 2 && radius > 0) {
          const [d1, d2] = activeDirs;
          const isOpposite = (d1 === 'n' && d2 === 's') || (d1 === 's' && d2 === 'n') || (d1 === 'e' && d2 === 'w') || (d1 === 'w' && d2 === 'e');
          if (isOpposite) {
            let x1 = cx, y1 = cy - cellSize/2, x2 = cx, y2 = cy + cellSize/2;
            if (d1 === 'e' || d1 === 'w') { x1 = cx - cellSize/2; y1 = cy; x2 = cx + cellSize/2; y2 = cy; }
            svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${cell.color}" stroke-width="${lineThickness}" stroke-linecap="round" />`;
          } else {
            let sx = cx, sy = cy, ex = cx, ey = cy;
            if (d1 === 'n') sy -= cellSize/2; else if (d1 === 's') sy += cellSize/2; else if (d1 === 'e') sx += cellSize/2; else if (d1 === 'w') sx -= cellSize/2;
            if (d2 === 'n') ey -= cellSize/2; else if (d2 === 's') ey += cellSize/2; else if (d2 === 'e') ex += cellSize/2; else if (d2 === 'w') ex -= cellSize/2;
            svg += `<path d="M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}" stroke="${cell.color}" stroke-width="${lineThickness}" fill="none" stroke-linecap="round" />`;
          }
        } else {
          activeDirs.forEach(dir => {
            let targetX = cx, targetY = cy;
            if (dir === 'n') targetY -= cellSize/2; else if (dir === 's') targetY += cellSize/2; else if (dir === 'e') targetX += cellSize/2; else if (dir === 'w') targetX -= cellSize/2;
            svg += `<line x1="${cx}" y1="${cy}" x2="${targetX}" y2="${targetY}" stroke="${cell.color}" stroke-width="${lineThickness}" stroke-linecap="round" />`;
          });
        }

        if (cell.hasArrow) {
          const arrowHeadSize = lineThickness * config.arrowSize;
          const arrowHeadWidth = arrowHeadSize * 1.0;
          let angle = 0;
          if (cell.hasArrow === 'n') angle = -90; else if (cell.hasArrow === 's') angle = 90; else if (cell.hasArrow === 'e') angle = 0; else if (cell.hasArrow === 'w') angle = 180;
          svg += `<path d="M ${-lineThickness * 0.2} 0 L ${-arrowHeadSize * 0.25} ${-arrowHeadWidth / 2.2} L ${arrowHeadSize * 0.85} 0 L ${-arrowHeadSize * 0.25} ${arrowHeadWidth / 2.2} Z" fill="${cell.color}" transform="translate(${cx}, ${cy}) rotate(${angle})" />`;
        }
      });
    });
    svg += `</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const link = document.createElement('a');
    link.download = 'gridpath-vector.svg';
    link.href = URL.createObjectURL(blob);
    link.click();
  };

  return (
    <div className="flex h-screen bg-slate-950 text-slate-200 overflow-hidden font-sans">
      <main className="flex-1 relative overflow-hidden bg-[radial-gradient(circle_at_center,_#1e293b_0%,_#0f172a_100%)]">
        {!grid && (
          <div className="absolute inset-0 flex flex-col items-center justify-center space-y-4 text-slate-500 z-10 pointer-events-none">
            <div className="w-20 h-20 border-4 border-slate-800 rounded-3xl flex items-center justify-center animate-pulse">
               <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" /></svg>
            </div>
            <p className="text-sm font-medium tracking-widest uppercase opacity-40">Ready for Input</p>
          </div>
        )}
        <canvas
          ref={canvasRef}
          width={window.innerWidth - 320}
          height={window.innerHeight}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
          onContextMenu={(e) => e.preventDefault()}
          className={`block w-full h-full transition-opacity duration-500 ${grid ? 'opacity-100' : 'opacity-0'} ${config.editMode ? 'cursor-crosshair' : 'cursor-grab'}`}
        />
        {grid && (
           <div className="absolute bottom-6 left-6 flex items-center space-x-4 bg-slate-900/40 backdrop-blur-xl px-5 py-2.5 rounded-2xl border border-white/5 text-[9px] font-bold uppercase tracking-widest text-slate-400 select-none shadow-2xl">
             <span className="text-sky-500">{grid.width}x{grid.height} RESOLUTION</span>
             <span className="w-px h-3 bg-white/10"></span>
             <span>Middle/Right Drag to Pan</span>
             <span className="w-px h-3 bg-white/10"></span>
             {config.editMode ? <span className="text-amber-500 animate-pulse">Active Edit Mode (Color Snapping)</span> : <span>Scroll to Zoom</span>}
           </div>
        )}
      </main>
      <ControlPanel
        config={config}
        onChange={setConfig}
        onFileUpload={handleFileUpload}
        onGenerate={handleGenerate}
        onAddArrows={handleAddArrows}
        onRemoveArrows={handleRemoveArrows}
        onExportPNG={exportPNG}
        onExportSVG={exportSVG}
        isProcessing={isProcessing}
      />
    </div>
  );
};

export default App;
