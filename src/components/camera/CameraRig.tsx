import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CameraControls, type CameraControlsImpl } from '@react-three/drei';
import { Box3, PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three';
import { navInput } from '../../state/navInput';
import { useAppStore } from '../../state/useAppStore';
import { sampleHeight, type CityData } from '../../utils/cityGenerator';
import { damp } from '../../utils/damp';
import { prefersReducedMotion } from '../../utils/device';
import { cinematicPose, fitToAspect, presetPoses, type CameraPose } from './cameraPaths';

const USER_SMOOTH = 0.45;
const PRESET_SMOOTH = 1.1;
const CINEMATIC_SMOOTH = 1.5;
/** Minimum clearance kept between the camera and the geometry below it. */
const CLEARANCE = 7;
/** Without any input for this long, the free camera resumes the cinematic flight. */
const AUTO_RESUME_S = 60;
/** Highest point the orbit target may reach (keeps the pivot in the city, not in the sky). */
const TARGET_MAX_Y = 70;

const apply = (c: CameraControlsImpl, pose: CameraPose, animate: boolean) =>
  c.setLookAt(...pose.position, ...pose.target, animate);

/**
 * Aerial camera: cinematic flight, free orbit, panorama and close-up presets.
 * Built on camera-controls (smooth damping, transitions, zoom limits); the
 * city height field keeps the camera from ever entering a building.
 *
 * Free navigation: mouse / touch (camera-controls), WASD / arrows / Q E / + -
 * and the on-screen pad (navInput), double-click to fly to a spot, R to come
 * back to the overview. Any of these takes over from the cinematic flight,
 * which resumes by itself after a minute without input (never with the
 * system's "reduce motion" setting on: there it only starts on request).
 */
export function CameraRig({ city }: { city: CityData }) {
  const ref = useRef<CameraControlsImpl>(null);
  const cinematicTime = useRef(0);
  const lastInput = useRef(0);
  const mode = useAppStore((s) => s.mode);
  const nonce = useAppStore((s) => s.viewNonce);
  const homeNonce = useAppStore((s) => s.homeNonce);
  const R = city.coreRadius;
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const aspectRef = useRef(aspect);
  aspectRef.current = aspect;

  const touch = () => {
    lastInput.current = performance.now();
  };

  // slightly wider lens on portrait screens
  useEffect(() => {
    if (camera instanceof PerspectiveCamera) {
      camera.fov = aspect < 1 ? 60 : 50;
      camera.updateProjectionMatrix();
    }
  }, [camera, aspect]);

  // limits & initial framing
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.minDistance = 16;
    c.maxDistance = R * 2.6;
    c.minPolarAngle = 0.12;
    c.maxPolarAngle = 1.38;
    // zoom towards the pivot, not the cursor: zooming at the sky or at a wall
    // used to drag the pivot into odd places and leave awkward angles
    c.dollyToCursor = false;
    c.draggingSmoothTime = 0.12;
    c.smoothTime = USER_SMOOTH;
    c.azimuthRotateSpeed = 0.6;
    c.polarRotateSpeed = 0.6;
    c.truckSpeed = 1.2;
    c.setBoundary(new Box3(new Vector3(-R, 0, -R), new Vector3(R, TARGET_MAX_Y, R)));
  }, [R]);

  // first frame is already well framed: jump (no transition) to the cinematic start
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    apply(c, fitToAspect(cinematicPose(cinematicTime.current, R), aspectRef.current), false);
    if (import.meta.env.DEV) {
      // debugging handle for visual QA from the browser console
      (window as unknown as Record<string, unknown>).__neonCamera = c;
      (window as unknown as Record<string, unknown>).__neonCinematic = cinematicTime;
    }
  }, [R]);

  // presets
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    touch();
    if (mode === 'panorama' || mode === 'closeup') {
      c.smoothTime = PRESET_SMOOTH;
      apply(c, fitToAspect(presetPoses(R)[mode], aspectRef.current), true);
    } else if (mode === 'orbit') {
      c.smoothTime = USER_SMOOTH;
    }
  }, [mode, nonce, R]);

  // recenter: glide back to the home overview
  useEffect(() => {
    const c = ref.current;
    if (!c || homeNonce === 0) return;
    touch();
    c.smoothTime = PRESET_SMOOTH;
    apply(c, fitToAspect(presetPoses(R).home, aspectRef.current), true);
  }, [homeNonce, R]);

  // any user drag / wheel / touch takes over from the cinematic flight
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const onStart = () => {
      touch();
      c.smoothTime = USER_SMOOTH;
      const s = useAppStore.getState();
      if (s.mode === 'cinematic') s.setMode('orbit');
    };
    c.addEventListener('controlstart', onStart);
    c.addEventListener('control', touch);
    return () => {
      c.removeEventListener('controlstart', onStart);
      c.removeEventListener('control', touch);
    };
  }, []);

  // double-click / double-tap: fly to that spot of the city
  useEffect(() => {
    const el = gl.domElement;
    const ray = new Raycaster();
    const ndc = new Vector2();
    const hit = new Vector3();
    const onDbl = (e: MouseEvent) => {
      const c = ref.current;
      if (!c) return;
      const rect = el.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const { origin, direction } = ray.ray;
      if (direction.y > -0.02) return; // pointing at the sky: nothing to fly to
      // intersect the street plane, a little above ground so the pivot sits among the towers
      const t = (8 - origin.y) / direction.y;
      hit.copy(origin).addScaledVector(direction, t);
      hit.x = Math.max(-R, Math.min(R, hit.x));
      hit.z = Math.max(-R, Math.min(R, hit.z));
      touch();
      const s = useAppStore.getState();
      if (s.mode !== 'orbit') s.setMode('orbit');
      c.smoothTime = PRESET_SMOOTH * 0.8;
      void c.moveTo(hit.x, hit.y, hit.z, true);
      void c.dollyTo(Math.min(c.distance, 110), true);
    };
    el.addEventListener('dblclick', onDbl);
    return () => el.removeEventListener('dblclick', onDbl);
  }, [gl, camera, R]);

  useFrame(({ camera }, delta) => {
    const c = ref.current;
    if (!c) return;
    const s = useAppStore.getState();
    const dt = Math.min(delta, 0.1);

    // keyboard / on-screen pad
    const nav = navInput.read();
    if (nav.active) {
      touch();
      if (s.mode === 'cinematic') s.setMode('orbit');
      c.smoothTime = USER_SMOOTH * 0.5;
      const { strafe, forward, rotate, tilt, zoom } = nav.axes;
      // metres per second scale with how far out we are: precise up close, quick from above
      const speed = (nav.fast ? 2.5 : 1) * Math.min(110, Math.max(22, c.distance * 0.45)) * dt;
      if (strafe) c.truck(strafe * speed, 0, true);
      if (forward) c.forward(forward * speed, true);
      if (rotate || tilt) c.rotate(rotate * 0.9 * dt, -tilt * 0.6 * dt, true);
      if (zoom) c.dolly(zoom * c.distance * 0.9 * dt, true);
    }

    if (s.mode === 'cinematic') {
      cinematicTime.current += dt * s.speed;
      c.smoothTime = CINEMATIC_SMOOTH;
      const pose = fitToAspect(cinematicPose(cinematicTime.current, R), aspectRef.current);
      // lift the flight path over any tower that is close to it
      const [x, y, z] = pose.position;
      pose.position[1] = Math.max(y, sampleHeight(city.heightField, x, z, 16) + 16);
      apply(c, pose, true);
    } else if (lastInput.current > 0 && performance.now() - lastInput.current > AUTO_RESUME_S * 1000) {
      if (prefersReducedMotion()) touch(); // stay put, check again in a minute
      else s.setMode('cinematic');
    }

    // safety: keep a clearance above rooftops
    const p = camera.position;
    const minY = sampleHeight(city.heightField, p.x, p.z, 3) + CLEARANCE;
    if (p.y < minY) {
      p.y = damp(p.y, minY, 26, delta);
      c.setPosition(p.x, p.y, p.z, false);
    }
  });

  return <CameraControls ref={ref} makeDefault />;
}
