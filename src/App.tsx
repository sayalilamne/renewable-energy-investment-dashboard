import { PageNav, Rail, TopBar } from './components/Shell';
import { useStore } from './state/store';
import Perspective from './pages/Perspective';
import Executive from './pages/Executive';
import Assumptions from './pages/Assumptions';
import Methodology from './pages/Methodology';
import Analysis from './pages/Analysis';
import Sources from './pages/Sources';

export default function App() {
  const { page } = useStore();
  const Page = { perspective: Perspective, executive: Executive, assumptions: Assumptions, methodology: Methodology, analysis: Analysis, sources: Sources }[page];
  return (
    <div className="app">
      <Rail />
      <div className="main">
        <TopBar />
        <main className="page" key={page}>
          <Page />
          <PageNav />
        </main>
      </div>
    </div>
  );
}
