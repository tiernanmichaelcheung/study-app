import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, test, expect } from 'vitest';
import { StarButton } from '@/shared/components/Common';
import { useState } from 'react';
afterEach(cleanup);
test('shared star control exposes toggle semantics', () => {
  function Demo() {
    const [star, setStar] = useState(false);
    return <StarButton starred={star} onClick={() => setStar((s) => !s)} />;
  }
  render(<Demo />);
  fireEvent.click(screen.getByRole('button', { name: 'Star card' }));
  expect(screen.getByRole('button', { name: 'Unstar card' }).getAttribute('aria-pressed')).toBe(
    'true',
  );
});
