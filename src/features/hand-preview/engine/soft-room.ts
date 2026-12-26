import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PlaneGeometry, Scene } from "three";

/**
 * A plain room to be mirrored in the coat of the paper: grey walls, a bright window at the upper left of the viewer and a
 * weaker light at the right. Its mean brightness is about one, so what it adds can be scaled by the real room's light.
 */
export function softRoom() {
  const scene = new Scene();
  const made: { dispose(): void }[] = [];
  const light = (value: number) => {
    const material = new MeshBasicMaterial({
      color: new Color(value, value, value),
      side: BackSide,
    });
    made.push(material);
    return material;
  };
  const box = new BoxGeometry(10, 6, 10);
  made.push(box);
  // right, left, ceiling, floor, behind the viewer, behind the thing
  const walls = [0.55, 0.7, 1.15, 0.35, 0.75, 0.55].map(light);
  scene.add(new Mesh(box, walls));
  const pane = (value: number, width: number, height: number, x: number, y: number, z: number) => {
    const shape = new PlaneGeometry(width, height);
    const material = new MeshBasicMaterial({ color: new Color(value, value, value) });
    made.push(shape, material);
    const mesh = new Mesh(shape, material);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  pane(5, 2.6, 3, -3.6, 1.6, 3);
  pane(2.2, 1.2, 3.4, 4.2, 0.4, 2);
  return { scene, dispose: () => made.forEach((one) => one.dispose()) };
}
