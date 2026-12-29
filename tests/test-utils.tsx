/**
 * The few helpers the tests ported from `consumables_pages_rn` use, on
 * Testing Library: an async render that lets effects settle, a press, and a
 * microtask flush.
 */
import type { ReactElement } from 'react';
import { act, fireEvent, render as rtlRender } from '@testing-library/react';

export async function render(element: ReactElement) {
  let result!: ReturnType<typeof rtlRender>;
  await act(async () => {
    result = rtlRender(element);
  });
  return result;
}

export const firePress = (element: Element) => fireEvent.click(element);

export const flushPromises = () =>
  act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });
