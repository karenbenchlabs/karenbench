import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

/* Fonts are self hosted: the production policy allows fonts from this origin only. Latin subsets. */
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/chivo-mono/wght.css';
import '@fontsource/stix-two-text/latin-400-italic.css';
import '@fontsource/stix-two-text/latin-700-italic.css';
import '@fontsource/reenie-beanie/latin-400.css';

/* Order matters: tokens, then the base and the type roles, then component modules (pulled in by App). */
import './styles/tokens.css';
import './styles/base.css';

import App from './App';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
