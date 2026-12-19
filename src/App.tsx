import { ControlBar, PageNav } from './components/Shell';
import Stepper from './components/Stepper';
import { useStore } from './state/store';
import Overview from './pages/Overview';
import Recommendation from './pages/Recommendation';
import Perspective from './pages/Perspective';
import Executive from './pages/Executive';
import Assumptions from './pages/Assumptions';
import Methodology from './pages/Methodology';
import Analysis from './pages/Analysis';
import Sources from './pages/Sources';
import { useSectionMotion } from './lib/motion';

export default function App() {
  const { page, result } = useStore();
  const Page = { overview: Overview, recommendation: Recommendation, perspective: Perspective, executive: Executive, assumptions: Assumptions, methodology: Methodology, analysis: Analysis, sources: Sources }[page];
  const full = page !== 'overview';
  useSectionMotion(page);
  // Pages that report results set their running text in Inter, as in the PPA engine
  const results = page === 'executive' || page === 'analysis' || page === 'assumptions';
  return (
    <div className={full ? 'full' : ''}>
      <div className="lift" inert={full}>
        <header className="hero">
          <div className="wrap">
            <div>
              <h1>Renewable Energy Investment Intelligence{'\u00a0'}- Dashboard</h1>
              <p className="sub">{result.metrics.capacityMWac} MWac solar project, California</p>
              <p className="lede"><b>An investment screening tool for solar developers and equity investors</b> to test whether a utility-scale project pays its investor, how to finance it, and what it would take to clear the hurdle.</p>
            </div>
            <img className="mark" src={`${import.meta.env.BASE_URL}icon.svg`} alt="" width="128" height="128" />
          </div>
        </header>
      </div>
      <Stepper />
      {full && page !== 'perspective' && <ControlBar />}
      <main className={`page wrap ${results ? 'results' : ''}`} key={page}>
        <Page />
        {full && <PageNav />}
      </main>
    </div>
  );
}
