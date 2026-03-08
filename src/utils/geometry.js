// src/utils/geometry.js

/**
 * Ramer-Douglas-Peucker algorithm for path simplification
 */
export function simplifyPath(points, epsilon) {
    if (points.length <= 2) return points;

    let dmax = 0;
    let index = 0;
    const end = points.length - 1;

    for (let i = 1; i < end; i++) {
        const d = distanceToSegment(points[i], points[0], points[end]);
        if (d > dmax) {
            index = i;
            dmax = d;
        }
    }

    if (dmax > epsilon) {
        const recResults1 = simplifyPath(points.slice(0, index + 1), epsilon);
        const recResults2 = simplifyPath(points.slice(index), epsilon);
        return [...recResults1.slice(0, -1), ...recResults2];
    } else {
        return [points[0], points[end]];
    }
}

function distanceToSegment(p, p1, p2) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const lengthSq = dx * dx + dy * dy;

    if (lengthSq === 0) return Math.sqrt((p.x - p1.x) ** 2 + (p.y - p1.y) ** 2);

    let t = ((p.x - p1.x) * dx + (p.y - p1.y) * dy) / lengthSq;
    t = Math.max(0, Math.min(1, t));

    const projX = p1.x + t * dx;
    const projY = p1.y + t * dy;

    return Math.sqrt((p.x - projX) ** 2 + (p.y - projY) ** 2);
}

/**
 * Straightens segments by snapping to horizontal/vertical if they are close.
 * Also ensures adjacent segments are properly connected.
 */
export function straightenSegments(points, angleToleranceDeg = 30) {
    if (points.length < 2) return [];

    const segments = [];
    for (let i = 0; i < points.length - 1; i++) {
        let start = { ...points[i] };
        let end = { ...points[i + 1] };

        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const angle = Math.atan2(dy, dx);
        const length = Math.sqrt(dx * dx + dy * dy);

        // Snap to nearest 90 degrees if close (default 30 degrees)
        const snapThreshold = (angleToleranceDeg * Math.PI) / 180;
        let snappedAngle = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);

        if (Math.abs(angle - snappedAngle) < snapThreshold ||
            Math.abs(angle - (snappedAngle + Math.PI * 2)) < snapThreshold ||
            Math.abs(angle - (snappedAngle - Math.PI * 2)) < snapThreshold) {

            // Adjust end point to be perfectly orthogonal to start
            if (snappedAngle === 0 || Math.abs(snappedAngle) === Math.PI || Math.abs(snappedAngle) === Math.PI * 2) {
                end.y = start.y;
            } else if (Math.abs(snappedAngle) === Math.PI / 2 || Math.abs(snappedAngle) === 3 * Math.PI / 2) {
                end.x = start.x;
            }
        }

        segments.push({ start, end });
    }

    console.log('[STRAIGHTEN] Before connecting - segments:', segments.length);
    segments.forEach((seg, i) => {
      console.log(`  [${i}] (${Math.round(seg.start.x)},${Math.round(seg.start.y)}) -> (${Math.round(seg.end.x)},${Math.round(seg.end.y)})`);
    });

    // Connect segments: update next start to match previous end
    for (let i = 0; i < segments.length - 1; i++) {
        const oldStart = `(${Math.round(segments[i + 1].start.x)},${Math.round(segments[i + 1].start.y)})`;
        segments[i + 1].start = { ...segments[i].end };
        const newStart = `(${Math.round(segments[i + 1].start.x)},${Math.round(segments[i + 1].start.y)})`;
        console.log(`[STRAIGHTEN] Connecting segment[${i+1}] start: ${oldStart} -> ${newStart}`);
    }

    console.log('[STRAIGHTEN] After connecting - segments:', segments.length);
    segments.forEach((seg, i) => {
      console.log(`  [${i}] (${Math.round(seg.start.x)},${Math.round(seg.start.y)}) -> (${Math.round(seg.end.x)},${Math.round(seg.end.y)})`);
    });

    return segments;
}

/**
 * Combined function to take raw points and return clean, straightened segments.
 * Now with more forgiving detection for iPad/stylus freehand input.
 */
export function processRawPoints(points, epsilon = 15, angleToleranceDeg = 30) {
    if (points.length < 5) return []; // Too few points for a polyline

    // 1. Simplify path with provided tolerance
    const simplified = simplifyPath(points, epsilon);
    console.log('[POLYLINE] Simplified points count:', simplified.length);

    // 2. Straighten
    const straightened = straightenSegments(simplified, angleToleranceDeg);
    console.log('[POLYLINE] After straightening - Segment count:', straightened.length);
    straightened.forEach((seg, i) => {
      const length = Math.sqrt((seg.end.x - seg.start.x) ** 2 + (seg.end.y - seg.start.y) ** 2);
      console.log(`  [${i}] (${Math.round(seg.start.x)},${Math.round(seg.start.y)}) -> (${Math.round(seg.end.x)},${Math.round(seg.end.y)}) len=${Math.round(length)}`);
    });

    // 3. Close Loop Snap (more forgiving threshold)
    if (straightened.length >= 3) {
        const first = straightened[0].start;
        const last = straightened[straightened.length - 1].end;
        const dist = Math.sqrt((first.x - last.x) ** 2 + (first.y - last.y) ** 2);
        console.log('[POLYLINE] Close loop snap - distance:', Math.round(dist));

        if (dist < 50) { // More forgiving close threshold
            console.log('[POLYLINE] Closing loop - snapping last endpoint to first');
            straightened[straightened.length - 1].end = { ...first };
        }
    }

    // 4. Filter out very short segments (less than 10px)
    const filtered = straightened.filter(seg => {
        const dx = seg.end.x - seg.start.x;
        const dy = seg.end.y - seg.start.y;
        return Math.sqrt(dx * dx + dy * dy) > 10;
    });
    
    console.log('[POLYLINE] After filtering - Final segment count:', filtered.length);
    filtered.forEach((seg, i) => {
      const length = Math.sqrt((seg.end.x - seg.start.x) ** 2 + (seg.end.y - seg.start.y) ** 2);
      console.log(`  [${i}] (${Math.round(seg.start.x)},${Math.round(seg.start.y)}) -> (${Math.round(seg.end.x)},${Math.round(seg.end.y)}) len=${Math.round(length)}`);
    });
    
    return filtered;
}
