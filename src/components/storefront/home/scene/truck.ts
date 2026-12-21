import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial } from "three";

import { MATERIALS } from "./palette";

/**
 * The box truck (model M6), built from boxes and cylinders until a `.glb` is supplied. Its origin is the middle of the
 * rear opening at ground level: the cargo box runs towards -x, the cab is beyond it, so the truck drives towards -x.
 * A replacement model must keep that origin and expose the two rear doors as separate nodes (see `doors`).
 */
export const TRUCK = { deck: 1.7, length: 12.4, width: 6.5, height: 5.9, cab: 3.6 } as const;

export interface Truck {
  group: Group;
  /** 0 open (swung out past the corners), 1 closed. */
  setDoors(closed: number): void;
  /** Turns the wheels for a truck that has rolled `distance` units. */
  roll(distance: number): void;
}

export function buildTruck(): Truck {
  const group = new Group();
  const paint = new MeshStandardMaterial({ color: MATERIALS.truckPaint, roughness: 0.5 });
  const dark = new MeshStandardMaterial({ color: MATERIALS.truckDark, roughness: 0.7 });
  const trim = new MeshStandardMaterial({
    color: MATERIALS.truckTrim,
    roughness: 0.45,
    metalness: 0.3,
  });
  const glass = new MeshStandardMaterial({
    color: MATERIALS.glass,
    roughness: 0.15,
    metalness: 0.4,
  });
  const tyre = new MeshStandardMaterial({ color: MATERIALS.tyre, roughness: 0.9 });
  const hub = new MeshStandardMaterial({ color: MATERIALS.hub, roughness: 0.4, metalness: 0.6 });
  const { deck, length, width, height, cab } = TRUCK;
  const skin = 0.12;

  const box = (
    material: MeshStandardMaterial,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  // Cargo box: floor, roof, two side walls, front wall. The rear stays open for the doors.
  box(paint, length, 0.24, width, -length / 2, deck - 0.12, 0);
  box(paint, length, skin, width, -length / 2, deck + height + skin / 2, 0);
  box(paint, length, height, skin, -length / 2, deck + height / 2, width / 2 - skin / 2);
  box(paint, length, height, skin, -length / 2, deck + height / 2, -width / 2 + skin / 2);
  box(paint, skin, height, width, -length + skin / 2, deck + height / 2, 0);
  // Trim that gives the white box its edges: a dark sill under each side wall and the four corner posts.
  for (const side of [1, -1]) {
    box(dark, length, 0.16, 0.05, -length / 2, deck + 0.02, (side * width) / 2 + side * 0.01);
    for (const x of [-0.08, -length + 0.08])
      box(trim, 0.16, height, 0.05, x, deck + height / 2, (side * width) / 2 + side * 0.012);
  }
  box(trim, length, 0.14, 0.05, -length / 2, deck + height + 0.02, width / 2 + 0.012);
  // The rail under the box and the rear bumper.
  box(dark, length + cab + 0.6, 0.5, 2.4, -(length + cab) / 2 - 0.2, deck - 0.5, 0);
  box(dark, 0.25, 0.35, width * 0.9, -0.1, deck - 0.75, 0);

  // Cab: body, windscreen, side windows, front bumper.
  const cabX = -length - 0.35 - cab / 2;
  const cabHeight = 4.3;
  const cabWidth = width * 0.94;
  box(paint, cab, cabHeight, cabWidth, cabX, 0.95 + cabHeight / 2, 0);
  box(
    glass,
    0.06,
    cabHeight * 0.4,
    cabWidth * 0.86,
    cabX - cab / 2 - 0.01,
    0.95 + cabHeight * 0.7,
    0,
  );
  for (const side of [1, -1]) {
    box(
      glass,
      cab * 0.55,
      cabHeight * 0.34,
      0.06,
      cabX - cab * 0.12,
      0.95 + cabHeight * 0.72,
      (side * cabWidth) / 2 + side * 0.01,
    );
  }
  box(dark, 0.4, 0.6, cabWidth * 1.01, cabX - cab / 2 - 0.05, 1.05, 0);

  // Wheels: one front axle, one rear.
  const wheels: Mesh[] = [];
  const radius = 1.05;
  for (const x of [-3.1, cabX + 0.2]) {
    for (const side of [1, -1]) {
      const wheel = new Mesh(new CylinderGeometry(radius, radius, 0.85, 32), tyre);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, radius, side * (width / 2 - 0.55));
      const cap = new Mesh(new CylinderGeometry(radius * 0.46, radius * 0.46, 0.87, 24), hub);
      wheel.add(cap);
      group.add(wheel);
      wheels.push(wheel);
    }
  }

  // Rear doors on their hinges at the two corners.
  const doors = [1, -1].map((side) => {
    const pivot = new Group();
    pivot.position.set(0, deck + height / 2, (side * width) / 2);
    const leaf = new Mesh(new BoxGeometry(skin, height, width / 2), paint);
    leaf.position.z = (-side * width) / 4;
    const bar = new Mesh(new BoxGeometry(skin * 1.4, height * 0.9, 0.1), dark);
    bar.position.set(0.02, 0, (-side * width) / 2.6);
    pivot.add(leaf, bar);
    group.add(pivot);
    return { pivot, side };
  });

  return {
    group,
    setDoors(closed) {
      for (const { pivot, side } of doors) pivot.rotation.y = -side * (1 - closed) * 1.78;
    },
    roll(distance) {
      for (const wheel of wheels) wheel.rotation.y = distance / radius;
    },
  };
}
