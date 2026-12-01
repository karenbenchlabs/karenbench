import { lazy, Suspense } from 'react';
import Board from './sections/Board';
import Feed from './sections/Feed';
import Footer from './sections/Footer';
import Header from './sections/Header';
import Hero from './sections/Hero';
import HowItWorks from './sections/HowItWorks';
import Proof from './sections/Proof';
import Research from './sections/Research';
import TestLab from './sections/TestLab';
import Validity from './sections/Validity';

/* /?kit shows every piece of the shared kit in every state. It is a separate chunk: the page never loads it. */
const Kit = lazy(() => import('./ui/Kit'));
/* /?card=og and /?card=banner are the share pictures, drawn with the kit (see src/cards and tools/cards.py). */
const Cards = lazy(() => import('./cards'));

export default function App() {
  const query = new URLSearchParams(window.location.search);
  if (query.has('kit')) {
    return (
      <Suspense fallback={null}>
        <Kit />
      </Suspense>
    );
  }
  if (query.has('card')) {
    return (
      <Suspense fallback={null}>
        <Cards />
      </Suspense>
    );
  }
  return (
    <>
      <a className="skip" href="#main">
        Skip to the page
      </a>
      <Header />
      <main id="main">
        <Hero />
        <Proof />
        <Board />
        <HowItWorks />
        <Research />
        <TestLab />
        <Feed />
        <Validity />
      </main>
      <Footer />
    </>
  );
}
