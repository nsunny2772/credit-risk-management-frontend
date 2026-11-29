import "vitest";
import type { TestingLibraryMatchers } from "@testing-library/jest-dom/matchers";

// Vitest 5 exposes custom assertions through the Matchers interface.
declare module "vitest" {
  // Declaration merging requires an interface for third-party matchers.
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends TestingLibraryMatchers<R, T> {}
}
