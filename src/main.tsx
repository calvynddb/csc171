import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Crawler from './crawler/Crawler';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Crawler />
  </StrictMode>
);
