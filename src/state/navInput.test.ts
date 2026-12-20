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
    ['w', 'forward', 1],
    ['ArrowUp', 'forward', 1],
    ['s', 'forward', -1],
    ['ArrowDown', 'forward', -1],
    ['a', 'strafe', -1],
    ['ArrowLeft', 'strafe', -1],
    ['d', 'strafe', 1],
    ['ArrowRight', 'strafe', 1],
    ['q', 'rotate', 1],
    ['e', 'rotate', -1],
    ['+', 'zoom', 1],
    ['=', 'zoom', 1],
    ['-', 'zoom', -1],
  ])('maps %s to %s %i while held', (key, axis, value) => {
    expect(navInput.keyDown(key)).toBe(true);
    expect(navInput.read()).toEqual({ axes: { ...STILL, [axis]: value }, fast: false, active: true });
    navInput.keyUp(key);
    expect(navInput.read().active).toBe(false);
  });

  it('ignores keys that are not for navigation', () => {
    expect(navInput.keyDown('x')).toBe(false);
    expect(navInput.read().active).toBe(false);
  });

  it('combines keys of different axes', () => {
    navInput.keyDown('w');
    navInput.keyDown('d');
    expect(navInput.read().axes).toEqual({ ...STILL, forward: 1, strafe: 1 });
  });

  it('cancels out opposite keys', () => {
    navInput.keyDown('a');
    navInput.keyDown('d');
    expect(navInput.read()).toMatchObject({ axes: STILL, active: false });
  });

  it('never goes past 1 when a key and a button push the same way', () => {
    navInput.keyDown('w');
    navInput.keyDown('ArrowUp');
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
    expect(navInput.keyDown('Shift')).toBe(false);
    expect(navInput.read()).toMatchObject({ fast: true, active: false });
  });

  it('releases a letter whose case changed because of Shift', () => {
    navInput.keyDown('Shift');
    navInput.keyDown('W');
    navInput.keyUp('Shift');
    navInput.keyUp('w');
    expect(navInput.read()).toMatchObject({ fast: false, active: false });
  });

  it('clear() releases keys and buttons, as when the window loses focus', () => {
    navInput.keyDown('w');
    navInput.keyDown('Shift');
    navInput.setButton('zoom', 1);
    navInput.clear();
    expect(navInput.read()).toEqual({ axes: STILL, fast: false, active: false });
  });
});
