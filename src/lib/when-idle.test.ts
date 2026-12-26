import { afterEach, expect, it, vi } from "vitest";

import { whenIdle } from "./when-idle";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("waits for the browser to have time, but not for ever", () => {
  const request = vi.fn((_task: () => void, _options?: { timeout: number }) => 7);
  const cancel = vi.fn();
  vi.stubGlobal("requestIdleCallback", request);
  vi.stubGlobal("cancelIdleCallback", cancel);
  const task = vi.fn();
  const callOff = whenIdle(task, 300);
  expect(request).toHaveBeenCalledWith(task, { timeout: 300 });
  expect(task).not.toHaveBeenCalled();
  callOff();
  expect(cancel).toHaveBeenCalledWith(7);
});

it("runs after what is going on now where the browser cannot tell, unless called off", () => {
  vi.useFakeTimers();
  vi.stubGlobal("requestIdleCallback", undefined);
  const [first, second] = [vi.fn(), vi.fn()];
  whenIdle(first);
  whenIdle(second)();
  expect(first).not.toHaveBeenCalled();
  vi.runAllTimers();
  expect(first).toHaveBeenCalledOnce();
  expect(second).not.toHaveBeenCalled();
});
