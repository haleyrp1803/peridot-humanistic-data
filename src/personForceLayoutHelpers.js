/*
 * Force-directed person-network layout helpers.
 * 
 * This module builds deterministic seed positions and runs the pre-settled `d3-force` layout used by the Force-Directed Network view.
 * 
 * Important relationships:
 * - `App.jsx` calls this when deriving force-layout node positions.
 * - The map/geographic person layout is separate; this file only concerns the force-directed layout.
 * 
 * Maintenance cautions:
 * - Preserve determinism where possible so the network does not jump unpredictably between renders.
 */

import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
} from 'd3-force';

function buildStableRadialSeed(index, total, width, height) {
  const angle = (index / Math.max(total, 1)) * Math.PI * 2;
  const ring = 210 + (index % 5) * 24;
  return {
    x: width / 2 + Math.cos(angle) * ring,
    y: height / 2 + Math.sin(angle) * ring,
  };
}

// Translate disconnected components as units after settling. The preferred
// distance is a soft cap, not an imposed ring or a new graph relationship.
export function compactPeripheralComponents(nodes, links, { distanceRatio = 1.15, padding = 10 } = {}) {
  const result = nodes.map(node => ({ ...node }));
  if (result.length < 2 || !Number.isFinite(distanceRatio) || distanceRatio < 1) return result;
  const byId = new Map(result.map(node => [node.id, node]));
  const adjacency = new Map(result.map(node => [node.id, []]));
  for (const link of links) {
    const source = typeof link.source === 'object' ? link.source.id : link.source;
    const target = typeof link.target === 'object' ? link.target.id : link.target;
    if (!adjacency.has(source) || !adjacency.has(target)) continue;
    adjacency.get(source).push(target);
    adjacency.get(target).push(source);
  }
  const visited = new Set();
  const components = [];
  const radius = node => Number.isFinite(node.radius) ? Math.max(0, node.radius) : 6;
  for (const node of result) {
    if (visited.has(node.id)) continue;
    const members = [];
    const stack = [node.id];
    visited.add(node.id);
    while (stack.length) {
      const id = stack.pop();
      members.push(byId.get(id));
      for (const neighbor of adjacency.get(id)) {
        if (!visited.has(neighbor)) { visited.add(neighbor); stack.push(neighbor); }
      }
    }
    const x = members.reduce((sum, n) => sum + n.x, 0) / members.length;
    const y = members.reduce((sum, n) => sum + n.y, 0) / members.length;
    const extent = Math.max(...members.map(n => Math.hypot(n.x - x, n.y - y)));
    const bound = Math.max(...members.map(n => Math.hypot(n.x - x, n.y - y) + radius(n)));
    components.push({ members, x, y, extent, bound });
  }
  components.sort((a, b) => b.members.length - a.members.length);
  const main = components[0];
  // Do not impose a dominant hub on graphs with comparably sized largest
  // components (or graphs without a meaningful connected extent).
  if (components.length < 2 || main.extent <= 0 || components[1].members.length >= main.members.length * 0.75) return result;
  const target = main.extent * distanceRatio;
  const gap = Math.max(0, Number.isFinite(padding) ? padding : 10);
  // Test actual node disks, with a component-level broad phase. Other
  // components remain obstacles even before their own placement is attempted.
  const fits = (component, x, y) => {
    const dx = x - component.x, dy = y - component.y;
    for (const other of components) {
      if (other === component || Math.hypot(x - other.x, y - other.y) >= component.bound + other.bound + gap) continue;
      for (const node of component.members) {
        for (const obstacle of other.members) {
          if (Math.hypot(node.x + dx - obstacle.x, node.y + dy - obstacle.y) < radius(node) + radius(obstacle) + gap) return false;
        }
      }
    }
    return true;
  };
  for (const component of components.slice(1)) {
    const oldDistance = Math.hypot(component.x - main.x, component.y - main.y);
    if (oldDistance <= target) continue;
    const angle = Math.atan2(component.y - main.y, component.x - main.x);
    let placement = null;
    // Prefer the original bearing. Try nearby bearings only as necessary,
    // then progressively relax the radial cap toward the original position.
    for (let ring = 0; ring < 8 && !placement; ring++) {
      const distance = target + (oldDistance - target) * ring / 8;
      for (const offset of [0, 5, -5, 10, -10, 20, -20, 35, -35, 60, -60]) {
        const a = angle + offset * Math.PI / 180;
        const x = main.x + Math.cos(a) * distance;
        const y = main.y + Math.sin(a) * distance;
        if (fits(component, x, y)) { placement = { x, y }; break; }
      }
    }
    if (!placement) continue;
    const dx = placement.x - component.x, dy = placement.y - component.y;
    for (const node of component.members) { node.x += dx; node.y += dy; }
    component.x = placement.x;
    component.y = placement.y;
  }
  return result;
}

export function buildForcePersonPositions({
  nodes,
  links,
  width,
  height,
  iterations = 300,
  collisionPadding = 10,
  chargeStrength = -220,
  baseLinkDistance = 120,
  distanceWeightFactor = 8,
  inwardStrength = 0.025,
  peripheralDistanceRatio = 1.15,
}) {
  const simNodes = nodes.map((node, index, arr) => {
    const seed = buildStableRadialSeed(index, arr.length, width, height);
    return {
      id: node.id,
      radius: Number.isFinite(node.radius) ? node.radius : 6,
      x: seed.x,
      y: seed.y,
    };
  });

  const simLinks = links.map((link) => ({
    source: link.source,
    target: link.target,
    count: Number.isFinite(link.count) ? link.count : 1,
  }));

  const simulation = forceSimulation(simNodes)
    .stop()
    .alpha(1)
    .alphaDecay(1 - Math.pow(0.001, 1 / iterations))
    .force(
      'link',
      forceLink(simLinks)
        .id((d) => d.id)
        .distance((link) => Math.max(50, baseLinkDistance - (link.count - 1) * distanceWeightFactor))
        .strength((link) => Math.min(0.9, 0.18 + link.count * 0.08)),
    )
    .force('charge', forceManyBody().strength(chargeStrength))
    .force(
      'collide',
      forceCollide().radius((d) => d.radius + collisionPadding).iterations(2),
    )
    // Center moves the aggregate centroid but cannot counter the outward
    // drift of disconnected components. A gentle positional force attracts
    // nodes toward the layout center without creating any additional links.
    .force('inward-x', forceX(width / 2).strength(inwardStrength))
    .force('inward-y', forceY(height / 2).strength(inwardStrength))
    .force('center', forceCenter(width / 2, height / 2));

  for (let i = 0; i < iterations; i += 1) {
    simulation.tick();
  }

  const placedNodes = peripheralDistanceRatio == null ? simNodes : compactPeripheralComponents(simNodes, links, {
    distanceRatio: peripheralDistanceRatio, padding: collisionPadding,
  });
  return placedNodes.map((node) => ({
    id: node.id,
    x: node.x,
    y: node.y,
  }));
}
