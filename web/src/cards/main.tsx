import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/chivo-mono/wght.css';
import '@fontsource/stix-two-text/latin-400-italic.css';
import '@fontsource/stix-two-text/latin-700-italic.css';
import '@fontsource/reenie-beanie/latin-400.css';

import '../styles/tokens.css';
import '../styles/base.css';

import Footer from '../sections/Footer';
import Header from '../sections/Header';
import Hero from '../sections/Hero';
import Proof from '../sections/Proof';
import Cards from './index';

/* A workbench entry for the dev server only (card.html). It is not part of the build.
     /card.html?card=og        the share picture
     /card.html?card=banner    the X header
     /card.html?view=frame     header, hero, proof and footer on their own
   It imports none of the six sections other people are building, so it renders while their files
   are half written. */
const query = new URLSearchParams(window.location.search);
const root = document.getElementById('root');

if (root) {
  createRoot(root).render(
    <StrictMode>
      {query.has('card') ? (
        <Cards />
      ) : (
        <>
          <Header />
          <main id="main">
            <Hero />
            <Proof />
          </main>
          <Footer />
        </>
      )}
    </StrictMode>
  );
}
