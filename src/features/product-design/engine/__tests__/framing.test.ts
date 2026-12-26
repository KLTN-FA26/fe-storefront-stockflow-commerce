import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  PerspectiveCamera,
  Vector3,
  type BufferGeometry,
} from "three";
import { describe, expect, it } from "vitest";

import {
  distanceAt,
  fitDistance,
  FOV_DEG,
  framingOf,
  homeElevation,
  viewBetween,
  zoomAt,
} from "../viewer3d/framing";

const DEG = Math.PI / 180;

/** Stands a shape on the ground, as every product does. */
function standing(geometry: BufferGeometry, height: number): Group {
  const mesh = new Mesh(geometry);
  mesh.position.y = height / 2;
  const group = new Group();
  group.add(mesh);
  return group;
}

const PRODUCTS = {
  "a 12 oz cup": standing(new CylinderGeometry(45, 29, 110, 48), 110),
  "a 1300 ml bowl": standing(new CylinderGeometry(89.5, 70, 65, 48), 65),
  "a flat cake box": standing(new BoxGeometry(240, 75, 160), 75),
  "a tall bag": standing(new BoxGeometry(240, 330, 120), 330),
};

/** The largest |x| or |y| any corner of the product takes on screen: 1 is the edge of the frame. */
function reach(group: Group, azimuth: number, elevation: number, aspect: number, zoom = 1) {
  const framing = framingOf(group);
  const fit = fitDistance(framing, elevation, aspect);
  const camera = new PerspectiveCamera(FOV_DEG, aspect, 1, 100_000);
  camera.position
    .setFromSphericalCoords(distanceAt(framing, fit, zoom), Math.PI / 2 - elevation, azimuth)
    .add(framing.centre);
  camera.lookAt(framing.centre);
  camera.updateMatrixWorld();
  const mesh = group.children[0] as Mesh;
  const position = mesh.geometry.getAttribute("position");
  let most = 0;
  for (let i = 0; i < position.count; i++) {
    const ndc = new Vector3()
      .fromBufferAttribute(position, i)
      .applyMatrix4(mesh.matrixWorld)
      .project(camera);
    most = Math.max(most, Math.abs(ndc.x), Math.abs(ndc.y));
  }
  return most;
}

describe("framing a product", () => {
  describe.each(Object.entries(PRODUCTS))("%s", (_name, group) => {
    it.each([0.5, 1, 1.8])(
      "is whole in a frame %f times as wide as high, turned to any side",
      (aspect) => {
        const elevation = homeElevation(framingOf(group));
        for (let azimuth = 0; azimuth < 360; azimuth += 15) {
          expect(reach(group, azimuth * DEG, elevation, aspect)).toBeLessThan(1);
        }
      },
    );

    it("fills the frame it is framed for, rather than standing small in it", () => {
      const elevation = homeElevation(framingOf(group));
      const largest = Math.max(
        ...Array.from({ length: 24 }, (_, i) => reach(group, i * 15 * DEG, elevation, 1)),
      );
      expect(largest).toBeGreaterThan(0.8);
    });
  });

  it("looks at tall products almost level and at flat ones from above", () => {
    const degrees = (name: keyof typeof PRODUCTS) => homeElevation(framingOf(PRODUCTS[name])) / DEG;
    expect(degrees("a 12 oz cup")).toBeCloseTo(5, 5);
    expect(degrees("a tall bag")).toBeCloseTo(5, 5);
    expect(degrees("a 1300 ml bowl")).toBeCloseTo(26, 5);
    expect(degrees("a flat cake box")).toBeCloseTo(26, 5);
  });

  it("counts the zoom from the product's outside, there and back", () => {
    const framing = framingOf(PRODUCTS["a flat cake box"]);
    const fit = fitDistance(framing, 0, 1);
    expect(zoomAt(framing, fit, fit)).toBeCloseTo(1);
    expect(distanceAt(framing, fit, 2)).toBeCloseTo(framing.radius + (fit - framing.radius) / 2);
    expect(zoomAt(framing, fit, distanceAt(framing, fit, 3))).toBeCloseTo(3);
  });

  it("measures a model that stands off centre, through the transforms above its meshes", () => {
    const outer = new Group();
    outer.position.set(10, 5, -20);
    outer.add(standing(new BoxGeometry(40, 20, 30), 20));
    const { centre, radius, halfHeight } = framingOf(outer);
    expect(centre.toArray()).toEqual([10, 15, -20]);
    expect(radius).toBeCloseTo(25);
    expect(halfHeight).toBeCloseTo(10);
  });
});

describe("viewBetween", () => {
  const at = (azimuth: number, zoom = 1) => ({ azimuth: azimuth * DEG, elevation: 0, zoom });

  it("turns the short way round, across the back as well", () => {
    expect(viewBetween(at(170), at(-170), 0.5).azimuth / DEG).toBeCloseTo(180);
    expect(viewBetween(at(-170), at(170), 0.5).azimuth / DEG).toBeCloseTo(-180);
    expect(viewBetween(at(0), at(90), 0.5).azimuth / DEG).toBeCloseTo(45);
  });

  it("zooms by equal factors, so a move looks even", () => {
    expect(viewBetween(at(0, 1), at(0, 4), 0.5).zoom).toBeCloseTo(2);
  });
});
