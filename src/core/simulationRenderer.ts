import type { CameraView, SimulationSnapshot } from "../types";

type Vector = [number, number, number];
type EnvironmentObject =
  | {
      kind: "building";
      x: number;
      y: number;
      width: number;
      depth: number;
      height: number;
    }
  | {
      kind: "house";
      x: number;
      y: number;
      width: number;
      depth: number;
      height: number;
      roof: number;
    }
  | { kind: "tree"; x: number; y: number; height: number; crown: number }
  | {
      kind: "mountain";
      x: number;
      y: number;
      width: number;
      depth: number;
      height: number;
      radius: number;
    }
  | { kind: "field"; x: number; y: number };
type Polygon = { points: Vector[]; depth: number; color: string };

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const dot = (a: number[], b: number[]) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (vector: number[]): Vector => {
  const length = Math.hypot(...vector) || 1;
  return [vector[0] / length, vector[1] / length, vector[2] / length];
};
const add = (a: Vector, b: Vector): Vector => [
  a[0] + b[0],
  a[1] + b[1],
  a[2] + b[2],
];
const subtract = (a: Vector, b: Vector): Vector => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
const scale = (vector: Vector, amount: number): Vector => [
  vector[0] * amount,
  vector[1] * amount,
  vector[2] * amount,
];

function getEnvironmentObject(x: number, y: number): EnvironmentObject | null {
  const normalizedX = ((x % 300) + 300) % 300;
  const environment = Math.floor(normalizedX / 100);
  const seed = Math.abs(Math.sin(normalizedX * 12.9898 + y * 78.233)) * 10000;
  const random = seed - Math.floor(seed);
  const objectX = x + (random - 0.5) * 4;
  const objectY = y + (random - 0.5) * 4;
  const roadSide = random < 0.5 ? -1 : 1;
  const roadsideY = roadSide * (8 + random * 1.5);

  if (environment === 0 && normalizedX % 30 === 0) return null;
  if (
    environment === 0 &&
    Math.abs(y) >= 15 &&
    Math.abs(y) <= 25 &&
    random < 0.78
  ) {
    return { kind: "tree", x: objectX, y: objectY, height: 4, crown: 1.6 };
  }

  if (Math.abs(y) < 5) {
    if (environment === 0) {
      if (normalizedX === 0 && y === 0) return null;
      if (normalizedX === 10 || normalizedX === 40) {
        return {
          kind: "building",
          x: objectX,
          y: roadsideY,
          width: 5,
          depth: 5,
          height: 9 + random * 5,
        };
      }
      if (normalizedX === 70) {
        return {
          kind: "house",
          x: objectX,
          y: roadsideY,
          width: 5,
          depth: 5,
          height: 3.2,
          roof: 2,
        };
      }
      return random < 0.2
        ? { kind: "tree", x: objectX, y: roadsideY, height: 4, crown: 1.6 }
        : null;
    }
    if (environment === 1) {
      if (normalizedX === 110 || normalizedX === 150) {
        return {
          kind: "house",
          x: objectX,
          y: roadsideY,
          width: 5,
          depth: 5,
          height: 3.2,
          roof: 2,
        };
      }
      if (normalizedX === 120 || normalizedX === 160 || random < 0.12) {
        return { kind: "tree", x: objectX, y: roadsideY, height: 4, crown: 1.7 };
      }
      return null;
    }
    if (normalizedX === 210 || normalizedX === 250) {
      const radius = normalizedX === 210 ? 8 : 10;
      const mountainCenterY = roadSide * (radius + 6.5);
      return {
        kind: "mountain",
        x: objectX - radius,
        y: mountainCenterY - radius,
        width: radius * 2,
        depth: radius * 2,
        height: 18 + random * 8,
        radius,
      };
    }
    return random < 0.16
      ? { kind: "tree", x: objectX, y: roadsideY, height: 4, crown: 1.8 }
      : null;
  }

  if (environment === 0) {
    if (random < 0.13) {
      return {
        kind: "house",
        x: objectX,
        y: objectY,
        width: 4.5,
        depth: 4.5,
        height: 3.2,
        roof: 1.8,
      };
    }
    if (random < 0.56) {
      return { kind: "tree", x: objectX, y: objectY, height: 4, crown: 1.5 };
    }
    return {
      kind: "building",
      x: objectX,
      y: objectY,
      width: 4,
      depth: 4,
      height: 4 + random * 12,
    };
  }
  if (environment === 1) {
    if (random < 0.28) {
      return {
        kind: "house",
        x: objectX,
        y: objectY,
        width: 4.5,
        depth: 4.5,
        height: 3,
        roof: 1.8,
      };
    }
    if (random < 0.62) {
      return {
        kind: "tree",
        x: objectX,
        y: objectY,
        height: 4 + random,
        crown: 1.5 + random * 0.4,
      };
    }
    return { kind: "field", x: objectX, y: objectY };
  }
  if (random < 0.3) {
    return {
      kind: "tree",
      x: objectX,
      y: objectY,
      height: 4 + random,
      crown: 1.6 + random * 0.5,
    };
  }
  const radius = 5 + random * 3;
  const mountainCenterY =
    Math.sign(y) * Math.max(Math.abs(objectY), radius + 6.5);
  return {
    kind: "mountain",
    x: objectX - radius,
    y: mountainCenterY - radius,
    width: radius * 2,
    depth: radius * 2,
    height: 8 + random * 10,
    radius,
  };
}

export function renderSimulation(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: SimulationSnapshot,
  cameraView: CameraView = "vlos",
) {
  const { position, rotation, motors, time, wind } = state;
  const dronePosition: Vector = [position[0], position[1], position[2]];
  const droneForward = normalize([
    rotation[0][0],
    rotation[1][0],
    rotation[2][0],
  ]);

  const horizontalHeadingRaw: Vector = [rotation[0][0], rotation[1][0], 0];
  const heading = normalize(
    Math.hypot(horizontalHeadingRaw[0], horizontalHeadingRaw[1]) > 1e-6
      ? horizontalHeadingRaw
      : [1, 0, 0],
  );

  let camera: Vector;
  let target: Vector;
  let cameraUp: Vector;
  let focalScale: number;

  if (cameraView === "fpv") {
    camera = add(dronePosition, [
      rotation[0][0] * 0.28 + rotation[0][2] * 0.14,
      rotation[1][0] * 0.28 + rotation[1][2] * 0.14,
      rotation[2][0] * 0.28 + rotation[2][2] * 0.14,
    ]);
    cameraUp = normalize([rotation[0][2], rotation[1][2], rotation[2][2]]);
    target = add(
      camera,
      scale(normalize(add(droneForward, scale(cameraUp, 0.15))), 40),
    );
    focalScale = 0.72;
  } else if (cameraView === "top-down") {
    const topAltitude = Math.max(36, position[2] + 34);
    camera = [position[0], position[1], topAltitude];
    target = dronePosition;
    cameraUp = heading;
    focalScale = 0.85;
  } else {
    camera = [
      position[0] - heading[0] * 13,
      position[1] - heading[1] * 13,
      Math.max(2.2, position[2] + 6.5),
    ];
    target = [
      position[0] + heading[0] * 4,
      position[1] + heading[1] * 4,
      position[2] + 0.6,
    ];
    cameraUp = [0, 0, 1];
    focalScale = 0.92;
  }

  const forward = normalize(subtract(target, camera));
  const rightVector = cross(forward, cameraUp);
  const right = normalize(
    Math.hypot(...rightVector) > 1e-6
      ? rightVector
      : cross(forward, [0, 1, 0]),
  );
  const up = normalize(cross(right, forward));
  const focalLength = Math.min(width, height) * focalScale;
  const nearPlane = 0.2;
  const nearEpsilon = 1e-4;

  const depthOf = (point: Vector) => dot(subtract(point, camera), forward);

  // Toleransi epsilon mencegah titik hasil clipPolygon ditolak akibat pembulatan floating-point
  const project = (point: Vector): [number, number] | null => {
    const rawDepth = depthOf(point);
    if (rawDepth < nearPlane - nearEpsilon) return null;
    const depth = Math.max(rawDepth, nearPlane);
    const relative = subtract(point, camera);
    return [
      width / 2 + (focalLength * dot(relative, right)) / depth,
      height / 2 - (focalLength * dot(relative, up)) / depth,
    ];
  };

  const clipPolygon = (points: Vector[]) => {
    const clipped: Vector[] = [];
    for (let index = 0; index < points.length; index += 1) {
      const current = points[index];
      const previous = points[(index + points.length - 1) % points.length];
      const currentDepth = depthOf(current);
      const previousDepth = depthOf(previous);
      const currentInside = currentDepth >= nearPlane;
      const previousInside = previousDepth >= nearPlane;

      if (currentInside !== previousInside) {
        const amount =
          (nearPlane - previousDepth) / (currentDepth - previousDepth);
        clipped.push(add(previous, scale(subtract(current, previous), amount)));
      }
      if (currentInside) clipped.push(current);
    }
    return clipped;
  };

  const drawPolygon = (points: Vector[], color: string, outline = true) => {
    const clipped = clipPolygon(points);
    if (clipped.length < 3) return;
    const projected = clipped.map(project);
    if (projected.some((point) => point === null)) return;
    context.beginPath();
    context.moveTo(projected[0]![0], projected[0]![1]);
    for (let index = 1; index < projected.length; index += 1) {
      context.lineTo(projected[index]![0], projected[index]![1]);
    }
    context.closePath();
    context.fillStyle = color;
    context.fill();
    if (outline) {
      context.strokeStyle = "rgba(0, 0, 0, 0.08)";
      context.lineWidth = 0.45;
      context.lineJoin = "round";
      context.stroke();
    }
  };

  // Latar belakang langit (mengikuti sudut pitch & roll pada mode FPV)
  context.save();
  if (cameraView === "fpv") {
    const worldUp: Vector = [0, 0, 1];
    const upX = dot(worldUp, right);
    const upY = dot(worldUp, up);
    const screenRoll = Math.atan2(upX, upY);
    const horizonShift = clamp(
      focalLength * dot(forward, worldUp),
      -height * 0.75,
      height * 0.75,
    );
    context.translate(width / 2, height / 2);
    context.rotate(-screenRoll);
    const span = Math.hypot(width, height);
    const skyGrad = context.createLinearGradient(0, -span / 2, 0, span / 2);
    skyGrad.addColorStop(0, "#0d202e");
    skyGrad.addColorStop(
      clamp(0.5 + horizonShift / span, 0.15, 0.85),
      "#2b4c5b",
    );
    skyGrad.addColorStop(1, "#253e35");
    context.fillStyle = skyGrad;
    context.fillRect(-span, -span, span * 2, span * 2);
  } else if (cameraView === "top-down") {
    context.fillStyle = "rgb(54, 77, 42)";
    context.fillRect(0, 0, width, height);
  } else {
    const background = context.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "#102534");
    background.addColorStop(0.55, "#294756");
    background.addColorStop(1, "#253e35");
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
  }
  context.restore();

  if (cameraView !== "top-down") {
    const sun = context.createRadialGradient(
      width * 0.78,
      height * 0.16,
      2,
      width * 0.78,
      height * 0.16,
      height * 0.18,
    );
    sun.addColorStop(0, "rgba(214, 231, 210, 0.35)");
    sun.addColorStop(1, "rgba(214, 231, 210, 0)");
    context.fillStyle = sun;
    context.fillRect(0, 0, width, height * 0.45);
  }

  // Render permukaan tanah sebagai grid tile 16m x 16m agar bebas dari glitch clipping & overflow koordinat
  const groundTileSize = 16;
  const groundRadius = cameraView === "top-down" ? 96 : 128;
  const gStartX = Math.floor((position[0] - groundRadius) / groundTileSize) * groundTileSize;
  const gEndX = Math.ceil((position[0] + groundRadius) / groundTileSize) * groundTileSize;
  const gStartY = Math.floor((position[1] - groundRadius) / groundTileSize) * groundTileSize;
  const gEndY = Math.ceil((position[1] + groundRadius) / groundTileSize) * groundTileSize;

  for (let gx = gStartX; gx < gEndX; gx += groundTileSize) {
    for (let gy = gStartY; gy < gEndY; gy += groundTileSize) {
      const tileCenter: Vector = [
        gx + groundTileSize * 0.5,
        gy + groundTileSize * 0.5,
        0,
      ];
      if (depthOf(tileCenter) < -groundTileSize * 1.5) continue;

      const checker =
        (Math.floor(gx / groundTileSize) + Math.floor(gy / groundTileSize)) & 1;
      const tileColor = checker === 0 ? "rgb(54, 77, 42)" : "rgb(52, 74, 40)";
      drawPolygon(
        [
          [gx, gy, 0],
          [gx + groundTileSize, gy, 0],
          [gx + groundTileSize, gy + groundTileSize, 0],
          [gx, gy + groundTileSize, 0],
        ],
        tileColor,
        false,
      );
    }
  }

  const polygons: Polygon[] = [];
  const addPolygon = (points: Vector[], color: [number, number, number]) => {
    const center = points.reduce(
      (sum, point) => add(sum, point),
      [0, 0, 0] as Vector,
    );
    const average = scale(center, 1 / points.length);
    const normal = normalize(
      cross(subtract(points[1], points[0]), subtract(points[2], points[1])),
    );
    if (dot(normal, subtract(average, camera)) >= 0) return;

    const light = normalize([-0.6, -0.4, -0.7]);
    const brightness =
      0.38 + clamp(dot(normal, scale(light, -1)), 0, 1) * 0.62;
    const relative = subtract(average, camera);
    const depth = dot(relative, forward);
    if (depth < -15) return;

    polygons.push({
      points,
      depth,
      color: `rgb(${Math.floor(color[0] * brightness)}, ${Math.floor(
        color[1] * brightness,
      )}, ${Math.floor(color[2] * brightness)})`,
    });
  };

  const addBox = (
    x: number,
    y: number,
    z: number,
    boxWidth: number,
    depth: number,
    boxHeight: number,
    color: [number, number, number],
    roofColor = color,
  ) => {
    addPolygon(
      [
        [x, y, z],
        [x + boxWidth, y, z],
        [x + boxWidth, y, z + boxHeight],
        [x, y, z + boxHeight],
      ],
      color,
    );
    addPolygon(
      [
        [x + boxWidth, y, z],
        [x + boxWidth, y + depth, z],
        [x + boxWidth, y + depth, z + boxHeight],
        [x + boxWidth, y, z + boxHeight],
      ],
      color,
    );
    addPolygon(
      [
        [x + boxWidth, y + depth, z],
        [x, y + depth, z],
        [x, y + depth, z + boxHeight],
        [x + boxWidth, y + depth, z + boxHeight],
      ],
      color,
    );
    addPolygon(
      [
        [x, y + depth, z],
        [x, y, z],
        [x, y, z + boxHeight],
        [x, y + depth, z + boxHeight],
      ],
      color,
    );
    addPolygon(
      [
        [x, y, z + boxHeight],
        [x + boxWidth, y, z + boxHeight],
        [x + boxWidth, y + depth, z + boxHeight],
        [x, y + depth, z + boxHeight],
      ],
      roofColor,
    );
  };

  const addPyramid = (
    x: number,
    y: number,
    z: number,
    boxWidth: number,
    depth: number,
    pyramidHeight: number,
    color: [number, number, number],
  ) => {
    const peak: Vector = [x + boxWidth / 2, y + depth / 2, z + pyramidHeight];
    addPolygon([[x, y, z], [x + boxWidth, y, z], peak], color);
    addPolygon([[x + boxWidth, y, z], [x + boxWidth, y + depth, z], peak], color);
    addPolygon([[x + boxWidth, y + depth, z], [x, y + depth, z], peak], color);
    addPolygon([[x, y + depth, z], [x, y, z], peak], color);
    addPolygon(
      [
        [x, y, z],
        [x, y + depth, z],
        [x + boxWidth, y + depth, z],
        [x + boxWidth, y, z],
      ],
      color,
    );
  };

  const addHouse = (object: Extract<EnvironmentObject, { kind: "house" }>) => {
    addBox(
      object.x,
      object.y,
      0,
      object.width,
      object.depth,
      object.height,
      [206, 190, 157],
      [184, 111, 71],
    );
    addPyramid(
      object.x - 0.35,
      object.y - 0.3,
      object.height,
      object.width + 0.7,
      object.depth + 0.6,
      object.roof ?? 1.8,
      [122, 55, 43],
    );
    addBox(
      object.x + object.width * 0.42,
      object.y - 0.035,
      0.5,
      object.width * 0.18,
      0.06,
      0.85,
      [72, 151, 166],
    );
  };

  const addRoundedCrown = (
    center: Vector,
    radius: number,
    color: [number, number, number],
  ) => {
    const segments = 6;
    const latitudes = [-Math.PI / 2, -Math.PI / 4, 0, Math.PI / 4, Math.PI / 2];
    const rings = latitudes.map((latitude) =>
      Array.from({ length: segments }, (_, index) => {
        const longitude = (index / segments) * Math.PI * 2;
        const variation =
          1 + Math.sin(index * 17.3 + latitude * 8.1 + center[0] * 2.7) * 0.08;
        return [
          center[0] +
            Math.cos(latitude) * Math.cos(longitude) * radius * variation,
          center[1] +
            Math.cos(latitude) * Math.sin(longitude) * radius * variation,
          center[2] + Math.sin(latitude) * radius * variation,
        ] as Vector;
      }),
    );

    const addTriangle = (first: Vector, second: Vector, third: Vector) => {
      const faceCenter = scale(add(add(first, second), third), 1 / 3);
      const normal = cross(subtract(second, first), subtract(third, second));
      const points =
        dot(normal, subtract(faceCenter, center)) < 0
          ? [first, third, second]
          : [first, second, third];
      addPolygon(points, color);
    };

    for (let ring = 0; ring < rings.length - 1; ring += 1) {
      for (let segment = 0; segment < segments; segment += 1) {
        const next = (segment + 1) % segments;
        addTriangle(
          rings[ring][segment],
          rings[ring][next],
          rings[ring + 1][next],
        );
        addTriangle(
          rings[ring][segment],
          rings[ring + 1][next],
          rings[ring + 1][segment],
        );
      }
    }
  };

  const addBuilding = (
    object: Extract<EnvironmentObject, { kind: "building" }>,
  ) => {
    const palettes: [number, number, number][][] = [
      [
        [145, 153, 153],
        [171, 177, 170],
      ],
      [
        [157, 138, 111],
        [188, 165, 130],
      ],
      [
        [128, 132, 130],
        [157, 158, 148],
      ],
      [
        [146, 117, 98],
        [177, 143, 115],
      ],
      [
        [119, 137, 141],
        [151, 165, 161],
      ],
    ];
    const normObjX = ((object.x % 300) + 300) % 300;
    const variation = Math.abs(Math.sin(normObjX * 17.1 + object.y * 5.3));
    const [facadeColor, roofColor] =
      palettes[Math.floor(variation * palettes.length)];
    addBox(
      object.x,
      object.y,
      0,
      object.width,
      object.depth,
      object.height,
      facadeColor,
      roofColor,
    );
    const distance = Math.hypot(
      object.x + object.width / 2 - camera[0],
      object.y + object.depth / 2 - camera[1],
    );
    if (distance > 55) return;

    const windowColor: [number, number, number] = [202, 215, 202];
    for (let row = 1; row < Math.floor(object.height / 2); row += 1) {
      for (let column = 0; column < 2; column += 1) {
        const z = row * 1.6;
        const x = object.x + 0.7 + column * 1.8;
        const y = object.y + 0.7 + column * 1.8;
        addBox(x, object.y - 0.025, z, 0.65, 0.05, 0.55, windowColor);
        addBox(
          x,
          object.y + object.depth - 0.025,
          z,
          0.65,
          0.05,
          0.55,
          windowColor,
        );
        addBox(object.x - 0.025, y, z, 0.05, 0.65, 0.55, windowColor);
        addBox(
          object.x + object.width - 0.025,
          y,
          z,
          0.05, 0.65, 0.55, windowColor,
        );
      }
    }
    if (object.height > 8) {
      addBox(
        object.x + 0.65,
        object.y + 0.65,
        object.height,
        1,
        0.8,
        0.45,
        [104, 111, 108],
      );
      addBox(
        object.x + object.width - 1.4,
        object.y + object.depth - 1.3,
        object.height,
        0.75,
        0.65,
        0.35,
        [104, 111, 108],
      );
    }
  };

  const addTree = (object: Extract<EnvironmentObject, { kind: "tree" }>) => {
    addBox(
      object.x - 0.22,
      object.y - 0.22,
      0,
      0.44,
      0.44,
      object.height,
      [106, 72, 45],
    );
    const normObjX = ((object.x % 300) + 300) % 300;
    const foliage = Math.abs(Math.sin(normObjX * 9.2 + object.y * 3.8));
    const greens: [number, number, number][] = [
      [55, 143, 50],
      [80, 166, 55],
      [118, 173, 64],
    ];
    const color = greens[Math.floor(foliage * greens.length)];
    addRoundedCrown(
      [object.x, object.y, object.height * 0.82],
      object.crown * 0.95,
      color,
    );
    const distance = Math.hypot(
      object.x - camera[0],
      object.y - camera[1],
      object.height * 0.82 - camera[2],
    );
    if (distance > 48) return;
    addRoundedCrown(
      [
        object.x - object.crown * 0.42,
        object.y + object.crown * 0.2,
        object.height * 0.7,
      ],
      object.crown * 0.62,
      color,
    );
  };

  const addMountain = (
    object: Extract<EnvironmentObject, { kind: "mountain" }>,
  ) => {
    const center: Vector = [
      object.x + object.width / 2,
      object.y + object.depth / 2,
      object.height * 0.38,
    ];
    const distance = Math.hypot(
      center[0] - camera[0],
      center[1] - camera[1],
      center[2] - camera[2],
    );
    const segments = distance < 65 ? 12 : 7;
    const heights = [0.0, 0.2, 0.45, 0.73, 0.94, 1];
    const radii = [1.02, 0.9, 0.72, 0.48, 0.22, 0.06];
    const normObjX = ((object.x % 300) + 300) % 300;
    const rings = heights.map((h, ring) =>
      Array.from({ length: segments }, (_, segment) => {
        const angle = (segment / segments) * Math.PI * 2;
        const variation = Math.sin(
          segment * 12.23 + normObjX * 0.71 + object.y * 1.17,
        );
        const radius = radii[ring] * (1 + variation * 0.045);
        return [
          center[0] + Math.cos(angle) * object.width * 0.5 * radius,
          center[1] + Math.sin(angle) * object.depth * 0.5 * radius,
          ring === 0
            ? 0
            : h * object.height + variation * 0.025 * object.height * radius,
        ] as Vector;
      }),
    );

    const addMountainTriangle = (
      first: Vector,
      second: Vector,
      third: Vector,
      color: [number, number, number],
    ) => {
      const faceCenter = scale(add(add(first, second), third), 1 / 3);
      const normal = cross(subtract(second, first), subtract(third, second));
      const points =
        dot(normal, subtract(faceCenter, center)) < 0
          ? [first, third, second]
          : [first, second, third];
      addPolygon(points, color);
    };

    for (let ring = 0; ring < rings.length - 1; ring += 1) {
      const color: [number, number, number] =
        ring >= 3
          ? [178, 190, 183]
          : [
              75 + object.radius * 2,
              101 + object.radius * 2,
              77 + object.radius * 2,
            ];
      for (let segment = 0; segment < segments; segment += 1) {
        const next = (segment + 1) % segments;
        addMountainTriangle(
          rings[ring][segment],
          rings[ring][next],
          rings[ring + 1][next],
          color,
        );
        addMountainTriangle(
          rings[ring][segment],
          rings[ring + 1][next],
          rings[ring + 1][segment],
          color,
        );
      }
    }
  };

  const drawLine = (start: Vector, end: Vector) => {
    let clippedStart = start;
    let clippedEnd = end;
    let startDepth = depthOf(clippedStart);
    let endDepth = depthOf(clippedEnd);
    if (startDepth < nearPlane && endDepth < nearPlane) return;
    if (startDepth < nearPlane) {
      const amount = (nearPlane - startDepth) / (endDepth - startDepth);
      clippedStart = add(
        clippedStart,
        scale(subtract(clippedEnd, clippedStart), amount),
      );
      startDepth = nearPlane;
    }
    if (endDepth < nearPlane) {
      const amount = (nearPlane - endDepth) / (startDepth - endDepth);
      clippedEnd = add(
        clippedEnd,
        scale(subtract(clippedStart, clippedEnd), amount),
      );
    }
    const first = project(clippedStart);
    const last = project(clippedEnd);
    if (!first || !last) return;
    context.beginPath();
    context.moveTo(first[0], first[1]);
    context.lineTo(last[0], last[1]);
    context.stroke();
  };

  const viewRadius = cameraView === "top-down" ? 75 : 95;
  const startX = Math.floor((position[0] - viewRadius) / 10) * 10;
  const endX = Math.ceil((position[0] + viewRadius) / 10) * 10;
  const startY = Math.floor((position[1] - viewRadius) / 10) * 10;
  const endY = Math.ceil((position[1] + viewRadius) / 10) * 10;

  for (let x = startX; x <= endX; x += 10) {
    for (let y = startY; y <= endY; y += 10) {
      const object = getEnvironmentObject(x, y);
      if (!object) continue;
      if (object.kind === "building") {
        addBuilding(object);
      } else if (object.kind === "house") {
        addHouse(object);
      } else if (object.kind === "tree") {
        addTree(object);
      } else if (object.kind === "mountain") {
        addMountain(object);
      } else {
        addBox(object.x, object.y, 0, 6, 6, 0.4, [110, 90, 60], [80, 140, 50]);
        addBox(
          object.x + 0.8,
          object.y + 0.8,
          0.4,
          4.4,
          4.4,
          0.4,
          [110, 90, 60],
          [90, 150, 55],
        );
        addBox(
          object.x + 1.6,
          object.y + 1.6,
          0.8,
          2.8,
          2.8,
          0.4,
          [110, 90, 60],
          [100, 160, 60],
        );
      }
    }
  }

  // Jalan utama & jalan simpang (ketinggian z dibedakan tipis agar bebas Z-fighting)
  const roadStart = Math.floor((position[0] - viewRadius) / 8) * 8;
  const roadEnd = Math.ceil((position[0] + viewRadius) / 8) * 8;
  const roadSideSpan = Math.ceil((position[1] + viewRadius) / 8) * 8;
  const roadSideStart = Math.floor((position[1] - viewRadius) / 8) * 8;

  const addSurfacePolygon = (points: Vector[], color: string) => {
    const center = points.reduce(
      (sum, point) => add(sum, point),
      [0, 0, 0] as Vector,
    );
    const average = scale(center, 1 / points.length);
    const relative = subtract(average, camera);
    polygons.push({
      points,
      depth: dot(relative, forward) + 0.5,
      color,
    });
  };

  for (let x = roadStart; x < roadEnd; x += 8) {
    const segEnd = Math.min(x + 8, roadEnd);
    addSurfacePolygon(
      [
        [x, -4.5, 0.02],
        [x, 4.5, 0.02],
        [segEnd, 4.5, 0.02],
        [segEnd, -4.5, 0.02],
      ],
      "rgb(116, 118, 108)",
    );
    addSurfacePolygon(
      [
        [x, -3.55, 0.038],
        [x, 3.55, 0.038],
        [segEnd, 3.55, 0.038],
        [segEnd, -3.55, 0.038],
      ],
      "rgb(69, 74, 73)",
    );
  }

  for (let x = Math.ceil(roadStart / 30) * 30; x < roadEnd; x += 30) {
    const environment = Math.floor((((x % 300) + 300) % 300) / 100);
    if (environment !== 0) continue;
    for (let y = roadSideStart; y < roadSideSpan; y += 8) {
      const segEndY = Math.min(y + 8, roadSideSpan);
      addSurfacePolygon(
        [
          [x - 3.8, y, 0.024],
          [x + 3.8, y, 0.024],
          [x + 3.8, segEndY, 0.024],
          [x - 3.8, segEndY, 0.024],
        ],
        "rgb(116, 118, 108)",
      );
      addSurfacePolygon(
        [
          [x - 2.8, y, 0.042],
          [x + 2.8, y, 0.042],
          [x + 2.8, segEndY, 0.042],
          [x - 2.8, segEndY, 0.042],
        ],
        "rgb(69, 74, 73)",
      );
    }
  }

  polygons.sort((left, right) => right.depth - left.depth);
  for (const polygon of polygons) {
    drawPolygon(polygon.points, polygon.color);
  }

  context.lineCap = "butt";
  for (const side of [-1, 1]) {
    context.strokeStyle = "rgba(238, 233, 207, 0.9)";
    context.lineWidth = 1.8;
    drawLine([roadStart, side * 3.25, 0.055], [roadEnd, side * 3.25, 0.055]);
    context.strokeStyle = "rgba(216, 217, 198, 0.62)";
    context.lineWidth = 1;
    drawLine([roadStart, side * 4.05, 0.05], [roadEnd, side * 4.05, 0.05]);
  }

  context.strokeStyle = "rgba(245, 202, 114, 0.95)";
  context.lineWidth = 1.8;
  const firstDash = Math.floor(roadStart / 7) * 7;
  for (let x = firstDash; x < roadEnd; x += 7) {
    drawLine([x, 0, 0.06], [x + 3.4, 0, 0.06]);
  }

  for (
    let x = Math.ceil((roadStart - 20) / 40) * 40 + 20;
    x < roadEnd;
    x += 40
  ) {
    const environment = Math.floor((((x % 300) + 300) % 300) / 100);
    if (environment !== 0) continue;
    context.strokeStyle = "rgba(231, 230, 215, 0.76)";
    context.lineWidth = 2;
    for (let stripe = -3; stripe <= 3; stripe += 1) {
      drawLine(
        [x + stripe * 0.65, -3.1, 0.065],
        [x + stripe * 0.65, 3.1, 0.065],
      );
    }
  }

  context.strokeStyle = "rgba(231, 230, 215, 0.72)";
  context.lineWidth = 1.5;
  for (let x = Math.ceil(roadStart / 30) * 30; x < roadEnd; x += 30) {
    const environment = Math.floor((((x % 300) + 300) % 300) / 100);
    if (environment !== 0) continue;
    for (
      let y = Math.floor(roadSideStart / 7) * 7;
      y < roadSideSpan;
      y += 7
    ) {
      drawLine([x, y, 0.06], [x, y + 3.2, 0.06]);
    }
  }

  const surfaceStart = Math.floor(roadStart / 10) * 10;
  const surfaceStartY = Math.floor(roadSideStart / 10) * 10;
  for (let x = surfaceStart; x <= roadEnd; x += 10) {
    const environment = Math.floor((((x % 300) + 300) % 300) / 100);
    if (environment !== 1) continue;
    for (let y = surfaceStartY; y <= roadSideSpan; y += 10) {
      if (Math.abs(y) < 6) continue;
      context.strokeStyle = "rgba(202, 190, 119, 0.34)";
      context.lineWidth = 0.8;
      drawLine([x, y, 0.035], [x + 9, y, 0.035]);
      context.strokeStyle = "rgba(61, 93, 53, 0.38)";
      drawLine([x, y + 1.2, 0.035], [x + 9, y + 1.2, 0.035]);
    }
  }

  context.strokeStyle = "rgba(130, 226, 202, 0.45)";
  context.lineWidth = 1.3;
  drawLine(
    [position[0] - 0.9, position[1], 0.07],
    [position[0] + 0.9, position[1], 0.07],
  );
  drawLine(
    [position[0], position[1] - 0.9, 0.07],
    [position[0], position[1] + 0.9, 0.07],
  );

  const transform = (local: Vector): Vector => [
    position[0] +
      rotation[0][0] * local[0] +
      rotation[0][1] * local[1] +
      rotation[0][2] * local[2],
    position[1] +
      rotation[1][0] * local[0] +
      rotation[1][1] * local[1] +
      rotation[1][2] * local[2],
    position[2] +
      rotation[2][0] * local[0] +
      rotation[2][1] * local[1] +
      rotation[2][2] * local[2],
  ];

  const rotorPositions: [number, number][] = [
    [0.424, -0.424],
    [0.424, 0.424],
    [-0.424, 0.424],
    [-0.424, -0.424],
  ];

  const drawRing = (
    center: Vector,
    axisA: Vector,
    axisB: Vector,
    radius: number,
  ) => {
    const points: Vector[] = [];
    for (let index = 0; index < 24; index += 1) {
      const angle = (index / 24) * Math.PI * 2;
      points.push(
        add(
          center,
          add(
            scale(axisA, radius * Math.cos(angle)),
            scale(axisB, radius * Math.sin(angle)),
          ),
        ),
      );
    }
    const clipped = clipPolygon(points);
    const projected = clipped.map(project);
    context.beginPath();
    if (clipped.length < 3 || projected.some((point) => point === null)) return;
    context.moveTo(projected[0]![0], projected[0]![1]);
    for (let index = 1; index < projected.length; index += 1) {
      context.lineTo(projected[index]![0], projected[index]![1]);
    }
    context.closePath();
  };

  if (cameraView !== "fpv") {
    const altitude = Math.max(0, position[2] - 0.08);
    const shadowRadius = 0.65 + Math.min(altitude * 0.03, 0.45);
    drawRing(
      [position[0], position[1], 0.08],
      [1, 0, 0],
      [0, 1, 0],
      shadowRadius,
    );
    context.fillStyle = "rgba(4, 13, 15, 0.5)";
    context.globalAlpha = clamp(0.52 - altitude * 0.012, 0.1, 0.52);
    context.fill();
    context.globalAlpha = 1;
  }

  const droneCenter = transform([0, 0, 0.02]);
  const localDirection = (x: number, y: number, z: number): Vector => [
    rotation[0][0] * x + rotation[0][1] * y + rotation[0][2] * z,
    rotation[1][0] * x + rotation[1][1] * y + rotation[1][2] * z,
    rotation[2][0] * x + rotation[2][1] * y + rotation[2][2] * z,
  ];

  const drawDronePolygon = (points: Vector[], color: string) => {
    const clipped = clipPolygon(points);
    if (clipped.length < 3) return;
    const projected = clipped.map(project);
    if (projected.some((point) => point === null)) return;
    context.beginPath();
    context.moveTo(projected[0]![0], projected[0]![1]);
    for (let index = 1; index < projected.length; index += 1) {
      context.lineTo(projected[index]![0], projected[index]![1]);
    }
    context.closePath();
    context.fillStyle = color;
    context.fill();
    context.strokeStyle = "rgba(8, 15, 17, 0.58)";
    context.lineWidth = 1;
    context.stroke();
  };

  const bodyBottom = [
    transform([-0.38, -0.25, -0.02]),
    transform([0.34, -0.25, -0.02]),
    transform([0.4, 0, -0.02]),
    transform([0.34, 0.25, -0.02]),
    transform([-0.38, 0.25, -0.02]),
    transform([-0.44, 0, -0.02]),
  ];
  const bodyTop = [
    transform([-0.34, -0.22, 0.16]),
    transform([0.29, -0.22, 0.16]),
    transform([0.35, 0, 0.16]),
    transform([0.29, 0.22, 0.16]),
    transform([-0.34, 0.22, 0.16]),
    transform([-0.39, 0, 0.16]),
  ];

  context.lineCap = "round";
  if (cameraView !== "fpv") {
    context.strokeStyle = "#263238";
    context.lineWidth = Math.max(2.5, height * 0.0045);
    for (const [x, y] of [
      [-0.31, -0.19],
      [-0.31, 0.19],
      [0.29, -0.19],
      [0.29, 0.19],
    ]) {
      const legTop = transform([x, y, -0.04]);
      const legFoot = transform([x - 0.025, y, -0.31]);
      drawLine(legTop, legFoot);
      drawLine(
        transform([x - 0.13, y, -0.31]),
        transform([x + 0.13, y, -0.31]),
      );
    }

    const sortedArms = rotorPositions
      .map(([x, y]) => {
        const motor = transform([x, y, 0]);
        return { x, y, motor, depth: depthOf(motor) };
      })
      .sort((a, b) => b.depth - a.depth);

    for (const { motor } of sortedArms) {
      context.strokeStyle = "#192326";
      context.lineWidth = Math.max(7, height * 0.014);
      drawLine(droneCenter, motor);
      context.strokeStyle = "#9ca9a2";
      context.lineWidth = Math.max(3, height * 0.007);
      drawLine(droneCenter, motor);
      context.strokeStyle = "rgba(226, 235, 224, 0.68)";
      context.lineWidth = 1;
      drawLine(
        add(droneCenter, localDirection(0, 0, 0.045)),
        add(motor, localDirection(0, 0, 0.045)),
      );
    }

    drawDronePolygon([...bodyBottom, ...bodyTop.slice().reverse()], "#263238");
    drawDronePolygon(bodyTop, "#7b8985");
    drawDronePolygon(
      [
        transform([-0.23, -0.16, 0.18]),
        transform([0.2, -0.16, 0.18]),
        transform([0.27, 0, 0.18]),
        transform([0.2, 0.16, 0.18]),
        transform([-0.23, 0.16, 0.18]),
        transform([-0.3, 0, 0.18]),
      ],
      "#b9c4bd",
    );
    drawDronePolygon(
      [
        transform([0.19, -0.105, 0.195]),
        transform([0.3, -0.07, 0.195]),
        transform([0.34, 0, 0.195]),
        transform([0.3, 0.07, 0.195]),
        transform([0.19, 0.105, 0.195]),
      ],
      "#d58c4e",
    );
    drawDronePolygon(
      [
        transform([-0.16, -0.13, 0.2]),
        transform([0.08, -0.13, 0.2]),
        transform([0.12, 0, 0.2]),
        transform([0.08, 0.13, 0.2]),
        transform([-0.16, 0.13, 0.2]),
        transform([-0.2, 0, 0.2]),
      ],
      "#52615f",
    );
  }

  const activeIndices = cameraView === "fpv" ? [0, 1] : [0, 1, 2, 3];
  const sortedRotors = activeIndices
    .map((index) => {
      const [x, y] = rotorPositions[index];
      const motor = transform([x, y, 0]);
      return { index, x, y, motor, depth: depthOf(motor) };
    })
    .sort((a, b) => b.depth - a.depth);

  for (const { index, y, motor } of sortedRotors) {
    const rotorAxisX = localDirection(1, 0, 0);
    const rotorAxisY = localDirection(0, 1, 0);
    const propellerRadius = cameraView === "fpv" ? 0.36 : 0.57;

    if (cameraView === "fpv") {
      context.strokeStyle = "#192326";
      context.lineWidth = Math.max(4, height * 0.008);
      drawLine(transform([0.15, y * 0.35, -0.02]), motor);
    }

    drawRing(motor, rotorAxisX, rotorAxisY, 0.105);
    context.fillStyle = "#263238";
    context.fill();
    context.strokeStyle = "#c2ccc4";
    context.lineWidth = 2;
    context.stroke();

    const accent = index % 2 === 0 ? "#70e1c4" : "#f0aa68";
    drawRing(motor, rotorAxisX, rotorAxisY, propellerRadius);
    context.fillStyle = accent;
    context.globalAlpha =
      cameraView === "fpv"
        ? 0.035 + motors[index] * 0.06
        : 0.035 + motors[index] * 0.085;
    context.fill();
    context.globalAlpha = 1;
    context.strokeStyle = accent;
    context.globalAlpha =
      cameraView === "fpv"
        ? 0.1 + motors[index] * 0.13
        : 0.12 + motors[index] * 0.18;
    context.lineWidth = 1.2;
    context.stroke();
    context.globalAlpha = 1;

    const spin = (index % 2 === 0 ? -1 : 1) * time * 90 * motors[index];
    for (let blade = 0; blade < 2; blade += 1) {
      const angle = spin + blade * Math.PI;
      const direction = add(
        scale(rotorAxisX, Math.cos(angle)),
        scale(rotorAxisY, Math.sin(angle)),
      );
      context.strokeStyle = "#dbe6dd";
      context.globalAlpha =
        cameraView === "fpv"
          ? 0.14 + motors[index] * 0.26
          : 0.18 + motors[index] * 0.35;
      context.lineWidth = Math.max(1.5, height * 0.003);
      drawLine(
        add(motor, scale(direction, -propellerRadius * 0.93)),
        add(motor, scale(direction, propellerRadius * 0.93)),
      );
    }
    context.globalAlpha = 1;
  }

  if (cameraView !== "fpv") {
    drawRing(
      transform([0, 0, 0.205]),
      localDirection(1, 0, 0),
      localDirection(0, 1, 0),
      0.12,
    );
    context.fillStyle = "#253436";
    context.fill();
    context.strokeStyle = "#d7e0d8";
    context.lineWidth = 2;
    context.stroke();
    drawRing(
      transform([0.37, 0, -0.015]),
      localDirection(0, 1, 0),
      localDirection(0, 0, 1),
      0.085,
    );
    context.fillStyle = "#efb067";
    context.fill();
    context.strokeStyle = "#543c2c";
    context.lineWidth = 1.2;
    context.stroke();
  }

  if (cameraView === "fpv") {
    const cx = width / 2;
    const cy = height / 2;
    context.strokeStyle = "rgba(130, 226, 202, 0.55)";
    context.lineWidth = 1.4;
    context.beginPath();
    context.moveTo(cx - 18, cy);
    context.lineTo(cx - 6, cy);
    context.moveTo(cx + 6, cy);
    context.lineTo(cx + 18, cy);
    context.moveTo(cx, cy - 10);
    context.lineTo(cx, cy - 4);
    context.stroke();
  }

  if (wind) {
    context.strokeStyle = "rgba(112, 225, 196, 0.85)";
    context.lineWidth = 2;
    const windStart: Vector = [
      position[0] + heading[0] * 3 - heading[1] * 2,
      position[1] + heading[1] * 3 + heading[0] * 2,
      Math.max(2, position[2] + 1),
    ];
    const windEnd: Vector = [
      windStart[0] + state.velocity[0] * 0.5,
      windStart[1] + state.velocity[1] * 0.5,
      windStart[2] + state.velocity[2] * 0.5,
    ];
    drawLine(windStart, windEnd);
  }
}