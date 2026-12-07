import * as THREE from 'three';
import { CartThemeId, StationId } from '../types';
import { createCustomCartSignTexture, ProceduralTextureSet } from './textures';

function makeBoxHitbox(
  station: StationId,
  w: number,
  h: number,
  d: number,
  pos: THREE.Vector3,
): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  m.position.copy(pos);
  m.userData.station = station;
  return m;
}

export function buildChiliJarModel(): THREE.Group {
  const jar = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffe4e6,
    roughness: 0.2,
    transparent: true,
    opacity: 0.78,
    flatShading: true,
  });
  const flakesMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.18,
    roughness: 0.78,
    flatShading: true,
  });
  const redCapMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.35,
    flatShading: true,
  });

  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.11, 8), glassMat);
  shell.position.y = 0.055;
  shell.castShadow = true;
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.032, 0.085, 8), flakesMat);
  fill.position.y = 0.045;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.037, 0.028, 8), redCapMat);
  cap.position.y = 0.122;
  jar.add(shell, fill, cap);
  return jar;
}

export interface CartRadioRig {
  group: THREE.Group;
  dialMat: THREE.MeshStandardMaterial;
  hitbox: THREE.Mesh;
}

export function buildCartRadio(pos: THREE.Vector3): CartRadioRig {
  const group = new THREE.Group();
  group.position.set(pos.x, pos.y, pos.z);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2a, roughness: 0.65, flatShading: true });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xd4a038, roughness: 0.32, metalness: 0.7, flatShading: true });
  const grilleMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.88, flatShading: true });
  const dialMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.25,
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.095, 0.072), bodyMat);
  box.position.y = 0.048;
  box.castShadow = true;
  const grille = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 10), grilleMat);
  grille.rotation.x = Math.PI / 2;
  grille.position.set(-0.036, 0.048, 0.037);
  const dial = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.026, 0.008), dialMat);
  dial.position.set(0.032, 0.062, 0.037);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 8), trimMat);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0.034, 0.028, 0.039);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.005, 5, 10, Math.PI), trimMat);
  handle.position.set(0, 0.096, 0);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0035, 0.14, 5), trimMat);
  antenna.position.set(0.065, 0.15, -0.02);
  antenna.rotation.z = -0.22;

  group.add(box, grille, dial, knob, handle, antenna);
  const hitbox = makeBoxHitbox('radio', 0.185, 0.14, 0.14, new THREE.Vector3(pos.x, pos.y + 0.065, pos.z));
  return { group, dialMat, hitbox };
}

export interface LightSwitchRig {
  group: THREE.Group;
  toggleLever: THREE.Mesh;
  glowMat: THREE.MeshStandardMaterial;
  hitbox: THREE.Mesh;
}

export function buildLightSwitch(pos: THREE.Vector3): LightSwitchRig {
  const group = new THREE.Group();
  group.position.copy(pos);

  const boxMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, flatShading: true });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.2,
    roughness: 0.3,
  });

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.11, 0.036), boxMat);
  const toggleLever = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.044, 0.032), glowMat);
  toggleLever.position.set(0, 0, 0.02);
  toggleLever.rotation.x = 0.45;
  group.add(plate, toggleLever);

  const hitbox = makeBoxHitbox('light_switch', 0.16, 0.18, 0.14, pos.clone());
  return { group, toggleLever, glowMat, hitbox };
}

export interface DrinksCoolerRig {
  group: THREE.Group;
  slidingDoor: THREE.Group;
  sugarcaneCupGroup: THREE.Group;
  sugarcaneLiquid: THREE.Mesh;
  sugarcaneStream: THREE.Mesh;
  sugarcaneTapHandle: THREE.Mesh;
  hitboxes: THREE.Mesh[];
}

export function buildDrinksCoolerStation(
  coolerPos: THREE.Vector3,
  sugarcanePos: THREE.Vector3,
  counterY: number,
): DrinksCoolerRig {
  const group = new THREE.Group();
  const hitboxes: THREE.Mesh[] = [];

  // 1. Mini Glass-Door Drinks Cooler
  const cooler = new THREE.Group();
  cooler.position.set(coolerPos.x, counterY, coolerPos.z);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.36, metalness: 0.35, flatShading: true });
  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    emissive: 0x60a5fa,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.42,
  });

  const backBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.04), frameMat);
  backBox.position.set(0, 0.15, -0.09);
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.3, 0.2), frameMat);
  sideL.position.set(-0.098, 0.15, 0);
  const sideR = sideL.clone();
  sideR.position.x = 0.098;
  const topBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.032, 0.21), frameMat);
  topBox.position.set(0, 0.305, 0);
  const botBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.21), frameMat);
  botBox.position.set(0, 0.012, 0);
  const backGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.26), interiorMat);
  backGlow.position.set(0, 0.155, -0.068);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.01, 0.16), interiorMat);
  shelf.position.set(0, 0.15, 0);
  cooler.add(backBox, sideL, sideR, topBox, botBox, backGlow, shelf);

  // Pepsi bottles on top shelf (left/center) & Water bottles on bottom shelf
  const pepsiMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.25, flatShading: true });
  const pepsiRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4, flatShading: true });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.18,
    transparent: true,
    opacity: 0.82,
    flatShading: true,
  });

  [-0.045, 0.0, 0.045].forEach((bx) => {
    const pBody = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.088, 7), pepsiMat);
    pBody.position.set(bx, 0.202, 0.01);
    const pBand = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.022, 7), pepsiRedMat);
    pBand.position.set(bx, 0.204, 0.01);
    cooler.add(pBody, pBand);

    const wBody = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.086, 7), waterMat);
    wBody.position.set(bx, 0.072, 0.01);
    cooler.add(wBody);
  });

  // Sliding glass door with white handle bar
  const slidingDoor = new THREE.Group();
  slidingDoor.position.set(0, 0.155, 0.102);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.265, 0.012), glassMat);
  const doorHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.014, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }),
  );
  doorHandle.position.set(0, -0.09, 0.012);
  slidingDoor.add(doorGlass, doorHandle);
  cooler.add(slidingDoor);

  group.add(cooler);

  // Hitboxes: Closed door covers front; when open, upper half = Pepsi, lower half = Water!
  const coolerHb = makeBoxHitbox(
    'drinks_cooler',
    0.23,
    0.32,
    0.24,
    new THREE.Vector3(coolerPos.x, counterY + 0.16, coolerPos.z + 0.02),
  );
  const pepsiHb = makeBoxHitbox(
    'drink_pepsi',
    0.21,
    0.15,
    0.2,
    new THREE.Vector3(coolerPos.x, counterY + 0.23, coolerPos.z + 0.01),
  );
  const waterHb = makeBoxHitbox(
    'drink_water',
    0.21,
    0.14,
    0.2,
    new THREE.Vector3(coolerPos.x, counterY + 0.08, coolerPos.z + 0.01),
  );
  hitboxes.push(coolerHb, pepsiHb, waterHb);

  // 2. Sugarcane Juice ("عصير قصب") Dispenser Tank + Cup + Pouring Stream
  const caneGroup = new THREE.Group();
  caneGroup.position.set(sugarcanePos.x, counterY, sugarcanePos.z);

  const baseMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.72, flatShading: true });
  const juiceMat = new THREE.MeshStandardMaterial({
    color: 0xa3c948,
    emissive: 0x4d7c0f,
    emissiveIntensity: 0.18,
    roughness: 0.25,
    flatShading: true,
  });
  const tankGlassMat = new THREE.MeshStandardMaterial({
    color: 0xecfccb,
    roughness: 0.15,
    transparent: true,
    opacity: 0.45,
  });

  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.15), baseMat);
  stand.position.set(0, 0.045, -0.02);
  const tankJuice = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.135, 10), juiceMat);
  tankJuice.position.set(0, 0.162, -0.02);
  const tankShell = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.165, 10), tankGlassMat);
  tankShell.position.set(0, 0.175, -0.02);
  const tankLid = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.018, 10), baseMat);
  tankLid.position.set(0, 0.265, -0.02);

  const tapSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.045, 7), baseMat);
  tapSpout.rotation.x = Math.PI / 2;
  tapSpout.position.set(0, 0.115, 0.055);
  const sugarcaneTapHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.048, 0.014),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 }),
  );
  sugarcaneTapHandle.position.set(0, 0.138, 0.072);

  const sugarcaneStream = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.095, 6), juiceMat);
  sugarcaneStream.position.set(0, 0.068, 0.072);
  sugarcaneStream.visible = false;

  // Cup placed under tap with live rising golden-green juice + foam
  const sugarcaneCupGroup = new THREE.Group();
  sugarcaneCupGroup.position.set(0, 0.0, 0.072);
  sugarcaneCupGroup.visible = false;
  const cupWall = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 0.085, 9, 1, true), glassMat);
  cupWall.position.y = 0.044;
  const sugarcaneLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.023, 0.076, 9), juiceMat);
  sugarcaneLiquid.position.y = 0.04;
  sugarcaneLiquid.scale.y = 0.05;
  sugarcaneCupGroup.add(sugarcaneLiquid, cupWall);

  caneGroup.add(stand, tankJuice, tankShell, tankLid, tapSpout, sugarcaneTapHandle, sugarcaneStream, sugarcaneCupGroup);
  group.add(caneGroup);

  const caneHb = makeBoxHitbox(
    'sugarcane_tap',
    0.2,
    0.28,
    0.22,
    new THREE.Vector3(sugarcanePos.x, counterY + 0.14, sugarcanePos.z + 0.01),
  );
  hitboxes.push(caneHb);

  return {
    group,
    slidingDoor,
    sugarcaneCupGroup,
    sugarcaneLiquid,
    sugarcaneStream,
    sugarcaneTapHandle,
    hitboxes,
  };
}

export interface HawawshiStationRig {
  group: THREE.Group;
  pressLid: THREE.Group;
  pressLoaf: THREE.Group;
  pressLoafMat: THREE.MeshStandardMaterial;
  boardLoafWhole: THREE.Group;
  boardHalfL: THREE.Mesh;
  boardHalfR: THREE.Mesh;
  hitboxes: THREE.Mesh[];
}

export function buildHawawshiStation(
  stackPos: THREE.Vector3,
  pressPos: THREE.Vector3,
  boardPos: THREE.Vector3,
  counterY: number,
  textures: ProceduralTextureSet,
): HawawshiStationRig {
  const group = new THREE.Group();
  const hitboxes: THREE.Mesh[] = [];

  const rawLoafMat = new THREE.MeshStandardMaterial({
    map: textures.baladiCrust,
    color: 0xf4dec0,
    roughness: 0.85,
    flatShading: true,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    roughness: 0.42,
    metalness: 0.72,
    flatShading: true,
  });
  const handleRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5, flatShading: true });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xa46c38, roughness: 0.78, flatShading: true });

  // 1. Stack of raw stuffed Hawawshi loaves
  const stackG = new THREE.Group();
  stackG.position.set(stackPos.x, counterY, stackPos.z);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.016, 10), ironMat);
  plate.position.y = 0.008;
  stackG.add(plate);
  for (let i = 0; i < 3; i += 1) {
    const loaf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.074, 0.024, 10), rawLoafMat);
    loaf.position.set((i % 2 - 0.5) * 0.006, 0.028 + i * 0.024, 0);
    stackG.add(loaf);
  }
  group.add(stackG);
  hitboxes.push(
    makeBoxHitbox('hawawshi_stack', 0.2, 0.14, 0.2, new THREE.Vector3(stackPos.x, counterY + 0.07, stackPos.z)),
  );

  // 2. Cast-iron Grill Press with hinged top plate
  const pressG = new THREE.Group();
  pressG.position.set(pressPos.x, counterY, pressPos.z);
  const pressBase = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.036, 0.19), ironMat);
  pressBase.position.y = 0.018;
  pressG.add(pressBase);

  const pressLoafMat = new THREE.MeshStandardMaterial({
    map: textures.baladiCrust,
    color: 0xf4dec0,
    roughness: 0.76,
    flatShading: true,
  });
  const pressLoaf = new THREE.Group();
  pressLoaf.position.set(0, 0.048, 0);
  const loafDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.076, 0.024, 10), pressLoafMat);
  const meatEdge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.07, 0.01, 10),
    new THREE.MeshStandardMaterial({ color: 0x6b2c1a, roughness: 0.7 }),
  );
  pressLoaf.add(loafDisc, meatEdge);
  pressLoaf.visible = false;
  pressG.add(pressLoaf);

  const pressLid = new THREE.Group();
  pressLid.position.set(0, 0.045, -0.09);
  const lidPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 0.18), ironMat);
  lidPlate.position.set(0, 0.018, 0.09);
  const lidHandle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.024), handleRedMat);
  lidHandle.position.set(0, 0.036, 0.19);
  pressLid.add(lidPlate, lidHandle);
  pressLid.rotation.x = -0.95;
  pressG.add(pressLid);
  group.add(pressG);
  hitboxes.push(
    makeBoxHitbox('hawawshi_press', 0.21, 0.16, 0.21, new THREE.Vector3(pressPos.x, counterY + 0.08, pressPos.z)),
  );

  // 3. Wooden Cutting Board for slicing Hawawshi in half
  const boardG = new THREE.Group();
  boardG.position.set(boardPos.x, counterY, boardPos.z);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.022, 0.17), woodMat);
  board.position.y = 0.011;
  boardG.add(board);

  const crispyMat = new THREE.MeshStandardMaterial({
    map: textures.baladiCrust,
    color: 0xd98a36,
    roughness: 0.65,
    flatShading: true,
  });
  const boardLoafWhole = new THREE.Group();
  boardLoafWhole.position.set(0, 0.034, 0);
  const boardHalfL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.074, 0.026, 10, 1, false, Math.PI, Math.PI),
    crispyMat,
  );
  const boardHalfR = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.074, 0.026, 10, 1, false, 0, Math.PI),
    crispyMat,
  );
  boardLoafWhole.add(boardHalfL, boardHalfR);
  boardLoafWhole.visible = false;
  boardG.add(boardLoafWhole);
  group.add(boardG);

  hitboxes.push(
    makeBoxHitbox('hawawshi_board', 0.21, 0.14, 0.19, new THREE.Vector3(boardPos.x, counterY + 0.07, boardPos.z)),
  );

  return {
    group,
    pressLid,
    pressLoaf,
    pressLoafMat,
    boardLoafWhole,
    boardHalfL,
    boardHalfR,
    hitboxes,
  };
}

export interface MintTeaStationRig {
  group: THREE.Group;
  teapotGroup: THREE.Group;
  teaCupGroup: THREE.Group;
  teaLiquid: THREE.Mesh;
  teaMintLeaf: THREE.Mesh;
  teaStream: THREE.Mesh;
  hitboxes: THREE.Mesh[];
}

export function buildMintTeaStation(
  teapotPos: THREE.Vector3,
  cupsPos: THREE.Vector3,
  mintPos: THREE.Vector3,
  counterY: number,
): MintTeaStationRig {
  const group = new THREE.Group();
  const hitboxes: THREE.Mesh[] = [];

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe6ad38, roughness: 0.24, metalness: 0.85, flatShading: true });
  const burnerMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.55, metalness: 0.6, flatShading: true });
  const amberTeaMat = new THREE.MeshStandardMaterial({
    color: 0x9a3412,
    emissive: 0x431407,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.14,
    transparent: true,
    opacity: 0.44,
  });
  const mintMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.52, flatShading: true });

  // 1. Simmering Brass Teapot on Mini Burner
  const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.076, 0.028, 10), burnerMat);
  burner.position.set(teapotPos.x, counterY + 0.014, teapotPos.z);
  group.add(burner);

  const teapotGroup = new THREE.Group();
  teapotGroup.position.set(teapotPos.x, counterY + 0.03, teapotPos.z);
  const potBody = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), brassMat);
  potBody.scale.set(1, 0.85, 1);
  potBody.position.y = 0.048;
  const potLid = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.025, 8), brassMat);
  potLid.position.y = 0.1;
  const potSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.065, 7), brassMat);
  potSpout.position.set(0, 0.062, 0.058);
  potSpout.rotation.x = 0.9;
  const potHandle = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.007, 5, 10), burnerMat);
  potHandle.rotation.y = Math.PI / 2;
  potHandle.position.set(0, 0.058, -0.058);
  teapotGroup.add(potBody, potLid, potSpout, potHandle);
  group.add(teapotGroup);

  const teaStream = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.11, 6), amberTeaMat);
  teaStream.position.set(cupsPos.x, counterY + 0.095, cupsPos.z);
  teaStream.visible = false;
  group.add(teaStream);

  hitboxes.push(
    makeBoxHitbox('teapot', 0.19, 0.18, 0.19, new THREE.Vector3(teapotPos.x, counterY + 0.09, teapotPos.z)),
  );

  // 2. Glass Tea Cups Tray + Active Pouring Cup
  const cupsBase = new THREE.Group();
  cupsBase.position.set(cupsPos.x, counterY, cupsPos.z);
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.078, 0.012, 10), brassMat);
  tray.position.y = 0.006;
  cupsBase.add(tray);

  const spareCup = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.064, 8), glassMat);
  spareCup.position.set(-0.042, 0.044, -0.018);
  cupsBase.add(spareCup);

  const teaCupGroup = new THREE.Group();
  teaCupGroup.position.set(0.018, 0.012, 0.012);
  teaCupGroup.visible = false;
  const cupGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.074, 9, 1, true), glassMat);
  cupGlass.position.y = 0.038;
  const teaLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.064, 9), amberTeaMat);
  teaLiquid.position.y = 0.034;
  teaLiquid.scale.y = 0.05;
  const teaMintLeaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.014, 0), mintMat);
  teaMintLeaf.scale.set(1.2, 0.35, 0.9);
  teaMintLeaf.position.set(0, 0.068, 0);
  teaMintLeaf.visible = false;
  teaCupGroup.add(teaLiquid, cupGlass, teaMintLeaf);
  cupsBase.add(teaCupGroup);
  group.add(cupsBase);

  hitboxes.push(
    makeBoxHitbox('tea_cups', 0.19, 0.15, 0.19, new THREE.Vector3(cupsPos.x, counterY + 0.075, cupsPos.z)),
  );

  // 3. Fresh Mint Bowl (نعناع)
  const mintG = new THREE.Group();
  mintG.position.set(mintPos.x, counterY, mintPos.z);
  const mBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.045, 0.04, 9), brassMat);
  mBowl.position.y = 0.02;
  mintG.add(mBowl);
  for (let i = 0; i < 6; i += 1) {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.019, 0), mintMat);
    const a = (i / 6) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.024, 0.048 + (i % 2) * 0.008, Math.sin(a) * 0.024);
    leaf.scale.set(1.3, 0.36, 0.85);
    leaf.rotation.y = a;
    mintG.add(leaf);
  }
  group.add(mintG);

  hitboxes.push(
    makeBoxHitbox('mint_bowl', 0.18, 0.14, 0.18, new THREE.Vector3(mintPos.x, counterY + 0.07, mintPos.z)),
  );

  return {
    group,
    teapotGroup,
    teaCupGroup,
    teaLiquid,
    teaMintLeaf,
    teaStream,
    hitboxes,
  };
}

export interface CoffeeStationRig {
  group: THREE.Group;
  kanakaGroup: THREE.Group;
  flameMat: THREE.MeshStandardMaterial;
  hitboxes: THREE.Mesh[];
}

/**
 * Jana (@janaehab.00) — Tier 3 Exclusive Egyptian Coffee Corner (ركن القهوة ☕).
 * Brass spirit burner (سبرتاية), copper kanaka (كنكة), and white-and-gold Egyptian finjans.
 */
export function buildCoffeeStation(pos: THREE.Vector3, counterY: number): CoffeeStationRig {
  const group = new THREE.Group();
  group.position.set(pos.x, counterY, pos.z);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd99b26,
    roughness: 0.24,
    metalness: 0.85,
    flatShading: true,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc26932,
    roughness: 0.28,
    metalness: 0.82,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x4a2511,
    roughness: 0.8,
    flatShading: true,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x3b82f6,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const porcelainMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf0,
    roughness: 0.22,
    flatShading: true,
  });
  const coffeeLiquidMat = new THREE.MeshStandardMaterial({
    color: 0x3b1f0e,
    roughness: 0.25,
  });
  const cremaMat = new THREE.MeshStandardMaterial({
    color: 0xb67b42,
    roughness: 0.45,
  });

  // Ornate brass coffee tray
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.105, 0.012, 12), brassMat);
  tray.position.y = 0.006;
  tray.receiveShadow = true;
  group.add(tray);

  // Spirit burner (سبرتاية) base + small flame ring
  const burnerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.042, 10), brassMat);
  burnerBase.position.set(-0.028, 0.032, -0.016);
  burnerBase.castShadow = true;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.026, 7), flameMat);
  flame.position.set(-0.028, 0.062, -0.016);
  group.add(burnerBase, flame);

  // Copper Kanaka (كنكة) perched atop the burner
  const kanakaGroup = new THREE.Group();
  kanakaGroup.position.set(-0.028, 0.066, -0.016);
  const kanakaBody = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.034, 0.068, 10), copperMat);
  kanakaBody.position.y = 0.034;
  kanakaBody.castShadow = true;
  const kanakaFoam = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.006, 9), cremaMat);
  kanakaFoam.position.y = 0.066;
  const kanakaHandle = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.088), woodMat);
  kanakaHandle.position.set(0.0, 0.058, 0.055);
  kanakaHandle.rotation.x = -0.22;
  kanakaGroup.add(kanakaBody, kanakaFoam, kanakaHandle);
  group.add(kanakaGroup);

  // Two stacked Egyptian demitasse coffee cups (فناجين قهوة) beside the burner
  const makeFinjan = (fx: number, fz: number) => {
    const f = new THREE.Group();
    f.position.set(fx, 0.012, fz);
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 0.006, 9), porcelainMat);
    saucer.position.y = 0.003;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.015, 0.036, 9), porcelainMat);
    cup.position.y = 0.023;
    cup.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0025, 5, 10), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.041;
    const brew = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.004, 8), coffeeLiquidMat);
    brew.position.y = 0.038;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.003, 5, 8), porcelainMat);
    handle.position.set(0.022, 0.024, 0);
    f.add(saucer, cup, rim, brew, handle);
    return f;
  };

  group.add(makeFinjan(0.048, 0.018), makeFinjan(0.042, -0.042));

  const hitbox = makeBoxHitbox(
    'coffee_station',
    0.24,
    0.19,
    0.24,
    new THREE.Vector3(pos.x, counterY + 0.09, pos.z),
  );

  return { group, kanakaGroup, flameMat, hitboxes: [hitbox] };
}

export interface DeliveryStationRig {
  group: THREE.Group;
  phoneHandset: THREE.Mesh;
  bagGroup: THREE.Group;
  bagFlap: THREE.Mesh;
  hitboxes: THREE.Mesh[];
}

export function buildDeliveryStation(
  phonePos: THREE.Vector3,
  bagPos: THREE.Vector3,
  counterY: number,
): DeliveryStationRig {
  const group = new THREE.Group();
  const hitboxes: THREE.Mesh[] = [];

  // 1. Retro Counter Telephone
  const phoneG = new THREE.Group();
  phoneG.position.set(phonePos.x, counterY, phonePos.z);
  const phoneRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, flatShading: true });
  const dialMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.1), phoneRed);
  base.position.y = 0.028;
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 10), dialMat);
  dial.rotation.x = Math.PI / 3;
  dial.position.set(0, 0.054, 0.032);
  const phoneHandset = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.095, 4, 6), phoneRed);
  phoneHandset.rotation.z = Math.PI / 2;
  phoneHandset.position.set(0, 0.072, -0.012);
  phoneG.add(base, dial, phoneHandset);
  group.add(phoneG);
  hitboxes.push(
    makeBoxHitbox('delivery_phone', 0.18, 0.15, 0.16, new THREE.Vector3(phonePos.x, counterY + 0.075, phonePos.z)),
  );

  // 2. Brown Paper Delivery Bag
  const bagGroup = new THREE.Group();
  bagGroup.position.set(bagPos.x, counterY, bagPos.z);
  bagGroup.visible = false;
  const kraftMat = new THREE.MeshStandardMaterial({ color: 0xb9854c, roughness: 0.88, flatShading: true });
  const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.165, 0.095), kraftMat);
  bagBody.position.y = 0.082;
  const bagFlap = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.042, 0.098), kraftMat);
  bagFlap.position.set(0, 0.175, 0);
  bagGroup.add(bagBody, bagFlap);
  group.add(bagGroup);

  hitboxes.push(
    makeBoxHitbox('delivery_bag', 0.2, 0.22, 0.18, new THREE.Vector3(bagPos.x, counterY + 0.11, bagPos.z)),
  );

  return { group, phoneHandset, bagGroup, bagFlap, hitboxes };
}

export interface RaidCoverRig {
  group: THREE.Group;
  coverSheet: THREE.Mesh;
  hitbox: THREE.Mesh;
}

export function buildRaidGriddleCover(griddleWidth: number, counterY: number): RaidCoverRig {
  const group = new THREE.Group();
  group.position.set(0, counterY + 0.075, -0.115);
  group.visible = false;

  const sheetMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.42,
    metalness: 0.62,
    flatShading: true,
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });

  const coverSheet = new THREE.Mesh(new THREE.BoxGeometry(griddleWidth + 0.08, 0.022, 0.68), sheetMat);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.028, 0.036), handleMat);
  handle.position.set(0, 0.024, 0.24);
  coverSheet.add(handle);
  group.add(coverSheet);

  const hitbox = makeBoxHitbox(
    'raid_cover',
    griddleWidth + 0.24,
    0.26,
    0.78,
    new THREE.Vector3(0, counterY + 0.14, -0.115),
  );
  return { group, coverSheet, hitbox };
}

export interface AssistantRig {
  root: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
}

export function buildAssistantRig(): AssistantRig {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd89c72, roughness: 0.68, flatShading: true });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.78, flatShading: true });
  const apronMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85, flatShading: true });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72, flatShading: true });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.52, 8), shirtMat);
  torso.position.y = 0.92;
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.06), apronMat);
  apron.position.set(0, 0.88, 0.15);

  const head = new THREE.Group();
  head.position.set(0, 1.34, 0);
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.145, 1), skinMat);
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.152, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52),
    capMat,
  );
  cap.position.y = 0.03;
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.12), capMat);
  brim.position.set(0, 0.055, 0.13);
  head.add(skull, cap, brim);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.22, 1.08, 0.04);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.28, 4, 6), shirtMat);
  arm.position.y = -0.14;
  const spatula = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.01, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 }),
  );
  spatula.position.set(0, -0.32, 0.1);
  rightArm.add(arm, spatula);

  root.add(torso, apron, head, rightArm);
  return { root, rightArm, head };
}

export interface ThemeDecorRig {
  group: THREE.Group;
  fanousPivot: THREE.Group | null;
  neonMats: THREE.MeshStandardMaterial[];
}

export function buildThemeDecorations(
  theme: CartThemeId,
  counterWidth: number,
  counterY: number,
  textures: ProceduralTextureSet,
): ThemeDecorRig {
  const group = new THREE.Group();
  let fanousPivot: THREE.Group | null = null;
  const neonMats: THREE.MeshStandardMaterial[] = [];

  if (theme === 'ramadan') {
    // Festive Khayamiya front counter valance
    const khMat = new THREE.MeshStandardMaterial({
      map: textures.khayamiyaBanner,
      roughness: 0.82,
      side: THREE.DoubleSide,
    });
    const valance = new THREE.Mesh(new THREE.BoxGeometry(counterWidth + 0.06, 0.16, 0.04), khMat);
    valance.position.set(0, counterY + 1.57, -0.66);
    group.add(valance);

    // Swaying Glowing 3D Egyptian Fanous hanging on left-front canopy corner
    fanousPivot = new THREE.Group();
    fanousPivot.position.set(-counterWidth * 0.36, counterY + 1.56, -0.56);
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xe6ad38, roughness: 0.26, metalness: 0.85, flatShading: true });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xff9f1c,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 5), brassMat);
    chain.position.y = -0.08;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.09, 6), brassMat);
    cap.position.y = -0.18;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.048, 0.14, 6), glowMat);
    body.position.y = -0.29;
    const base = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.06, 6), brassMat);
    base.position.y = -0.38;
    fanousPivot.add(chain, cap, body, base);
    group.add(fanousPivot);
  } else if (theme === 'neon') {
    const cyanNeon = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const pinkNeon = new THREE.MeshStandardMaterial({
      color: 0xf0abfc,
      emissive: 0xd946ef,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    neonMats.push(cyanNeon, pinkNeon);

    const topStrip = new THREE.Mesh(new THREE.BoxGeometry(counterWidth, 0.022, 0.022), cyanNeon);
    topStrip.position.set(0, counterY + 0.095, -0.65);
    const frontStrip = new THREE.Mesh(new THREE.BoxGeometry(counterWidth, 0.02, 0.02), pinkNeon);
    frontStrip.position.set(0, counterY - 0.045, 0.51);
    const underStrip = new THREE.Mesh(new THREE.BoxGeometry(counterWidth - 0.1, 0.022, 0.022), cyanNeon);
    underStrip.position.set(0, 0.31, 0.52);
    group.add(topStrip, frontStrip, underStrip);
  }

  return { group, fanousPivot, neonMats };
}

export interface CustomCartSignRig {
  group: THREE.Group;
  material: THREE.MeshStandardMaterial;
  updateName: (name: string, theme: CartThemeId) => void;
}

export function buildCustomCartSign(
  cartName: string,
  theme: CartThemeId,
  counterWidth: number,
  counterY: number,
): CustomCartSignRig {
  const group = new THREE.Group();
  let tex = createCustomCartSignTexture(cartName, theme);
  const material = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: theme === 'neon' ? tex : null,
    emissive: theme === 'neon' ? 0xffffff : 0xffe4a0,
    emissiveIntensity: theme === 'neon' ? 0.9 : 0.14,
    roughness: 0.35,
  });

  const boardW = Math.min(1.42, counterWidth * 0.72);
  const frameMat = new THREE.MeshStandardMaterial({
    color: theme === 'neon' ? 0x0f172a : 0x5a2d14,
    roughness: 0.55,
    flatShading: true,
  });
  const backing = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.06, 0.34, 0.045), frameMat);
  const frontPlane = new THREE.Mesh(new THREE.PlaneGeometry(boardW, 0.3), material);
  frontPlane.position.z = 0.025;
  group.add(backing, frontPlane);
  group.position.set(0, counterY + 1.44, -0.58);

  const updateName = (nextName: string, nextTheme: CartThemeId) => {
    const nextTex = createCustomCartSignTexture(nextName, nextTheme);
    material.map = nextTex;
    material.emissiveMap = nextTheme === 'neon' ? nextTex : null;
    material.emissiveIntensity = nextTheme === 'neon' ? 0.9 : 0.16;
    material.needsUpdate = true;
    tex.dispose();
    tex = nextTex;
  };

  return { group, material, updateName };
}

export interface BuzzingFlyRig {
  root: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
}

export function buildBuzzingFlyRig(): BuzzingFlyRig {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.4, flatShading: true });
  const wingMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), bodyMat);
  body.scale.set(0.85, 0.8, 1.35);
  const wingGeom = new THREE.PlaneGeometry(0.044, 0.024);
  const wingL = new THREE.Mesh(wingGeom, wingMat);
  wingL.position.set(-0.024, 0.012, 0);
  const wingR = new THREE.Mesh(wingGeom, wingMat);
  wingR.position.set(0.024, 0.012, 0);
  root.add(body, wingL, wingR);
  return { root, wingL, wingR };
}

export function buildHeldDrinkModels(): {
  pepsiGroup: THREE.Group;
  pepsiCap: THREE.Mesh;
  waterGroup: THREE.Group;
  sugarcaneCup: THREE.Group;
  mintTeaCup: THREE.Group;
  coffeeCup: THREE.Group;
} {
  const pepsiGroup = new THREE.Group();
  const pMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.25, flatShading: true });
  const pLabel = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4, flatShading: true });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.8 });
  const pBody = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.145, 9), pMat);
  pBody.position.y = 0.02;
  const pBand = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.04, 9), pLabel);
  pBand.position.y = 0.02;
  const pNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.025, 0.04, 9), pMat);
  pNeck.position.y = 0.11;
  const pepsiCap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.014, 8), capMat);
  pepsiCap.position.y = 0.136;
  pepsiGroup.add(pBody, pBand, pNeck, pepsiCap);

  const waterGroup = new THREE.Group();
  const wMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.18,
    transparent: true,
    opacity: 0.8,
    flatShading: true,
  });
  const wBody = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.026, 0.15, 9), wMat);
  wBody.position.y = 0.02;
  const wCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.018, 8),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 }),
  );
  wCap.position.y = 0.11;
  waterGroup.add(wBody, wCap);

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.14,
    transparent: true,
    opacity: 0.45,
  });
  const sugarcaneCup = new THREE.Group();
  const scWall = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.11, 10, 1, true), glassMat);
  scWall.position.y = 0.03;
  const scJuice = new THREE.Mesh(
    new THREE.CylinderGeometry(0.033, 0.026, 0.09, 10),
    new THREE.MeshStandardMaterial({ color: 0xa3c948, roughness: 0.25 }),
  );
  scJuice.position.y = 0.024;
  const scFoam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.033, 0.016, 10),
    new THREE.MeshStandardMaterial({ color: 0xf7fee7, roughness: 0.6 }),
  );
  scFoam.position.y = 0.075;
  sugarcaneCup.add(scJuice, scFoam, scWall);

  const mintTeaCup = new THREE.Group();
  const mtWall = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 0.095, 10, 1, true), glassMat);
  mtWall.position.y = 0.025;
  const mtTea = new THREE.Mesh(
    new THREE.CylinderGeometry(0.029, 0.023, 0.075, 10),
    new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.2 }),
  );
  mtTea.position.y = 0.02;
  const mtLeaf = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.016, 0),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 }),
  );
  mtLeaf.scale.set(1.2, 0.35, 0.9);
  mtLeaf.position.set(0, 0.062, 0);
  mintTeaCup.add(mtTea, mtLeaf, mtWall);

  // Held Egyptian Coffee Finjan (فنجان قهوة بوش)
  const coffeeCup = new THREE.Group();
  const cPorcelain = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.22, flatShading: true });
  const cGold = new THREE.MeshStandardMaterial({ color: 0xe6ad38, roughness: 0.24, metalness: 0.85 });
  const cCrema = new THREE.MeshStandardMaterial({ color: 0xb67b42, roughness: 0.35 });
  const cSaucer = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.036, 0.008, 10), cPorcelain);
  cSaucer.position.y = -0.012;
  const cBody = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.024, 0.056, 10), cPorcelain);
  cBody.position.y = 0.018;
  const cRim = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0035, 6, 12), cGold);
  cRim.rotation.x = Math.PI / 2;
  cRim.position.y = 0.046;
  const cTop = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.006, 10), cCrema);
  cTop.position.y = 0.042;
  const cHandle = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 5, 8), cPorcelain);
  cHandle.position.set(0.036, 0.02, 0);
  coffeeCup.add(cSaucer, cBody, cRim, cTop, cHandle);

  return { pepsiGroup, pepsiCap, waterGroup, sugarcaneCup, mintTeaCup, coffeeCup };
}

export function buildHeldKnifeModel(): THREE.Group {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.006, 0.034, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.9, flatShading: true }),
  );
  blade.position.z = -0.11;
  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.024, 0.09),
    new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.75, flatShading: true }),
  );
  handle.position.z = 0.02;
  g.add(blade, handle);
  return g;
}

export function buildHeldHawawshiModel(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const crispyMat = new THREE.MeshStandardMaterial({
    map: textures.baladiCrust,
    color: 0xd98a36,
    roughness: 0.65,
    flatShading: true,
  });
  const meatMat = new THREE.MeshStandardMaterial({ color: 0x6b2c1a, roughness: 0.72, flatShading: true });
  const halfL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.08, 0.028, 10, 1, false, Math.PI, Math.PI),
    crispyMat,
  );
  halfL.position.set(-0.012, 0.018, 0);
  halfL.rotation.z = 0.12;
  const halfR = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.08, 0.028, 10, 1, false, 0, Math.PI),
    crispyMat,
  );
  halfR.position.set(0.012, 0.018, 0);
  halfR.rotation.z = -0.12;
  const meatFill = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.14), meatMat);
  meatFill.position.set(0, 0.018, 0);
  g.add(halfL, halfR, meatFill);
  return g;
}

export interface PyrosolCanModel {
  group: THREE.Group;
  glowMat: THREE.MeshStandardMaterial;
}

/**
 * Iconic Egyptian red-and-yellow Pyrosol (بيروسول) aerosol bug spray can
 * placed on the side of the cart counter and held in the right hand during spray.
 */
export function buildPyrosolCanModel(): PyrosolCanModel {
  const group = new THREE.Group();

  const redBodyMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.3,
    metalness: 0.28,
    flatShading: true,
  });
  const yellowLabelMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.34,
    metalness: 0.12,
    flatShading: true,
  });
  const darkStripeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    flatShading: true,
  });
  const metalDomeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.24,
    metalness: 0.85,
    flatShading: true,
  });
  const whiteCapMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    flatShading: true,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0,
    roughness: 0.25,
    transparent: true,
    opacity: 0.9,
  });

  // Main tall crimson aerosol cylinder
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.033, 0.145, 10), redBodyMat);
  body.position.y = 0.074;
  body.castShadow = true;

  // Classic bold yellow Pyrosol wrap band + dark accent stripes
  const yellowBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0332, 0.0336, 0.062, 10), yellowLabelMat);
  yellowBand.position.y = 0.076;
  const darkTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.0336, 0.0336, 0.011, 10), darkStripeMat);
  darkTrim.position.y = 0.044;

  // Crimped metallic aerosol dome shoulder
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.032, 0.022, 10), metalDomeMat);
  shoulder.position.y = 0.157;

  // White spray actuator head + red spray nozzle tip
  const actuator = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.022, 8), whiteCapMat);
  actuator.position.y = 0.178;
  const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.014), redBodyMat);
  nozzle.position.set(0, 0.181, -0.013);

  // Subtle base glow ring that pulses bright yellow/gold whenever buzzing flies appear
  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.006, 6, 14), glowMat);
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.006;

  group.add(body, yellowBand, darkTrim, shoulder, actuator, nozzle, glowRing);
  return { group, glowMat };
}

