import { beforeEach, describe, expect, it } from 'vitest';
import { navInput } from './navInput';

const STILL = { strafe: 0, forward: 0, rotate: 0, tilt: 0, zoom: 0 };

describe('navInput', () => {
  // the module keeps its state between calls, so every test starts with nothing held
  beforeEach(() => navInput.clear());

  it('is idle when nothing is held', () => {
    expect(navInput.read()).toEqual({ axes: STILL, fast: false, active: false });
  });

  it.each([
    ['w', 'KeyW', 'forward', 1],
    ['ArrowUp', 'ArrowUp', 'forward', 1],
    ['s', 'KeyS', 'forward', -1],
    ['ArrowDown', 'ArrowDown', 'forward', -1],
    ['a', 'KeyA', 'strafe', -1],
    ['ArrowLeft', 'ArrowLeft', 'strafe', -1],
    ['d', 'KeyD', 'strafe', 1],
    ['ArrowRight', 'ArrowRight', 'strafe', 1],
    ['q', 'KeyQ', 'rotate', 1],
    ['e', 'KeyE', 'rotate', -1],
    ['+', 'NumpadAdd', 'zoom', 1],
    ['=', 'Equal', 'zoom', 1],
    ['-', 'Minus', 'zoom', -1],
  ])('maps %s (%s) to %s %i while held', (key, code, axis, value) => {
    expect(navInput.keyDown(key, code)).toBe(true);
    expect(navInput.read()).toEqual({ axes: { ...STILL, [axis]: value }, fast: false, active: true });
    navInput.keyUp(code);
    expect(navInput.read().active).toBe(false);
  });

  it('ignores keys that are not for navigation', () => {
    expect(navInput.keyDown('x', 'KeyX')).toBe(false);
    expect(navInput.read().active).toBe(false);
  });

  it('combines keys of different axes', () => {
    navInput.keyDown('w', 'KeyW');
    navInput.keyDown('d', 'KeyD');
    expect(navInput.read().axes).toEqual({ ...STILL, forward: 1, strafe: 1 });
  });

  it('cancels out opposite keys', () => {
    navInput.keyDown('a', 'KeyA');
    navInput.keyDown('d', 'KeyD');
    expect(navInput.read()).toMatchObject({ axes: STILL, active: false });
  });

  it('never goes past 1 when a key and a button push the same way', () => {
    navInput.keyDown('w', 'KeyW');
    navInput.keyDown('ArrowUp', 'ArrowUp');
    navInput.setButton('forward', 1);
    expect(navInput.read().axes.forward).toBe(1);
  });

  it('moves with the on-screen buttons until they are released', () => {
    navInput.setButton('rotate', -1);
    expect(navInput.read()).toMatchObject({ axes: { rotate: -1 }, active: true });
    navInput.setButton('rotate', 0);
    expect(navInput.read().active).toBe(false);
  });

  it('uses Shift only as a speed modifier', () => {
    // false: the browser keeps handling Shift, and Shift alone moves nothing
    expect(navInput.keyDown('Shift', 'ShiftLeft')).toBe(false);
    expect(navInput.read()).toMatchObject({ fast: true, active: false });
  });

  it('accepts letters typed with Shift or Caps Lock', () => {
    navInput.keyDown('W', 'KeyW');
    expect(navInput.read().axes.forward).toBe(1);
  });

  it('stops zooming in when Shift is released before the + key', () => {
    navInput.keyDown('Shift', 'ShiftLeft');
    navInput.keyDown('+', 'Equal');
    expect(navInput.read().axes.zoom).toBe(1);
    navInput.keyUp('ShiftLeft');
    navInput.keyUp('Equal'); // the browser now reports this key as "="
    expect(navInput.read()).toEqual({ axes: STILL, fast: false, active: false });
  });

  it('stops zooming out when Shift is pressed while - is held', () => {
    navInput.keyDown('-', 'Minus');
    navInput.keyDown('Shift', 'ShiftLeft');
    navInput.keyDown('_', 'Minus'); // key repeat, now typed with Shift
    expect(navInput.read()).toMatchObject({ axes: { zoom: -1 }, fast: true });
    navInput.keyUp('Minus');
    navInput.keyUp('ShiftLeft');
    expect(navInput.read()).toEqual({ axes: STILL, fast: false, active: false });
  });

  it('clear() releases keys and buttons, as when the window loses focus', () => {
    navInput.keyDown('w', 'KeyW');
    navInput.keyDown('Shift', 'ShiftLeft');
    navInput.setButton('zoom', 1);
    navInput.clear();
    expect(navInput.read()).toEqual({ axes: STILL, fast: false, active: false });
  });
});
