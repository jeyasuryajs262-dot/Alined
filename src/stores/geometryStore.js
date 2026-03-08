// src/stores/geometryStore.js
import { create } from 'zustand';

let nextId = 1;
const DEFAULT_WALL_THICKNESS_PX = 23; // 9 inches
const MAX_HISTORY = 50;

const useGeometryStore = create((set, get) => ({
  walls: [],
  doors: [],
  windows: [],
  generics: [],
  mode: 'wall', // 'wall' | 'door' | 'window' | 'generic' | 'freehand' | 'erase' | 'select'
  viewMode: 'ALINE',
  preferredUnit: 'feet',
  lastDrawnId: null,
  lastDrawnType: null,
  newlyDrawnIds: [],
  viewport: { x: 0, y: 0, k: 1 },
  gridEnabled: false,

  // History Stacks
  past: [],
  future: [],

  setMode: (mode) => set({ mode }),
  setViewMode: (viewMode) => set({ viewMode, lastDrawnId: null, lastDrawnType: null }),
  setPreferredUnit: (unit) => set({ preferredUnit: unit }),
  setViewport: (viewport) => set((state) => ({
    viewport: typeof viewport === 'function' ? viewport(state.viewport) : viewport
  })),
  toggleGrid: () => set((state) => ({ gridEnabled: !state.gridEnabled })),

  clearLastDrawn: () => set({ lastDrawnId: null, lastDrawnType: null }),

  // --- History Actions ---
  saveHistory: () => {
    set((state) => {
      const snapshot = {
        walls: state.walls,
        doors: state.doors,
        windows: state.windows,
        generics: state.generics
      };
      const newPast = [...state.past, snapshot].slice(-MAX_HISTORY);
      return {
        past: newPast,
        future: []
      };
    });
  },

  undo: () => set((state) => {
    if (state.past.length === 0) return {};
    const previous = state.past[state.past.length - 1];
    const newPast = state.past.slice(0, -1);

    const currentSnapshot = {
      walls: state.walls,
      doors: state.doors,
      windows: state.windows,
      generics: state.generics
    };

    return {
      walls: previous.walls,
      doors: previous.doors,
      windows: previous.windows,
      generics: previous.generics,
      past: newPast,
      future: [currentSnapshot, ...state.future],
      lastDrawnId: null,
      lastDrawnType: null
    };
  }),

  redo: () => set((state) => {
    if (state.future.length === 0) return {};
    const next = state.future[0];
    const newFuture = state.future.slice(1);

    const currentSnapshot = {
      walls: state.walls,
      doors: state.doors,
      windows: state.windows,
      generics: state.generics
    };

    return {
      walls: next.walls,
      doors: next.doors,
      windows: next.windows,
      generics: next.generics,
      past: [...state.past, currentSnapshot],
      future: newFuture,
      lastDrawnId: null,
      lastDrawnType: null
    };
  }),

  // --- Mutating Actions (Wrapped to save history) ---

  addWall: (wallData) => {
    get().saveHistory();
    set((state) => {
      const newWallId = `wall_${nextId++}`;
      const newWall = {
        id: newWallId,
        ...wallData,
        thickness: DEFAULT_WALL_THICKNESS_PX,
        measurement: null,
        actualLength: null
      };

      return {
        walls: [...state.walls, newWall],
        lastDrawnId: newWallId,
        lastDrawnType: 'wall',
        newlyDrawnIds: [newWallId]
      };
    });
  },

  addWalls: (wallsArray) => {
    console.log('[ADDWALLS] Received', wallsArray.length, 'segments to create as walls');
    wallsArray.forEach((seg, i) => {
      const length = Math.sqrt((seg.end.x - seg.start.x) ** 2 + (seg.end.y - seg.start.y) ** 2);
      console.log(`  [${i}] (${Math.round(seg.start.x)},${Math.round(seg.start.y)}) -> (${Math.round(seg.end.x)},${Math.round(seg.end.y)}) len=${Math.round(length)}`);
    });
    get().saveHistory();
    set((state) => {
      const newIds = [];
      const newWalls = wallsArray.map(data => {
        const id = `wall_${nextId++}`;
        newIds.push(id);
        return {
          id,
          ...data,
          thickness: DEFAULT_WALL_THICKNESS_PX,
          measurement: null,
          actualLength: null
        };
      }).filter(wall => {
        const dx = wall.end.x - wall.start.x;
        const dy = wall.end.y - wall.start.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        return length > 5;
      });

      return {
        walls: [...state.walls, ...newWalls],
        lastDrawnId: newIds[newIds.length - 1],
        lastDrawnType: 'wall',
        newlyDrawnIds: newIds
      };
    });
  },

  addDoor: (doorData) => {
    get().saveHistory();
    set((state) => {
      const id = `door_${nextId++}`;
      return {
        doors: [...state.doors, {
          id,
          ...doorData,
          measurement: null,
          actualLength: null,
          orientation: 0 // 0 = default (right), 1 = up, 2 = left, 3 = down
        }],
        lastDrawnId: id,
        lastDrawnType: 'door',
        newlyDrawnIds: [id]
      };
    });
  },

  // Add multiple doors at once (for polyline drawing)
  addDoors: (doorsArray) => {
    get().saveHistory();
    set((state) => {
      const newIds = [];
      const newDoors = doorsArray.map(data => {
        const id = `door_${nextId++}`;
        newIds.push(id);
        return {
          id,
          ...data,
          measurement: null,
          actualLength: null,
          orientation: 0
        };
      }).filter(door => {
        const dx = door.end.x - door.start.x;
        const dy = door.end.y - door.start.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        return length > 5;
      });

      return {
        doors: [...state.doors, ...newDoors],
        lastDrawnId: newIds[newIds.length - 1],
        lastDrawnType: 'door',
        newlyDrawnIds: newIds
      };
    });
  },

  addWindow: (windowData) => {
    get().saveHistory();
    set((state) => {
      const id = `window_${nextId++}`;
      return {
        windows: [...state.windows, {
          id,
          ...windowData,
          measurement: null,
          actualLength: null,
          orientation: 0
        }],
        lastDrawnId: id,
        lastDrawnType: 'window',
        newlyDrawnIds: [id]
      };
    });
  },

  // Add multiple windows at once (for polyline drawing)
  addWindows: (windowsArray) => {
    get().saveHistory();
    set((state) => {
      const newIds = [];
      const newWindows = windowsArray.map(data => {
        const id = `window_${nextId++}`;
        newIds.push(id);
        return {
          id,
          ...data,
          measurement: null,
          actualLength: null,
          orientation: 0
        };
      }).filter(window => {
        const dx = window.end.x - window.start.x;
        const dy = window.end.y - window.start.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        return length > 5;
      });

      return {
        windows: [...state.windows, ...newWindows],
        lastDrawnId: newIds[newIds.length - 1],
        lastDrawnType: 'window',
        newlyDrawnIds: newIds
      };
    });
  },

  // Rotate window by 90 degrees
  rotateWindowOrientation: (windowId) => {
    get().saveHistory();
    set((state) => ({
      windows: state.windows.map(window => {
        if (window.id !== windowId) return window;

        const { start, end } = window;
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        const currentAngle = Math.atan2(dy, dx);

        // Rotate 90 degrees clockwise around start point
        const newAngle = currentAngle + Math.PI / 2;

        return {
          ...window,
          end: {
            x: start.x + Math.cos(newAngle) * length,
            y: start.y + Math.sin(newAngle) * length
          },
          orientation: ((window.orientation || 0) + 1) % 4
        };
      })
    }));
  },

  addGeneric: (genericData) => {
    get().saveHistory();
    set((state) => {
      const id = `generic_${nextId++}`;
      return {
        generics: [...state.generics, {
          id,
          ...genericData,
          measurement: null,
          actualLength: null
        }],
        lastDrawnId: id,
        lastDrawnType: 'generic',
        newlyDrawnIds: [id]
      };
    });
  },

  // Add multiple generics at once (for polyline drawing)
  addGenerics: (genericsArray) => {
    get().saveHistory();
    set((state) => {
      const newIds = [];
      const newGenerics = genericsArray.map(data => {
        const id = `generic_${nextId++}`;
        newIds.push(id);
        return {
          id,
          ...data,
          measurement: null,
          actualLength: null
        };
      }).filter(generic => {
        const dx = generic.end.x - generic.start.x;
        const dy = generic.end.y - generic.start.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        return length > 5;
      });

      return {
        generics: [...state.generics, ...newGenerics],
        lastDrawnId: newIds[newIds.length - 1],
        lastDrawnType: 'generic',
        newlyDrawnIds: newIds
      };
    });
  },

  deleteElement: (id) => {
    get().saveHistory();
    set((state) => ({
      walls: state.walls.filter(w => w.id !== id),
      doors: state.doors.filter(d => d.id !== id),
      windows: state.windows.filter(w => w.id !== id),
      generics: state.generics.filter(g => g.id !== id)
    }));
  },

  updateDoorOrientation: (doorId, orientation) => {
    get().saveHistory();
    set((state) => ({
      doors: state.doors.map(door => {
        if (door.id !== doorId) return door;
        return { ...door, orientation: orientation % 2 };
      })
    }));
  },

  addMeasurementToWall: (wallId, measurement, actualLength) => {
    get().saveHistory();
    set((state) => ({
      walls: state.walls.map(wall => {
        if (wall.id !== wallId) return wall;

        const dx = wall.end.x - wall.start.x;
        const dy = wall.end.y - wall.start.y;
        const result = processNewLength(wall.start, wall.end, actualLength);

        return {
          ...wall,
          end: result.end,
          measurement,
          actualLength,
          originalLength: result.originalLength,
          thickness: DEFAULT_WALL_THICKNESS_PX
        };
      }),
      lastDrawnId: null,
      lastDrawnType: null
    }));
  },

  addMeasurementToDoor: (doorId, measurement, actualLength) => {
    get().saveHistory();
    set((state) => ({
      doors: state.doors.map(door => {
        if (door.id !== doorId) return door;
        const result = processNewLength(door.start, door.end, actualLength);
        return { ...door, end: result.end, measurement, actualLength, originalLength: result.originalLength };
      }),
      lastDrawnId: null,
      lastDrawnType: null
    }));
  },

  addMeasurementToWindow: (windowId, measurement, actualLength) => {
    get().saveHistory();
    set((state) => ({
      windows: state.windows.map(window => {
        if (window.id !== windowId) return window;
        const result = processNewLength(window.start, window.end, actualLength);
        return { ...window, end: result.end, measurement, actualLength, originalLength: result.originalLength };
      }),
      lastDrawnId: null,
      lastDrawnType: null
    }));
  },

  addMeasurementToGeneric: (genericId, measurement, actualLength) => {
    get().saveHistory();
    set((state) => ({
      generics: state.generics.map(generic => {
        if (generic.id !== genericId) return generic;
        const result = processNewLength(generic.start, generic.end, actualLength);
        return { ...generic, end: result.end, measurement, actualLength, originalLength: result.originalLength };
      }),
      lastDrawnId: null,
      lastDrawnType: null
    }));
  },

  // ANGLE ROTATION ACTION - Rotates around START POINT
  rotateElement: (id, type, angleDegrees) => {
    get().saveHistory();
    set((state) => {
      const updateList = (list) => list.map(item => {
        if (item.id !== id) return item;

        const { start, end } = item;
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const length = Math.sqrt(dx * dx + dy * dy);

        // Rotate around START POINT (not center) for intuitive angle control
        const normalizedDegrees = ((angleDegrees % 360) + 360) % 360;
        const newAngleRad = (-normalizedDegrees * Math.PI) / 180;

        return {
          ...item,
          // Keep start fixed, rotate end around start
          end: {
            x: start.x + Math.cos(newAngleRad) * length,
            y: start.y + Math.sin(newAngleRad) * length
          }
        };
      });

      if (type === 'wall') return { walls: updateList(state.walls) };
      if (type === 'door') return { doors: updateList(state.doors) };
      if (type === 'window') return { windows: updateList(state.windows) };
      if (type === 'generic') return { generics: updateList(state.generics) };
      return {};
    });
  },

  // Update wall with measurement and auto-connect endpoints to adjacent walls
  updateWallWithAutoConnect: (wallId, measurement, actualLength) => {
    console.log('[ALINE-UPDATE] Wall update triggered:', { wallId, measurement, actualLength });
    get().saveHistory();
    set((state) => {
      // Step 1: Calculate new endpoint for the wall
      const wall = state.walls.find(w => w.id === wallId);
      if (!wall) {
        console.log('[ALINE-UPDATE] ✗ Wall not found:', wallId);
        return {};
      }
      console.log('[ALINE-UPDATE] ✓ Wall found:', wall);

      const result = processNewLength(wall.start, wall.end, actualLength);
      const updatedWall = {
        ...wall,
        end: result.end,
        measurement,
        actualLength,
        originalLength: result.originalLength,
        thickness: DEFAULT_WALL_THICKNESS_PX
      };

      // Step 2: Find all walls connected to the endpoint and snap them
      const snappingDistance = 40; // pixels within which to snap
      const newEndpoint = result.end;

      let updatedWalls = state.walls.map(w => {
        if (w.id === wallId) return updatedWall;

        // Check if this wall's start or end is near the updated wall's new endpoint
        const distToStart = calcDist(w.start, newEndpoint);
        const distToEnd = calcDist(w.end, newEndpoint);

        let updated = { ...w };

        // Snap start point if it was connected
        if (distToStart < snappingDistance) {
          updated = { ...updated, start: newEndpoint };
        }
        // Snap end point if it was connected
        if (distToEnd < snappingDistance) {
          updated = { ...updated, end: newEndpoint };
        }

        return updated;
      });

      // Step 3: Apply intelligent polyline adjustment for closed shapes
      console.log('[ALINE-UPDATE] Step 3: Calling adjustParallelWallInPolyline...');
      updatedWalls = adjustParallelWallInPolyline(wallId, wall, updatedWall, updatedWalls);
      console.log('[ALINE-UPDATE] Step 3 complete. Returned walls:', updatedWalls.length);

      // Step 4: Apply same snapping logic to doors and windows
      const updatedDoors = state.doors.map(d => {
        const distToStart = calcDist(d.start, newEndpoint);
        const distToEnd = calcDist(d.end, newEndpoint);

        let updated = { ...d };
        if (distToStart < snappingDistance) updated = { ...updated, start: newEndpoint };
        if (distToEnd < snappingDistance) updated = { ...updated, end: newEndpoint };
        return updated;
      });

      const updatedWindows = state.windows.map(w => {
        const distToStart = calcDist(w.start, newEndpoint);
        const distToEnd = calcDist(w.end, newEndpoint);

        let updated = { ...w };
        if (distToStart < snappingDistance) updated = { ...updated, start: newEndpoint };
        if (distToEnd < snappingDistance) updated = { ...updated, end: newEndpoint };
        return updated;
      });

      const updatedGenerics = state.generics.map(g => {
        const distToStart = calcDist(g.start, newEndpoint);
        const distToEnd = calcDist(g.end, newEndpoint);

        let updated = { ...g };
        if (distToStart < snappingDistance) updated = { ...updated, start: newEndpoint };
        if (distToEnd < snappingDistance) updated = { ...updated, end: newEndpoint };
        return updated;
      });

      return {
        walls: updatedWalls,
        doors: updatedDoors,
        windows: updatedWindows,
        generics: updatedGenerics,
        lastDrawnId: null,
        lastDrawnType: null
      };
    });
  },

  clearAll: () => {
    get().saveHistory();
    set({
      walls: [],
      doors: [],
      windows: [],
      generics: [],
      lastDrawnId: null,
      lastDrawnType: null
    });
  }
}));

// Helper to calculate new end point based on length
function processNewLength(start, end, newLength) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const originalLength = Math.sqrt(dx * dx + dy * dy);

  if (originalLength === 0) return { end, originalLength: 0 };

  const angle = Math.atan2(dy, dx);
  const newEnd = {
    x: start.x + Math.cos(angle) * newLength,
    y: start.y + Math.sin(angle) * newLength
  };
  return { end: newEnd, originalLength };
}

// Helper to calculate distance between two points
function calcDist(p1, p2) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

// Helper to check if two walls are parallel (horizontal or vertical)
function areParallel(wall1, wall2) {
  const ANGLE_TOLERANCE = 0.1; // ~5 degrees
  
  const dx1 = wall1.end.x - wall1.start.x;
  const dy1 = wall1.end.y - wall1.start.y;
  const angle1 = Math.atan2(dy1, dx1);
  
  const dx2 = wall2.end.x - wall2.start.x;
  const dy2 = wall2.end.y - wall2.start.y;
  const angle2 = Math.atan2(dy2, dx2);
  
  // Check if angles are parallel (0° or 180° apart)
  const angleDiff = Math.abs(angle1 - angle2);
  const normalizedDiff = Math.min(angleDiff, Math.PI - angleDiff, Math.abs(angleDiff - Math.PI));
  
  return normalizedDiff < ANGLE_TOLERANCE;
}

// Helper to find walls forming a closed polyline chain
function findPolylineChain(wallId, walls) {
  const startWall = walls.find(w => w.id === wallId);
  if (!startWall) {
    console.log('[ALINE] Start wall not found:', wallId);
    return null;
  }

  console.log('[ALINE] Finding chain for wall:', wallId);
  console.log('[ALINE] Total walls in state:', walls.length);
  console.log('[ALINE] All walls:');
  walls.forEach((w, idx) => {
    console.log(`  [${idx}] ${w.id}: (${Math.round(w.start.x)},${Math.round(w.start.y)}) -> (${Math.round(w.end.x)},${Math.round(w.end.y)})`);
  });

  const chain = [startWall];
  const connectedDistance = 150; // Increased tolerance for connection detection
  let currentWall = startWall;
  const visited = new Set([wallId]);

  // Follow the chain from end point
  for (let attempt = 0; attempt < walls.length - 1; attempt++) {
    console.log(`[ALINE] Attempt ${attempt}: Looking for walls connected to (${Math.round(currentWall.end.x)},${Math.round(currentWall.end.y)})`);
    
    // Find walls connected to current wall's endpoint
    const candidates = walls.filter(w => {
      if (visited.has(w.id)) return false;
      
      const distStart = calcDist(currentWall.end, w.start);
      const distEnd = calcDist(currentWall.end, w.end);
      const minDist = Math.min(distStart, distEnd);
      
      console.log(`    Checking ${w.id}: distToStart=${Math.round(distStart)}, distToEnd=${Math.round(distEnd)}, minDist=${Math.round(minDist)}`);
      
      return distStart < connectedDistance || distEnd < connectedDistance;
    });

    console.log(`[ALINE] Found ${candidates.length} candidates`);

    if (candidates.length === 0) {
      console.log('[ALINE] ✗ No connected walls found, stopping');
      break;
    }

    // Pick the closest candidate
    const nextWall = candidates.reduce((closest, candidate) => {
      const distClosest = Math.min(
        calcDist(currentWall.end, closest.start),
        calcDist(currentWall.end, closest.end)
      );
      const distCandidate = Math.min(
        calcDist(currentWall.end, candidate.start),
        calcDist(currentWall.end, candidate.end)
      );
      return distCandidate < distClosest ? candidate : closest;
    });

    console.log(`[ALINE] Selected: ${nextWall.id}`);

    // Properly orient the wall to continue the chain
    let orientedWall = { ...nextWall };
    const distToStart = calcDist(currentWall.end, nextWall.start);
    const distToEnd = calcDist(currentWall.end, nextWall.end);

    // If end point is closer, flip the wall
    if (distToEnd < distToStart) {
      console.log(`[ALINE] Flipping ${nextWall.id} for orientation`);
      orientedWall = {
        ...nextWall,
        start: nextWall.end,
        end: nextWall.start
      };
    }

    chain.push(orientedWall);
    visited.add(nextWall.id);
    currentWall = orientedWall;
  }

  // Check if polyline is closed (end connects back to start)
  const closingDistance = 150;
  const distToStart = calcDist(currentWall.end, startWall.start);
  console.log('[ALINE] Chain length:', chain.length, 'Distance from end to start:', Math.round(distToStart));
  
  if (chain.length >= 3 && distToStart < closingDistance) {
    console.log('[ALINE] ✓ Closed polyline detected!');
    return chain;
  }

  console.log('[ALINE] ✗ Polyline is not closed');

  return null;
}

// Helper to intelligently adjust parallel walls in a closed polyline
function adjustParallelWallInPolyline(wallId, originalWall, updatedWall, walls) {
  console.log('[ALINE-ADJUST] Starting polyline adjustment for wall:', wallId);
  const chain = findPolylineChain(wallId, walls);
  if (!chain || chain.length < 4) {
    console.log('[ALINE-ADJUST] ✗ No valid chain found or chain too short:', chain?.length);
    return walls; // Need at least 4 walls for rectangle/polygon
  }

  console.log('[ALINE-ADJUST] ✓ Chain found with', chain.length, 'walls');

  // Map chain by original wall IDs (not oriented ones)
  const chainIds = chain.map(w => w.id);
  
  // Find the index of the updated wall in the chain
  let updatedWallIdx = chainIds.indexOf(wallId);
  if (updatedWallIdx === -1) {
    console.log('[ALINE-ADJUST] ✗ Updated wall not found in chain');
    return walls;
  }

  console.log('[ALINE-ADJUST] Updated wall at index', updatedWallIdx);

  // Find the parallel wall - for a rectangle it's typically opposite (index + 2 % length)
  let parallelWallIdx = -1;
  let parallelWallId = null;

  // First try to find by position (opposite wall)
  for (let offset = 1; offset < chain.length; offset++) {
    const idx = (updatedWallIdx + offset) % chain.length;
    const potentialParallelId = chainIds[idx];
    const potentialParallel = walls.find(w => w.id === potentialParallelId);
    
    if (potentialParallel && areParallel(updatedWall, potentialParallel)) {
      parallelWallIdx = idx;
      parallelWallId = potentialParallelId;
      console.log('[ALINE-ADJUST] Found parallel wall:', parallelWallId, 'at offset', offset);
      break;
    }
  }

  if (parallelWallIdx === -1 || !parallelWallId) {
    console.log('[ALINE-ADJUST] ✗ No parallel wall found');
    return walls;
  }

  console.log('[ALINE-ADJUST] ✓ Parallel wall found at index', parallelWallIdx);

  // Get the actual parallel wall from the walls array
  const parallelWall = walls.find(w => w.id === parallelWallId);
  if (!parallelWall) {
    console.log('[ALINE-ADJUST] ✗ Parallel wall not found in walls array');
    return walls;
  }

  let updatedWalls = [...walls];
  const updatedLength = updatedWall.actualLength || calcDist(updatedWall.start, updatedWall.end);
  const parallelLength = calcDist(parallelWall.start, parallelWall.end);

  console.log('[ALINE-ADJUST] Updated length:', updatedLength, 'Parallel length:', parallelLength);

  // If parallel wall has no measurement, extend it to match the updated wall
  if (!parallelWall.measurement) {
    console.log('[ALINE-ADJUST] Parallel wall has NO measurement - extending it');
    
    if (Math.abs(parallelLength - updatedLength) > 10) { // Only adjust if significantly different
      // Calculate the offset vector for the updated wall's endpoint
      const offsetX = updatedWall.end.x - originalWall.end.x;
      const offsetY = updatedWall.end.y - originalWall.end.y;
      
      console.log('[ALINE-ADJUST] Updated wall endpoint moved by:', offsetX, offsetY);

      // Determine which endpoint of the parallel wall to move
      // We move the endpoint that's on the same "side" as the updated wall's changing endpoint
      const distToParallelStart = calcDist(updatedWall.end, parallelWall.start);
      const distToParallelEnd = calcDist(updatedWall.end, parallelWall.end);
      
      let newParallelWall;
      if (distToParallelStart < distToParallelEnd) {
        // Move parallel wall's start point
        console.log('[ALINE-ADJUST] Moving parallel wall START by offset');
        newParallelWall = {
          ...parallelWall,
          start: {
            x: parallelWall.start.x + offsetX,
            y: parallelWall.start.y + offsetY
          }
        };
      } else {
        // Move parallel wall's end point
        console.log('[ALINE-ADJUST] Moving parallel wall END by offset');
        newParallelWall = {
          ...parallelWall,
          end: {
            x: parallelWall.end.x + offsetX,
            y: parallelWall.end.y + offsetY
          }
        };
      }

      // Update the parallel wall
      updatedWalls = updatedWalls.map(w => 
        w.id === parallelWallId ? newParallelWall : w
      );

      // Adjust ONLY the connector wall between the two moved endpoints
      const connectingWallIdx = (updatedWallIdx + 1) % chain.length;
      const connectingWallId = chainIds[connectingWallIdx];

      console.log('[ALINE-ADJUST] Adjusting connector wall between endpoints:', connectingWallId);

      const movedParallelPoint = distToParallelStart < distToParallelEnd 
        ? newParallelWall.start 
        : newParallelWall.end;

      updatedWalls = updatedWalls.map(w => {
        if (w.id === connectingWallId) {
          // Connect the two moved endpoints
          return { ...w, start: updatedWall.end, end: movedParallelPoint };
        }
        return w;
      });
    }
  } else {
    console.log('[ALINE-ADJUST] Parallel wall HAS measurement - adjusting connectors only');
    
    // Parallel wall has a measurement - adjust only the connecting wall between endpoints
    const connectingWallIdx = (updatedWallIdx + 1) % chain.length;
    const connectingWallId = chainIds[connectingWallIdx];

    console.log('[ALINE-ADJUST] Adjusting connector wall:', connectingWallId);

    updatedWalls = updatedWalls.map(w => {
      if (w.id === connectingWallId) {
        // Connect the two endpoints
        return { ...w, start: updatedWall.end, end: parallelWall.end };
      }
      return w;
    });
  }

  console.log('[ALINE-ADJUST] ✓ Adjustment complete');
  return updatedWalls;
}

// ===== LINE INTERSECTION & SEGMENTATION HELPERS =====

// Calculate line-line intersection point
function getLineIntersection(p1, p2, p3, p4) {
  const x1 = p1.x, y1 = p1.y;
  const x2 = p2.x, y2 = p2.y;
  const x3 = p3.x, y3 = p3.y;
  const x4 = p4.x, y4 = p4.y;

  const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  
  // Lines are parallel or coincident
  if (Math.abs(denom) < 0.0001) return null;

  const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
  const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;

  // Intersection is within both line segments
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return {
      x: x1 + t * (x2 - x1),
      y: y1 + t * (y2 - y1),
      t: t // Parameter on first line segment
    };
  }

  return null;
}

// Check if a point is near an endpoint of a segment
function isNearEndpoint(point, segment, threshold = 5) {
  const distStart = calcDist(point, segment.start);
  const distEnd = calcDist(point, segment.end);
  return distStart < threshold || distEnd < threshold;
}

// Split a wall at intersection points and return segments
function splitWallAtIntersections(wall, newWall, allWalls) {
  const intersectionPoints = [];

  // Find all intersections with other walls
  allWalls.forEach(otherWall => {
    if (otherWall.id === wall.id) return;

    const intersection = getLineIntersection(
      newWall.start, newWall.end,
      otherWall.start, otherWall.end
    );

    if (intersection && !isNearEndpoint(intersection, wall, 10)) {
      intersectionPoints.push({
        point: intersection,
        t: calcDist(intersection, wall.start) / calcDist(wall.end, wall.start),
        wallId: otherWall.id
      });
    }
  });

  // If no intersections, return original wall
  if (intersectionPoints.length === 0) return null;

  // Sort intersection points by their position along the wall
  intersectionPoints.sort((a, b) => a.t - b.t);

  // Create segments
  const segments = [];
  let currentStart = wall.start;

  intersectionPoints.forEach((ip) => {
    segments.push({
      start: currentStart,
      end: ip.point,
      parentId: wall.id,
      breakpoints: wall.breakpoints ? [...wall.breakpoints, ip.wallId] : [ip.wallId]
    });
    currentStart = ip.point;
  });

  // Add final segment
  segments.push({
    start: currentStart,
    end: wall.end,
    parentId: wall.id,
    breakpoints: wall.breakpoints ? [...wall.breakpoints] : []
  });

  return segments.length > 1 ? segments : null;
}

// Process walls to handle intersections with new wall
function processWallsWithNewWall(existingWalls, newWall) {
  const processedWalls = [];
  const splitWalls = new Map(); // wallId -> segments

  // Check each existing wall for intersections with the new wall
  existingWalls.forEach(existingWall => {
    const intersection = getLineIntersection(
      newWall.start, newWall.end,
      existingWall.start, existingWall.end
    );

    if (intersection && !isNearEndpoint(intersection, existingWall, 10)) {
      // Wall needs to be split
      const segments = [];
      const t = calcDist(intersection, existingWall.start) / calcDist(existingWall.end, existingWall.start);

      // First segment
      segments.push({
        ...existingWall,
        end: intersection,
        segmentIndex: 0,
        parentWallId: existingWall.id,
        totalSegments: 2,
        hasBreakpoint: true
      });

      // Second segment
      segments.push({
        ...existingWall,
        start: intersection,
        segmentIndex: 1,
        parentWallId: existingWall.id,
        totalSegments: 2,
        hasBreakpoint: true
      });

      splitWalls.set(existingWall.id, segments);
      processedWalls.push(...segments);
    } else {
      processedWalls.push(existingWall);
    }
  });

  return { walls: processedWalls, splitWalls };
}

export default useGeometryStore;
