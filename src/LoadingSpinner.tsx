/**
 * @fileoverview Shared internal loading indicator used across all page
 * components. Internal -- not exported from the package barrel.
 */

import { Center, Spinner } from '@sudobility/ui/components';

/**
 * A centred spinner, announced as a status ("Loading"). The shared
 * `Spinner` draws in the theme's colours on every platform.
 */
export function LoadingSpinner() {
  return (
    <Center className='py-12'>
      <Spinner loadingText='Loading' />
    </Center>
  );
}
