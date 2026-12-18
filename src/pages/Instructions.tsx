import { useStore } from '../state/store';

const STEPS: [string, string][] = [
  ['Pick a perspective', 'Choose developer, investor, lender or asset manager. This sets which numbers come first in the summary.'],
  ['Change the assumptions', 'Drag the sliders to set your own costs, prices and loan terms. Every result updates as you go.'],
  ['Switch the scenario', 'Use the Scenario menu at the top to test cases such as lower energy output or no tax credit.'],
  ['Check the method', 'Methodology explains each formula. Sources and citations lists where the inputs come from.'],
  ['Explore the analysis', 'Six tabs cover generation, revenue, cash flow, debt, returns and risk. Hover over any chart for values.'],
  ['Read the verdict', "The executive summary shows whether the project clears the investor's required return, and what it would take to get there."],
];

export default function Instructions() {
  const { go } = useStore();
  return (
    <>
      <section className="card how-card">
        <h2>How to use it</h2>
        <ol className="how">
          {STEPS.map(([title, text]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>
      <button className="btn primary" onClick={() => go('perspective')}>
        Open the dashboard
      </button>
    </>
  );
}
